#!/usr/bin/env python3
"""File: tests/terrain-reference-observations.py — reference intake controls.
Offline L1 source contract tests; depends on terrainReferenceObservationContract.py
and prepareTerrainReferenceObservations.py. No real observations or world assets.
Tests canonical identity, duplicate/mismatched pilot rejection, hash, bounds,
R84 raw source, geoid sign, encoding tolerance, descriptor and dependency admission,
quality fills and explicit conditional status. R85 verifies the full audit rejects
invalid derived coordinates, uncertainty and reserved aggregate labels. WGS84 degrees/ellipsoid metres.
Deterministic temporary fixtures; failure propagates. R83 register and world-
reconstruction.md. Separate offline test; no browser or source accuracy claim.
"""
import csv
from datetime import date
import hashlib
import io
import json
from pathlib import Path
import sys
import tempfile
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts/narco'))
from terrainReferenceObservationContract import FIELDS,parse_row,read_rows
from prepareTerrainReferenceObservations import prepare

FIRST,LAST=date(2025,8,5),date(2026,12,4)
BOUNDS=[-90,16,-88,19]
ROW=['10','14','-89','17','-4.25','0.25','10','1','332','gt1l','ATL08_20260105032143_03323007_007_01.h5_service']
negative=0

def rejects(fn):
    global negative
    try:fn()
    except (ValueError,KeyError,AssertionError):negative+=1
    else:raise AssertionError('Invalid reference accepted')

# Identity equivalence across service suffixes; missing uncertainty is not zero.
key,_,v=parse_row(ROW,BOUNDS,FIRST,LAST);assert v==(17.,-89.,-4.25,.25)
row=ROW.copy();row[10]=row[10].replace('_service','_alternate');assert parse_row(row,BOUNDS,FIRST,LAST)[0]==key
for fill in ('3.4028234663852886E38','-1','NaN','inf'):
    r=ROW.copy();r[5]=fill;assert parse_row(r,BOUNDS,FIRST,LAST)[2][3] is None
for index,bad in [(0,'1.5'),(1,'9'),(2,'-91'),(3,'NaN'),(4,'3.4028234663852886E38'),(8,'331'),(9,'gt4l'),(10,'ATL08_20260105032143_03323007_006_01.h5'),(10,'ATL08_20240105032143_03323007_007_01.h5')]:
    r=ROW.copy();r[index]=bad;rejects(lambda:parse_row(r,BOUNDS,FIRST,LAST))
rejects(lambda:list(read_rows(io.StringIO('segment_id_beg,segment_id_beg\n1,2\n'),BOUNDS,FIRST,LAST)))
with tempfile.TemporaryDirectory() as temp:
    root=Path(temp);entries=[]
    def save(region,rows):
        p=root/'original_sources'/'nasa_icesat2_atl08_v7'/region/'actual.csv';p.parent.mkdir(parents=True,exist_ok=True)
        with p.open('w',newline='') as f:
            w=csv.writer(f);w.writerow(FIELDS);w.writerows(rows)
        raw=p.read_bytes();return dict(path=str(p.relative_to(root)),product='ICESat-2 ATL08 Version 7',vertical_reference='ATL08 heights above WGS84 ellipsoid, ITRF2014 (product dictionary)',units='degrees and metres',file_size_bytes=len(raw),sha256=hashlib.sha256(raw).hexdigest(),geographic_coverage=BOUNDS,observation_count=len(rows))
    def review(a,b):
        p=root/'source_catalogue.json';p.write_text(json.dumps({'source_files':[a,b]}));return hashlib.sha256(p.read_bytes()).hexdigest()
    def run(a,b):return prepare(root,review(a,b),'regional',['pilot'],FIRST,LAST)
    a=save('regional',[ROW]);b=save('pilot',[ROW]);out=run(a,b);assert len(out['rows'])==1 and out['regions']=={'regional':1,'pilot':1} and out['status']=='conditional-reference' and out['rows'][0][-1]==['pilot']
    rejects(lambda:run({**a,'sha256':'0'*64},b));rejects(lambda:run({**a,'vertical_reference':'EGM2008'},b));rejects(lambda:run({**a,'observation_count':2},b))
    r=ROW.copy();r[10]=r[10].replace('_service','_alias');duplicate=save('regional',[ROW,r]);rejects(lambda:run(duplicate,b))
    a=save('regional',[ROW]);r=ROW.copy();r[4]='5';b=save('pilot',[r]);rejects(lambda:run(a,b))
print(json.dumps({'status':'PASS','negative':negative,'validPilotDedup':True,'canonicalServiceAlias':True,'uncertaintyFillControls':4}))

# Complete identity and reviewed source checks exercise an otherwise valid full audit.
import struct
import numpy as np
import rasterio
from rasterio.transform import from_origin
from auditTerrainReferenceReplay import audit
with tempfile.TemporaryDirectory() as temp:
    root=Path(temp)
    ref=root/'reference.json'; ref.write_text(json.dumps({'schema':1,'status':'conditional-reference','verticalDatum':'EPSG:4979','unit':'m','rows':[[*key,*v,['pilot']]]}))
    geoid=root/'geoid.gug'; geoid.write_bytes(b'GUG1'+struct.pack('>4d2i',-90,-180,90,90,3,4)+struct.pack('>12f',*([-5]*12)))
    raster=root/'source.tif'
    def make_raster(datum='EPSG:3855',unit='m',registration='Area',external=False):
        # Create actual independent raw source bytes with deliberately selectable tags.
        for p in (raster,Path(str(raster)+'.msk')):p.unlink(missing_ok=True)
        with rasterio.Env(GDAL_TIFF_INTERNAL_MASK=False), rasterio.open(raster,'w',driver='GTiff',width=2,height=2,count=1,dtype='float32',crs='EPSG:4326',transform=from_origin(-90,18,1,1)) as ds:
            ds.write(np.ones((2,2),dtype='float32'),1)
            ds.update_tags(AREA_OR_POINT=registration)
            if datum:ds.update_tags(VERTICAL_DATUM=datum)
            if unit:ds.set_band_unit(1,unit)
            if external:ds.write_mask(np.array([[255,255],[255,0]],dtype='uint8'))
    make_raster()
    def ent(p):return {'path':p.name,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}
    header='granule,beam,segment_begin,segment_end,lat,lon,observed_h,uncertainty_m,regions,N_egm2008,a_H,a_h,a_residual'
    row=','.join(map(str,[*key,*v,'pilot',-5,1,-4,-.25]))
    replay=root/'replay.csv';config=root/'audit.json'
    def run(lines=None,model=None,geoid_review=None,raw_config=None):
        replay.write_text('\n'.join(lines if lines is not None else [header,row])+'\n')
        m={'name':'a',**ent(raster),'scale':1,'offset':0,'toleranceM':1e-5,'verticalDatum':'EPSG:3855','verticalUnit':'m','surfaceKind':'DTM','registration':'Area','allowUntaggedMetres':False,'allowUntaggedDatum':False}
        g={**ent(geoid),'verticalDatum':'EPSG:3855','horizontalCrs':'EPSG:4326','unit':'m','direction':'ellipsoid-minus-geoid'}
        cfg={'reference':ent(ref),'replay':ent(replay),'geoid':{**g,**(geoid_review or {})},'rawModels':[{**m,**(model or {})}]}
        config.write_text(raw_config(cfg) if raw_config else json.dumps(cfg))
        return audit(root,config,ent(config)['sha256'])
    assert run()['models']['a']['rawNumericalMaxErrorM']==0
    before=negative
    for lines in ([header],[header,row,row],[header,row.replace('gt1l','BROKEN')],[header,row+'\0']):rejects(lambda:run(lines))
    assert negative-before==4
    before=negative
    # Rehashed semantic tampering must not pass an arithmetic-only oracle.
    for kw in ({'datum':'EPSG:5773'},{'unit':'ft'},{'datum':None},{'unit':None},{'registration':'Point'},{'external':True}):
        make_raster(**kw)
        rejects(lambda:run())
    make_raster()
    for model in ({'toleranceM':1000},{'toleranceM':float('nan')},{'toleranceM':True},{'surfaceKind':'DSM'},{'verticalDatum':'EPSG:5773'},{'verticalUnit':'ft'},{'scale':.1},{'allowUntaggedMetres':'yes'}):rejects(lambda:run(model=model))
    rejects(lambda:run([header,row.replace(',-5,1,-4,-0.25',',-5,101,96,-100.25')],model={'toleranceM':1000}))
    rejects(lambda:run(geoid_review={'direction':'geoid-minus-ellipsoid'}))
    rejects(lambda:run(raw_config=lambda c:json.dumps(c)[:-1]+',"rawModels":[]}'))
    rejects(lambda:run(raw_config=lambda c:json.dumps(c).replace('1e-05','1e999')))
    # Valid evidence survives explicit untagged-metre review, but never overrides a contradictory tag.
    make_raster(unit=None);assert run(model={'allowUntaggedMetres':True})['observations']==1
    make_raster(datum='EPSG:5773',unit='ft');rejects(lambda:run(model={'allowUntaggedMetres':True,'allowUntaggedDatum':True}))
    make_raster();assert run()['observations']==1
    # Corrupt the original derived observations AND replay consistently: the
    # auditor must reject the physical/schema violation before arithmetic.
    old_reference=ref.read_text();old_row=row
    baseline=negative
    for index,bad in [(4,-91),(4,91),(5,181),(5,-181),(6,100001),(7,-1),(7,100001),(7,True),(7,'0.25'),(2,True),(3,2**53),(0,'station\n'),(1,'GNSS,'),(8,['all']),(8,['pilot','pilot']),(8,['pilot|other']),(8,['pilot\n'])]:
        data=json.loads(old_reference);r=data['rows'][0];r[index]=bad
        ref.write_text(json.dumps(data));parts=[*r[:8],'|'.join(r[8]),-5,1,-4,-.25]
        rejects(lambda:run([header,','.join(map(str,parts))]))
    # R84 silently replaced the complete aggregate with a tagged subset.
    data=json.loads(old_reference);first=data['rows'][0];second=['station2',*first[1:8],['all']]
    data['rows']=[first,second];ref.write_text(json.dumps(data))
    rejects(lambda:run([header,old_row,','.join(map(str,[*second[:8],'all',-5,1,-4,-.25]))]))
    ref.write_text(old_reference);assert run()['subsets']['all']['observations']==1
    print(json.dumps({'derivedReferenceAuditNegative':negative-baseline,'completeAggregatePositive':1}))
    print(json.dumps({'outputCompletenessNegative':4,'newSemanticNegative':negative-before,'totalNegative':negative,'fullAuditPositive':3}))

# Unequal granule sizes can reverse point-weighted comparison preference. The
# diagnostic must expose that sensitivity, not claim statistical independence.
from terrainReferenceGranuleDiagnostics import diagnose
control=diagnose(['large']*9+['small'],[[0,2]]*9+[[5,0]],['a','b'])
assert control['models']['a']['pointWeightedRmseM']<control['models']['b']['pointWeightedRmseM']
assert control['models']['a']['equalGranuleRmseM']>control['models']['b']['equalGranuleRmseM']
assert control['pairs'][0]['leaveOneGranuleOutDeltaRmseM']==[-2.,5.]
assert control['largestGranuleShare']==.9 and control['sourceAuthority'] is False
assert diagnose(['only'],[[0,1]],['a','b'])['pairs'][0]['leaveOneGranuleOutDeltaRmseM'] is None
assert diagnose([],np.empty((0,2)),['a','b'])['granules']==0
print(json.dumps({'granuleSensitivityControls':6,'status':'PASS'}))
