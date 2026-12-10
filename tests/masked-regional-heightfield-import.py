#!/usr/bin/env python3
"""File: tests/masked-regional-heightfield-import.py — RHE2 producer regression.
L1/L2 offline test; depends on scripts/narco/importMaskedRegionalElevation.py,
importRegionalElevation.py, numpy, rasterio; consumer R50 validation. Temporary
GeoTIFFs only, WGS84 centre degrees and source datum metres. Independent decoder
checks validity, partial tiles, large range, deterministic encoding and negatives.
No production writes; no datum conversion or measured geographical accuracy.
R50/R51/R52 registers, world-reconstruction.md, CHANGELOG.md. Experimental test.
"""
import json
from pathlib import Path
import sys
import struct
import tempfile
from types import SimpleNamespace
import numpy as np
import rasterio
from rasterio.transform import from_origin

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts/narco'))
from importMaskedRegionalElevation import import_masked_source
from importRegionalElevation import import_source


def write(path,a,*,scale=1,tag='EPSG:3855',nodata=None,spacing=1/3600):
    """Synthetic independent source grid, with explicit native registration."""
    with rasterio.open(path,'w',driver='GTiff',width=a.shape[1],height=a.shape[0],count=1,dtype=a.dtype,
                       crs='EPSG:4326',transform=from_origin(151,-33,spacing,spacing),nodata=nodata) as ds:
        ds.write(a,1);ds.update_tags(AREA_OR_POINT='Area',VERTICAL_DATUM=tag);ds.set_band_unit(1,'m');ds.scales=(scale,)


def decode(path):
    """Independent sequential payload decoder: no reader/importer offset arithmetic."""
    with path.open('rb') as f:
        assert f.read(4)==b'RHE2'; m=json.loads(f.read(struct.unpack('<I',f.read(4))[0]))
        a=np.empty((m['height'],m['width']),dtype='<u4');c=m['tileCells']
        for y in range(0,m['height'],c):
            for x in range(0,m['width'],c):
                h,w=min(c,m['height']-y),min(c,m['width']-x)
                a[y:y+h,x:x+w]=np.frombuffer(f.read(h*w*4),dtype='<u4').reshape(h,w)
        assert f.read()==b''
    return m,a


with tempfile.TemporaryDirectory() as d:
    p=Path(d); a=(np.arange(19*35,dtype='float32').reshape(19,35)*10-500).astype('float32')
    a[0,0]=0;a[15:18,15:18]=-9999;a[:,32:]=-9999
    src=p/'fixture.tif';write(src,a,nodata=-9999)
    args=SimpleNamespace(source=str(src),output=str(p/'a.rhe2'),archive=str(p/'archive'),tile_cells=16,max_error=.01,
                         surface_kind='DTM',vertical_datum='EPSG:3855',source_uri='fixture',attribution='fixture',product_id='fixture-v1',assume_metres=False,area_centres=True)
    result=import_masked_source(args); m,bits=decode(Path(args.output)); mask=a==-9999
    assert np.array_equal(bits==0x7fc00000,mask)
    assert np.array_equal(bits.view('<f4')[~mask],a[~mask])
    assert result['valid']==int((~mask).sum()) and result['missing']==int(mask.sum()) and result['tiles']==6
    assert result['maxObservedErrorM']==0 and m['productId']=='fixture-v1'
    args.output=str(p/'b.rhe2'); second=import_masked_source(args);assert second['packSha256']==result['packSha256']
    # All-missing coverage remains explicit rather than invented at zero.
    all_missing=p/'all.tif';write(all_missing,np.full((17,17),-9999,dtype='float32'),nodata=-9999)
    args.source=str(all_missing);args.output=str(p/'all.rhe2'); r=import_masked_source(args)
    assert r['valid']==0 and r['missing']==289 and np.all(decode(Path(args.output))[1]==0x7fc00000)
    # The legacy encoder still rejects missing samples; no binary behavior drift.
    args.source=str(src);args.output=str(p/'legacy.rhe');
    try: import_source(args)
    except ValueError as e: assert 'Invalid or missing' in str(e)
    else: raise AssertionError('legacy accepted missing')
    negatives=0
    for name,values,kw,override,reason in [
        ('scale',np.ones((2,2),dtype='float32'),{'scale':.1},{},'unit-scale'),
        ('datum',np.ones((2,2),dtype='float32'),{'tag':'EPSG:5773'},{},'datum conflicts'),
        ('area',np.ones((2,2),dtype='float32'),{},{'area_centres':False},'Area requires'),
        ('nan',np.full((2,2),np.nan,dtype='float32'),{},{},'Nonfinite valid'),
        ('inf',np.full((2,2),np.inf,dtype='float32'),{},{},'Nonfinite valid'),
        ('precision',np.full((2,2),1000000.03,dtype='float64'),{},{},'precision budget'),
        ('overflow',np.full((2,2),1e100,dtype='float64'),{},{},'overflow'),
        ('unsafe-int',np.full((2,2),2**53+1,dtype='int64'),{},{},'Unsafe integer elevation'),
        ('unsafe-uint',np.full((2,2),2**63+1,dtype='uint64'),{},{},'Unsafe integer elevation'),
        ('product',np.ones((2,2),dtype='float32'),{},{'product_id':''},'product identity'),
        ('unresolvable',np.ones((2,2),dtype='float32'),{'spacing':1e-12},{},'cannot resolve sample positions'),
    ]:
        f=p/(name+'.tif');write(f,values,**kw);base=vars(args).copy();base.update(source=str(f),output=str(p/(name+'.rhe2')),**override)
        try:import_masked_source(SimpleNamespace(**base))
        except ValueError as e:assert reason in str(e),(name,str(e));assert not Path(base['output']).exists();negatives+=1
        else:raise AssertionError(name+' accepted')
    # A fine but representable native grid must still be admitted unchanged.
    fine=p/'fine.tif';write(fine,np.ones((19,35),dtype='float32'),spacing=1/3600000)
    args.source=str(fine);args.output=str(p/'fine.rhe2');assert import_masked_source(args)['valid']==665
    # Dense producer uses the identical representability gate.
    args.output=str(p/'fine.rhe1');assert import_source(args)['metadata']['width']==35
    args.source=str(p/'unresolvable.tif');args.output=str(p/'unresolvable.rhe1')
    try:import_source(args)
    except ValueError as e:assert 'cannot resolve sample positions' in str(e) and not Path(args.output).exists()
    else:raise AssertionError('legacy accepted unresolvable grid')
    # Reproduce the original R49 dense precision defect through the repaired path.
    args.source=str(p/'unsafe-int.tif');args.output=str(p/'unsafe-legacy.rhe')
    try: import_source(args)
    except ValueError as e: assert 'Unsafe integer elevation' in str(e) and not Path(args.output).exists()
    else: raise AssertionError('legacy accepted unsafe integer')
    print('MASKED_IMPORT_PASS',json.dumps(dict(sourceCells=a.size,valid=result['valid'],missing=result['missing'],deterministic=1,allMissing=289,legacyMissingRejection=1,legacyUnsafeIntegerRejection=1,negative=negatives,fineGrid=665)))
