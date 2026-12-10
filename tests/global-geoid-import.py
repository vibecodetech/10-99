#!/usr/bin/env python3
"""File: tests/global-geoid-import.py — native geoid source producer regression.
L2 research, independent synthetic GeoTIFF construction and GTX byte decode.
Depends on numpy, rasterio, importGlobalGeoid.py; CLI, no runtime/production side effects.
WGS84 degrees/metres, positive-up geoid undulation. Checks immutable archives,
exact sample order, metadata conflicts, invalid samples, extent, SHA and no overwrite.
R56/R58 register/world-reconstruction.md; experimental. GUG1 preserves valid
legacy sentinel collisions, but rejects explicit source masks.
"""
import argparse
import hashlib
from pathlib import Path
import struct
import sys
import tempfile
import numpy as np
import rasterio
from rasterio.transform import from_origin
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts/narco'))
from importGlobalGeoid import import_global_geoid


def make(path, values, *, datum='3855', unit='metre', point='Point', tags=None, west=-180., scale=1., nodata=None, crs='EPSG:4326', source_code='4979', description='geoid_undulation'):
    """Write actual independent test TIFF; fixture is not an NGA gravity model."""
    rows, cols = values.shape
    dx, dy = 360/cols, 180/(rows-1)
    with rasterio.open(path, 'w', driver='GTiff', width=cols, height=rows, count=1,
                       crs=crs, dtype='float32', transform=from_origin(west-dx/2, 90+dy/2, dx, dy), nodata=nodata, GEOTIFF_VERSION='1.1') as ds:
        ds.write(values.astype('float32'), 1); ds.set_band_unit(1, unit); ds.scales = [scale]
        if description is not None: ds.set_band_description(1, description)
        ds.update_tags(AREA_OR_POINT=point, TYPE='VERTICAL_OFFSET_GEOGRAPHIC_TO_VERTICAL',
                       target_crs_epsg_code=datum, **(tags or {}))
        if source_code is not None: ds.update_tags(source_crs_epsg_code=source_code)


def args(path, dest, archive, sha=None):
    return argparse.Namespace(source=str(path), output=str(dest), archive=str(archive), datum='EPSG:3855',
                              sha256=sha or hashlib.sha256(path.read_bytes()).hexdigest(),
                              source_uri='fixture:synthetic', attribution='Synthetic not NGA')


with tempfile.TemporaryDirectory() as td:
    root = Path(td); archive = root/'archive'; raw = np.array([[8]*4,[1,2,-3,4],[-12]*4], dtype='float32')
    src = root/'grid.tif'; dest = root/'grid.gtx'; make(src, raw)
    report = import_global_geoid(args(src,dest,archive)); data = dest.read_bytes()
    assert struct.unpack('>4d2i', data[:40]) == (-90.,-180.,90.,90.,3,4)
    assert np.array_equal(np.frombuffer(data[40:],dtype='>f4').reshape(3,4), raw[::-1])
    assert report['review']['gridSha256'] == hashlib.sha256(data).hexdigest()
    assert Path(report['archivedSource']).read_bytes() == src.read_bytes()
    # The official GeoTIFF 1.1 3D geokey convention does not need a duplicate source tag.
    src3d=root/'grid3d.tif'; out3d=root/'grid3d.gtx'
    make(src3d,raw,crs='EPSG:4979',source_code=None)
    import_global_geoid(args(src3d,out3d,archive))
    assert out3d.read_bytes()==data
    negative=0
    for index, options in enumerate([
        {'datum':'5773'}, {'unit':'ft'}, {'point':'Area'}, {'west':-179.}, {'scale':2.},
        {'tags':{'VERTICAL_DATUM':'EPSG:5773'}},
        {'description':'hydroid_height'}, {'description':None}, {'source_code':None},
        {'crs':'EPSG:4979','source_code':'4326'},
        {'tags':{'interpolation_crs_wkt':rasterio.crs.CRS.from_epsg(4269).to_wkt()}},
        {'tags':{'source_crs_wkt':rasterio.crs.CRS.from_epsg(4269).to_wkt()}},
    ]):
        bad=root/f'bad{index}.tif'; out=root/f'bad{index}.gtx'; make(bad,raw,**options)
        try: import_global_geoid(args(bad,out,archive)); raise AssertionError('invalid source accepted')
        except ValueError: assert not out.exists(); negative+=1
    for index, value in enumerate([float('nan'),float('inf'),-88.8888,2000,9]):
        bad=root/f'value{index}.tif'; out=root/f'value{index}.gtx'; invalid=raw.copy(); invalid[0,1]=value; make(bad,invalid)
        try: import_global_geoid(args(bad,out,archive)); raise AssertionError('invalid sample accepted')
        except ValueError: assert not out.exists(); negative+=1
    for out, sha in [(root/'wrong.gtx','0'*64),(dest,None)]:
        try: import_global_geoid(args(src,out,archive,sha)); raise AssertionError('invalid identity or overwrite accepted')
        except ValueError: negative+=1
    assert dest.read_bytes()==data and not (root/'wrong.gtx').exists()
    # The same finite number may be valid or missing depending on source mask.
    collision=raw.copy(); collision[1,2]=np.float32(-88.8888)
    srcg=root/'collision.tif'; outg=root/'collision.gug'; make(srcg,collision)
    a=args(srcg,outg,archive); a.format='gug1'; import_global_geoid(a)
    assert outg.read_bytes()[:4]==b'GUG1'
    assert np.array_equal(np.frombuffer(outg.read_bytes()[44:],dtype='>f4').reshape(3,4),collision[::-1])
    bad=root/'masked-collision.tif'; badout=root/'masked.gug'; make(bad,collision,nodata=float(np.float32(-88.8888)))
    a=args(bad,badout,archive); a.format='gug1'
    try: import_global_geoid(a); raise AssertionError('masked value accepted')
    except ValueError: assert not badout.exists(); negative+=1
    print('GLOBAL_GEOID_IMPORT_PASS', {'native':24,'positive_geokey_conventions':2,'negative':negative,'source_archive':True,'gug1_collision':1})
