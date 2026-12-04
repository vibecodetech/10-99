#!/usr/bin/env python3
"""File: tests/regional-heightfield-source-contract.py — immutable source admission.
L1/L2 engineering only, synthetic GDAL rasters. Depends on rasterio, numpy and
scripts/narco/importRegionalElevation.py CLI. Consumer offline R47 audit, not JS CI.
Check explicit metre units, declared untagged product, external dependencies,
and preservation of exact archived bytes. No survey/network/production mutation.
Deterministic temporary fixtures, failure raises. R47 register, CHANGELOG.md.
"""
from pathlib import Path
import hashlib
import json
import subprocess
import sys
import tempfile
import numpy as np
import rasterio
from rasterio.transform import from_origin

ROOT = Path(__file__).resolve().parents[1]


def write(path, unit=None):
    """Known source of 100 units; no implicit physical unit conversion."""
    with rasterio.open(path, 'w', driver='GTiff', width=20, height=20, count=1,
                       dtype='float32', crs='EPSG:4326', transform=from_origin(-90,18,1/3600,1/3600)) as d:
        d.write(np.full((20,20),100,dtype='f4'),1)
        d.update_tags(AREA_OR_POINT='Point')
        if unit is not None:
            d.set_band_unit(1,unit)


def run(src,out,archive,*extra,success=False):
    """Execute actual importer and insist on no output on failure."""
    r=subprocess.run([sys.executable,str(ROOT/'scripts/narco/importRegionalElevation.py'),str(src),str(out),
                      '--archive',str(archive),'--surface-kind','DTM','--vertical-datum','EPSG:3855',
                      '--source-uri','fixture','--attribution','fixture',*extra],capture_output=True,text=True)
    if success:
        assert r.returncode==0,r.stderr
        result=json.loads(r.stdout)
        assert hashlib.sha256(Path(result['archived']).read_bytes()).hexdigest()==result['metadata']['sourceSha256']
        return result
    assert r.returncode!=0 and not out.exists(),r.stdout
    return r.stderr


with tempfile.TemporaryDirectory() as d:
    p=Path(d); archive=p/'archive'; negatives=0
    # Known metre aliases accepted; nonmetres rejected even with explicit fallback.
    for i,unit in enumerate(['m','metres','meter']):
        src=p/f'metre{i}.tif';write(src,unit)
        assert run(src,p/f'metre{i}.rhe',archive,success=True)['metadata']['verticalUnitEvidence']=='band-tag'
    for i,unit in enumerate(['ft','US survey foot','cm','km']):
        src=p/f'wrong{i}.tif';write(src,unit)
        assert 'not metres' in run(src,p/f'wrong{i}.rhe',archive,'--assume-metres');negatives+=1
    raw=p/'untagged.tif';write(raw)
    assert 'explicit --assume-metres' in run(raw,p/'undeclared.rhe',archive);negatives+=1
    result=run(raw,p/'declared.rhe',archive,'--assume-metres',success=True)
    assert result['metadata']['verticalUnitEvidence']=='product-declaration'
    # An external PAM sidecar must not silently become part of a one-file archive.
    aux=p/'sidecar.tif';write(aux)
    Path(str(aux)+'.aux.xml').write_text('<PAMDataset><PAMRasterBand band="1"><UnitType>ft</UnitType></PAMRasterBand></PAMDataset>')
    with rasterio.open(aux) as ds:
        assert len(ds.files)==2 and ds.units[0]=='ft'
    assert 'external raster dependencies' in run(aux,p/'sidecar.rhe',archive,'--assume-metres');negatives+=1
    # Ambient sidecars beside the immutable archive must never reinterpret it.
    archived=Path(result['archived']);Path(str(archived)+'.aux.xml').write_text('<PAMDataset><PAMRasterBand band="1"><UnitType>ft</UnitType></PAMRasterBand></PAMDataset>')
    retry=run(raw,p/'archive-retry.rhe',archive,'--assume-metres',success=True)
    assert retry['packSha256']==result['packSha256']
    # Corrupt content-addressed source cannot authorize a pack or be overwritten.
    archived.write_bytes(b'corrupt')
    assert 'Existing content-addressed source differs' in run(raw,p/'corrupt.rhe',archive,'--assume-metres');negatives+=1
    assert archived.read_bytes()==b'corrupt'
    print('REGIONAL_SOURCE_CONTRACT_PASS',json.dumps(dict(positive=5,negative=negatives)))
