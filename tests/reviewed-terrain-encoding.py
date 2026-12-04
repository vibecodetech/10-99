#!/usr/bin/env python3
"""File: tests/reviewed-terrain-encoding.py — reviewed RHE2 integer import controls.
Construction test; depends on scripts/narco/importMaskedRegionalElevation.py,
reviewedTerrainEncoding.py, rasterio, numpy; consumer R79 offline gate.
Independent sequential RHE2 decode; native metre values, masks and review identity.
Temporary fixtures only. No source or runtime authority, no survey claims.
R79 register; world-reconstruction.md. Failure propagates, no production writes.
"""
import hashlib
import json
from pathlib import Path
import struct
import sys
import tempfile
from types import SimpleNamespace
import numpy as np
import rasterio
from rasterio.transform import from_origin

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts/narco'))
from importMaskedRegionalElevation import import_masked_source


def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def write(p, values, scale=.1, offset=-2.5):
    """Independent non-unit source encoding, with an explicit missing sentinel."""
    with rasterio.open(p, 'w', driver='GTiff', width=values.shape[1], height=values.shape[0],
                       count=1, dtype=values.dtype, crs='EPSG:4326',
                       transform=from_origin(12, -33, 1/4000, 1/4000), nodata=-9999) as ds:
        ds.write(values, 1)
        ds.update_tags(AREA_OR_POINT='Area', VERTICAL_DATUM='EPSG:3855')
        ds.scales = (scale,)
        ds.offsets = (offset,)


def read_pack(p):
    """Independent sequential tile layout, not the importer's byte addresses."""
    with p.open('rb') as f:
        assert f.read(4) == b'RHE2'
        m = json.loads(f.read(struct.unpack('<I', f.read(4))[0]))
        result = np.empty((m['height'], m['width']), dtype='<u4')
        c = m['tileCells']
        for y in range(0, m['height'], c):
            for x in range(0, m['width'], c):
                h, w = min(c, m['height']-y), min(c, m['width']-x)
                result[y:y+h, x:x+w] = np.frombuffer(f.read(h*w*4), dtype='<u4').reshape(h, w)
        assert not f.read()
        return m, result


with tempfile.TemporaryDirectory() as root:
    p = Path(root)
    values = (np.arange(19*35, dtype=np.int32).reshape(19,35)-300)*3
    values[0,0] = values[16,16] = -9999
    src = p/'source.tif'; write(src, values)
    review_path = p/'review.json'
    review = dict(schema=1, sourceSha256=digest(src), productId='fixture-scaled-v1',
                  surfaceKind='DTM', verticalDatum='EPSG:3855', rawDataType='int32',
                  scaleToMetres=.1, offsetM=-2.5, reference='Independent synthetic encoding specification')
    review_path.write_text(json.dumps(review))
    args = dict(source=str(src), output=str(p/'valid.rhe2'), archive=str(p/'archive'), tile_cells=16,
                max_error=.01, surface_kind='DTM', vertical_datum='EPSG:3855', source_uri='fixture',
                attribution='fixture', product_id='fixture-scaled-v1', assume_metres=True, area_centres=True,
                encoding_review=str(review_path), encoding_review_sha256=digest(review_path))
    result = import_masked_source(SimpleNamespace(**args))
    m, bits = read_pack(Path(args['output']))
    valid = values != -9999
    assert np.array_equal(bits == 0x7fc00000, ~valid)
    expected = values[valid].astype('float64')*.1-2.5
    assert np.max(np.abs(bits.view('<f4')[valid].astype('float64')-expected)) <= .01
    assert m['sourceEncoding'] == {k: review[k] for k in ('rawDataType','scaleToMetres','offsetM','reference')} | {'reviewSha256':digest(review_path)}
    assert m['sourceSha256'] == digest(src) and result['valid'] == int(valid.sum())
    again = import_masked_source(SimpleNamespace(**(args|{'output':str(p/'again.rhe2')})))
    assert again['packSha256'] == result['packSha256']
    negatives = 0
    def reject(name, changes=None, fields=None, raw=None):
        """Every rejected import must leave no candidate pack."""
        global negatives
        rp = p/(name+'.json')
        rp.write_text(raw if raw is not None else json.dumps(review | (fields or {})))
        out = p/(name+'.rhe2')
        options = args | dict(output=str(out), encoding_review=str(rp), encoding_review_sha256=digest(rp)) | (changes or {})
        try:
            import_masked_source(SimpleNamespace(**options))
        except ValueError:
            assert not out.exists(); negatives += 1
        else:
            raise AssertionError(name+' accepted')
    reject('default', {'encoding_review':None,'encoding_review_sha256':None})
    reject('missing-anchor', {'encoding_review_sha256':None})
    reject('bad-anchor', {'encoding_review_sha256':'a'*64})
    reject('wrong-source', fields={'sourceSha256':'b'*64})
    reject('wrong-product', fields={'productId':'other'})
    reject('wrong-datum', fields={'verticalDatum':'EPSG:5773'})
    reject('wrong-surface', fields={'surfaceKind':'DSM'})
    reject('wrong-dtype', fields={'rawDataType':'int16'})
    reject('wrong-scale', fields={'scaleToMetres':.01})
    reject('wrong-offset', fields={'offsetM':0})
    reject('bad-scale', fields={'scaleToMetres':-1})
    reject('bool-scale', fields={'scaleToMetres':True})
    reject('extra-field', fields={'unknown':True})
    reject('missing-reference', fields={'reference':''})
    reject('duplicate', raw=json.dumps(review)[:-1]+',"scaleToMetres":0.1}')
    float_src = p/'ambiguous.tif';write(float_src, values.astype('float32'))
    reject('float-review', {'source':str(float_src)}, {'sourceSha256':digest(float_src),'rawDataType':'float32'})
    reject('float-as-int', {'source':str(float_src)}, {'sourceSha256':digest(float_src)})
    print('REVIEWED_TERRAIN_ENCODING_PASS',json.dumps({'valid':int(valid.sum()),'missing':int((~valid).sum()),'negative':negatives,'deterministic':True,'maxErrorM':result['maxObservedErrorM']}))
