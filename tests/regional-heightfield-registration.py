#!/usr/bin/env python3
"""File: tests/regional-heightfield-registration.py — native registration and datum admission.
Engineering L1/L2 CLI regression; temporary synthetic GeoTIFFs only, no network or
production writes. Depends on rasterio, numpy, importRegionalElevation.py; consumer
R49 offline validation. Exact cell-centre coordinates in WGS84 degrees, metre values
in declared datum; tests explicit area review, contradictory tags, scaling and NoData.
Failures propagate. Not a datum transformation or survey test. R49 register/CHANGELOG.
"""
from pathlib import Path
import json
import subprocess
import sys
import tempfile
import numpy as np
import rasterio
from rasterio.transform import from_origin

ROOT = Path(__file__).resolve().parents[1]


def write(path, registration='Area', datum='EGM2008/EPSG:3855', band_datum=None, scale=1, offset=0, masked=False):
    """Construct exact native centres and independently controlled contradictory metadata."""
    values = np.arange(20*20, dtype='f4').reshape(20,20) / 8
    if masked:
        values[0,0] = -9999
    with rasterio.open(path,'w',driver='GTiff',width=20,height=20,count=1,dtype='float32',crs='EPSG:4326',
                       transform=from_origin(151,-33,1/3600,1/3600),nodata=-9999) as ds:
        ds.write(values,1); ds.update_tags(AREA_OR_POINT=registration); ds.set_band_unit(1,'m')
        ds.scales=(scale,); ds.offsets=(offset,)
        if datum is not None:
            ds.update_tags(VERTICAL_DATUM=datum)
        if band_datum is not None:
            ds.update_tags(1,VERTICAL_DATUM=band_datum)


def run(src,out,archive,*extra,success=False,datum='EPSG:3855',reason=None):
    """Use actual CLI and require no newly installed pack after rejected sources."""
    p = subprocess.run([sys.executable,str(ROOT/'scripts/narco/importRegionalElevation.py'),str(src),str(out),
                        '--archive',str(archive),'--surface-kind','DTM','--vertical-datum',datum,
                        '--source-uri','fixture','--attribution','fixture',*extra],capture_output=True,text=True)
    if success:
        assert p.returncode == 0,p.stderr
        return json.loads(p.stdout)['metadata']
    assert p.returncode != 0 and not out.exists(),p.stdout
    assert reason in p.stderr,p.stderr


with tempfile.TemporaryDirectory() as tmp:
    p=Path(tmp); archive=p/'archive'; area=p/'area.tif'; write(area)
    # Area is opt-in; exact centre coordinates must survive without a half-cell shift.
    run(area,p/'no-opt.rhe',archive,reason='Area requires --area-centres')
    m=run(area,p/'area.rhe',archive,'--area-centres',success=True)
    assert m['sourceRegistration']=='Area' and m['verticalDatumEvidence']=='raster-tag'
    assert np.allclose(m['bounds'],[-33-19.5/3600,-33-.5/3600,151+.5/3600,151+19.5/3600],rtol=0,atol=1e-12)
    point=p/'point.tif';write(point,registration='Point',datum=None)
    m=run(point,p/'point.rhe',archive,success=True)
    assert m['sourceRegistration']=='Point' and m['verticalDatumEvidence']=='product-declaration'
    run(area,p/'wrong-datum.rhe',archive,'--area-centres',datum='EPSG:5773',reason='Embedded vertical datum conflicts')
    for name,kwargs,reason in [
        ('contradiction',dict(band_datum='EPSG:5773'),'Embedded vertical datum conflicts'),
        ('ambiguous',dict(datum='EPSG:3855 / EPSG:5773'),'Embedded vertical datum conflicts'),
        ('unknown',dict(datum='unknown'),'Embedded vertical datum conflicts'),
        ('scale',dict(scale=.1),'unit-scale metre raster'),
        ('offset',dict(offset=100),'unit-scale metre raster'),
        ('masked',dict(masked=True),'Invalid or missing source sample'),
    ]:
        src=p/f'{name}.tif';write(src,**kwargs)
        run(src,p/f'{name}.rhe',archive,'--area-centres',reason=reason)
    print('REGIONAL_REGISTRATION_PASS',json.dumps(dict(positive=2,negative=8)))
