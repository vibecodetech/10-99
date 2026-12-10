#!/usr/bin/env python3
"""File: tests/regional-heightfield-import.py — offline GDAL importer controls.
L1/L2 engineering test; consumes scripts/narco/importRegionalElevation.py via
subprocess, GDAL/rasterio, numpy and stdlib; no runtime, network, or surveys.
Consumer R46 offline validation (not Node validateGeometry runner).
Synthetic point grids in degrees/metres, temporary files only. Check immutable
archive, deterministic packing, range/flat/nodata/CRS/scale and overwrite errors.
Failures propagate nonzero; Python environment must provide rasterio and numpy.
Knowledge R46 Master Register, CHANGELOG.md. Candidate.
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


def run(src, out, archive, *extra, success=True):
    """Execute the real CLI, retaining explicit failures and checking archive state."""
    args = [sys.executable, str(ROOT/'scripts/narco/importRegionalElevation.py'), str(src), str(out),
            '--archive', str(archive), '--surface-kind', 'DSM', '--vertical-datum', 'EPSG:3855',
            '--source-uri', 'test-fixture', '--attribution', 'test-only', '--tile-cells', '16', *extra]
    r = subprocess.run(args, capture_output=True, text=True)
    if success:
        assert r.returncode == 0, r.stderr
        return json.loads(r.stdout)
    assert r.returncode != 0 and not out.exists(), r.stdout


def write(path, array, *, point=True, crs='EPSG:4326', nodata=None, scale=1):
    """Make a known grid with native sample centres; alter one contract per negative."""
    with rasterio.open(path, 'w', driver='GTiff', width=array.shape[1], height=array.shape[0], count=1,
                       dtype='float32', crs=crs, transform=from_origin(-90, 18, 1/3600, 1/3600), nodata=nodata) as d:
        d.write(array.astype('f4'), 1); d.update_tags(AREA_OR_POINT='Point' if point else 'Area'); d.scales=(scale,); d.set_band_unit(1,'m')


with tempfile.TemporaryDirectory() as temp:
    p=Path(temp); source=p/'fixture.tif'; archive=p/'archive'; out=p/'fixture.rhe'
    a=np.arange(35*38, dtype='f4').reshape(35,38)*.125 - 10984
    write(source,a); result=run(source,out,archive)
    assert Path(result['archived']).read_bytes()==source.read_bytes()
    assert result['tiles']==9 and result['maxObservedErrorM']<=.01
    second=p/'second.rhe';run(source,second,archive);assert second.read_bytes()==out.read_bytes()
    # Existing output must be preserved even on retry (separate from failed new output).
    before=out.read_bytes();r=subprocess.run([sys.executable,str(ROOT/'scripts/narco/importRegionalElevation.py'),str(source),str(out),'--archive',str(archive),'--surface-kind','DSM','--vertical-datum','EPSG:3855','--source-uri','test','--attribution','test'],capture_output=True);assert r.returncode!=0 and out.read_bytes()==before
    flat=p/'flat.tif';write(flat,np.full((20,20),8848.86,dtype='f4'));assert run(flat,p/'flat.rhe',archive)['metadata']['step']==0
    # Unknown/masked samples and unsupported raster conventions cannot become zero heights.
    cases=[('area',a,dict(point=False)),('projection',a,dict(crs='EPSG:3857')),('scale',a,dict(scale=.01)),('nan',np.where(a==a[0,0],np.nan,a),{}),('nodata',np.where(a==a[0,0],-9999,a),dict(nodata=-9999)),('precision',a*1000,{})]
    for name,arr,kwargs in cases:
        src=p/(name+'.tif');write(src,arr,**kwargs);run(src,p/(name+'.rhe'),archive,success=False)
    print('REGIONAL_IMPORT_PASS',json.dumps(dict(native=1,deterministic=1,flat=1,archive=1,overwrite=1,negative=len(cases))))
