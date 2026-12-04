#!/usr/bin/env python3
"""File: scripts/narco/auditTerrainReferenceReplay.py — conditional residual oracle.
L2 offline. Owns independent replay identity, raw-raster arithmetic, geoid native
bilinear arithmetic and descriptive matched-coverage statistics; not source
priority, terrain accuracy, survey or physical admission. Depends on stdlib,
numpy, rasterio, auditTerrainSourceOverlap.bilinear_at and reviewed file hashes.
Consumer R83 replayTerrainReferenceObservations.mts, world-reconstruction.md.
R84 admission via terrainReferenceAuditContracts.py and strict descriptor parser;
R85 derived row admission via terrainReferenceRowContract.py before arithmetic;
terrainReferenceGranuleDiagnostics.py computes conditional granule sensitivity.
EPSG:4979 observed metres vs EGM2008 source H + signed N. Original missing masks
preserved. Bounded 1M records, 1M-cell source windows, no external requests.
Fail on omitted/duplicate identities, malformed output, arithmetic or mask
mismatch. Geoid oracle checks archived GUG1 values, not independent publisher
accuracy. Uncertainty presence is not a quality certificate. R83 experimental.
"""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import struct
from collections import defaultdict
import numpy as np
import rasterio
from auditTerrainSourceOverlap import bilinear_at
from importRegionalElevation import digest
from terrainPartitionAuditContracts import descriptor
from terrainReferenceAuditContracts import admit, verify_raw_grid, evidence_file, MAX_REFERENCE_BYTES
from terrainReferenceGranuleDiagnostics import diagnose
from terrainReferenceRowContract import validate_reference_rows


def summarize(values):
    """Descriptive residual statistics, no independent-error or confidence claim."""
    a=np.asarray(values,dtype=float)
    if not len(a):return {'count':0}
    return dict(count=int(len(a)),meanM=float(a.mean()),rmseM=float(np.sqrt(np.mean(a*a))),medianM=float(np.median(a)),maeM=float(np.mean(abs(a))),p95AbsM=float(np.percentile(abs(a),95)),minM=float(a.min()),maxM=float(a.max()))


def audit(root,config,config_sha):
    if not __debug__:
        raise RuntimeError('Reference audit requires enabled validation assertions')
    cfg, inputs = admit(root,config,config_sha); file=lambda k:root/k
    ref=cfg['reference']
    obs=descriptor(file(ref['path']),ref['sha256'],MAX_REFERENCE_BYTES)
    expected=validate_reference_rows(obs)
    model_names=[x['name'] for x in cfg['rawModels']];header=['granule','beam','segment_begin','segment_end','lat','lon','observed_h','uncertainty_m','regions','N_egm2008',*[v for m in model_names for v in (m+'_H',m+'_h',m+'_residual')]]
    # Validate output identities before numerical comparison; an exit code alone cannot prove completeness.
    records=[];labels=[];granules=[];seen=set()
    with file(cfg['replay']['path']).open(newline='') as f:
        reader=csv.reader(f,strict=True);assert next(reader)==header
        for row in reader:
            assert len(row)==len(header) and all('\0' not in x for x in row)
            key=(row[0],row[1],int(row[2]),int(row[3]));assert key in expected and key not in seen;seen.add(key)
            p=expected[key];la,lo,h=map(float,row[4:7]);u=float(row[7]) if row[7] else None;tags=row[8].split('|') if row[8] else []
            assert [la,lo,h,u,tags]==p[4:]
            values=[float(x) if x else np.nan for x in row[9:]]
            assert np.isfinite(values[0]);assert all(not x or np.isfinite(float(x)) for x in row[9:])
            records.append([la,lo,h,np.nan if u is None else u,*values]);labels.append(tags);granules.append(row[0])
    assert len(seen)==len(expected),'Incomplete reference output';a=np.asarray(records,dtype=float)
    # Independent direct GUG1 endian/header/interpolation calculation at original coordinates.
    gp=file(cfg['geoid']['path'])
    with gp.open('rb') as f:
        assert f.read(4)==b'GUG1';south,west,dy,dx,nr,nc=struct.unpack('>4d2i',f.read(40))
    assert gp.stat().st_size==44+4*nr*nc and nr>1 and nc>1 and south==-90 and west==-180
    assert np.isfinite([dx,dy]).all() and dx>0 and dy>0 and abs((nr-1)*dy-180)<1e-8 and abs(nc*dx-360)<1e-8
    grid=np.memmap(gp,dtype='>f4',mode='r',offset=44,shape=(nr,nc));x=(a[:,1]-west)/dx;y=(a[:,0]-south)/dy
    c=np.floor(x).astype(int)%nc;r=np.minimum(np.floor(y).astype(int),nr-2);fx=x-np.floor(x);fy=y-r
    n=(grid[r,c]*(1-fx)+grid[r,(c+1)%nc]*fx)*(1-fy)+(grid[r+1,c]*(1-fx)+grid[r+1,(c+1)%nc]*fx)*fy
    geoid_error=float(np.max(abs(n-a[:,4])));assert geoid_error<1e-8
    # Group observations geographically to keep each independent raw window bounded.
    groups=defaultdict(list)
    for i,(lat,lon) in enumerate(a[:,:2]):groups[(int(np.floor(lat*20)),int(np.floor(lon*20)))].append(i)
    errors={}
    for j,entry in enumerate(cfg['rawModels']):
        k=5+3*j;pred=np.full(len(a),np.nan)
        with rasterio.Env(GDAL_PAM_ENABLED='NO', GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'), rasterio.open(file(entry['path'])) as ds:
            verify_raw_grid(ds,entry)
            for ids in groups.values():
                ii=np.asarray(ids);pred[ii]=bilinear_at(ds,a[ii,0],a[ii,1],entry['scale'],entry['offset'])
        valid=np.isfinite(pred);assert np.array_equal(valid,np.isfinite(a[:,k]));assert np.array_equal(valid,np.isfinite(a[:,k+1]));assert np.array_equal(valid,np.isfinite(a[:,k+2]))
        error=float(np.max(abs(pred[valid]-a[valid,k]))) if valid.any() else 0.;assert error<=entry['toleranceM']
        assert np.max(abs(a[valid,k]+a[valid,4]-a[valid,k+1]),initial=0)<1e-9
        assert np.max(abs(a[valid,2]-a[valid,k+1]-a[valid,k+2]),initial=0)<1e-9
        errors[entry['name']]={'rawNumericalMaxErrorM':error,'valid':int(valid.sum()),'missing':int((~valid).sum())}
    subsets={'all':np.ones(len(a),dtype=bool)}
    for name in sorted({t for tags in labels for t in tags}):subsets[name]=np.array([name in tags for tags in labels])
    result={};diagnostics={};quality=np.isfinite(a[:,3]);both=np.logical_and.reduce([np.isfinite(a[:,5+3*j]) for j in range(len(model_names))])
    for name,select in subsets.items():
        report={'observations':int(select.sum()),'validUncertainty':int((select&quality).sum()),'pairedCoverage':int((select&both).sum()),'pairedCoverageWithUncertainty':int((select&both&quality).sum()),'models':{}}
        for j,m in enumerate(model_names):
            resid=a[:,7+3*j];valid=np.isfinite(resid);report['models'][m]={'available':int((select&valid).sum()),'missing':int((select&~valid).sum()),'allAvailable':summarize(resid[select&valid]),'matchedCoverageWithUncertainty':summarize(resid[select&both&quality])}
        result[name]=report
        # Same common coverage / reported uncertainty subset as the descriptive RMSE.
        matched=select&both&quality
        diagnostics[name]=diagnose(np.asarray(granules)[matched],a[matched][:,[7+3*j for j in range(len(model_names))]],model_names)
    # Recheck all input identities before releasing derived evidence.
    for entry,limit in inputs:
        evidence_file(root,entry,limit)
    assert digest(config)==config_sha,'Descriptor changed during replay'
    return {'status':'conditional-reference','sourceAuthority':False,'observations':len(a),'independentRawComparisons':len(a)*len(model_names),'geoidMaxNumericalErrorM':geoid_error,'models':errors,'subsets':result,'granuleDiagnostics':diagnostics}


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('config',type=Path);p.add_argument('sha256');p.add_argument('output',type=Path);a=p.parse_args()
    result=audit(a.config.parent,a.config,a.sha256)
    with a.output.open('x') as f:json.dump(result,f,indent=2,allow_nan=False);f.write('\n')
    print(json.dumps(result))
