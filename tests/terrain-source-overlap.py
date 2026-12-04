#!/usr/bin/env python3
"""File: tests/terrain-source-overlap.py — offline source reconciliation controls.
Depends on scripts/narco/auditTerrainSourceOverlap.py, rasterio and numpy.
Tests native pixel-centre evaluation, positive-weight missing masks, scaled
integer and differing lattices, source/datum/unit/identity/budget rejection.
Temporary synthetic files only, metres/degrees; no survey or runtime acceptance.
Consumer R79 offline engineering validation; R79 register/world-reconstruction.md.
"""
from pathlib import Path
import tempfile
import sys
import numpy as np
import rasterio
from rasterio.transform import from_origin
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts/narco'))
from auditTerrainSourceOverlap import compare,bilinear_at
from importRegionalElevation import digest


def fixture(path,values,origin,spacing,scale=1,datum='EPSG:3855'):
    """Build independent native-coordinate witnesses and exact manifest entry."""
    t=from_origin(*origin,spacing,spacing)
    with rasterio.open(path,'w',driver='GTiff',width=values.shape[1],height=values.shape[0],count=1,dtype=values.dtype,crs='EPSG:4326',transform=t,nodata=-9999) as ds:
        ds.write(values,1);ds.update_tags(AREA_OR_POINT='Area',VERTICAL_DATUM=datum);ds.scales=(scale,)
    with rasterio.open(path) as ds:
        return dict(sha256=digest(path),size_bytes=path.stat().st_size,dataset_identifier=path.stem,validation_status='PASS synthetic',data_type=values.dtype.name,horizontal_crs='EPSG:4326',vertical_datum=datum,decodedVerticalUnit='m',dimensions=[ds.width,ds.height],pixel_registration='Area',scale_tag=scale,offset_tag=0,nodata=-9999,native_pixel_size_degrees=[t.a,t.e],bounds_wsen=list(ds.bounds))


with tempfile.TemporaryDirectory() as root:
    p=Path(root);a=p/'reference.tif';b=p/'comparison.tif';c=p/'wrong-datum.tif'
    x=np.array([[0,10,20],[10,20,30],[20,30,40]],dtype='float32')
    y=np.array([[0,100,200],[100,-9999,300],[200,300,400]],dtype='int32')
    ar=fixture(a,x,(10,20),.25);br=fixture(b,y,(10,20),.25,.1)
    cr=fixture(c,y,(10,20),.125,.1,'EPSG:5773');m={'datasets':[ar,br,cr]}
    result=compare(m,a,b,[0,0,3,3]);assert result['stats']['paired']==8 and result['stats']['comparisonMissing']==1
    assert result['stats']['rmseM']==0
    with rasterio.open(b) as ds:
        # The missing centre must not contaminate zero-weight exact nodes,
        # nor be renormalized away at a genuinely fractional location.
        lat=np.array([19.875,19.75,19.875,19.875,19.375]);lon=np.array([10.125,10.25,10.25,10.0,10.625])
        v=bilinear_at(ds,lat,lon,.1,0)
        assert v[0]==0 and np.isnan(v[1]) and v[2]==5 and np.isnan(v[3]) and v[4]==40
    negatives=0
    def reject(manifest,ref=a,other=b,window=[0,0,3,3]):
        global negatives
        try:compare(manifest,ref,other,window)
        except ValueError:negatives+=1
        else:raise AssertionError('Invalid comparison admitted')
    reject(m,other=c);reject(m,other=a);reject(m,window=[0,0,400,400]);reject(m,window=[2,2,2,2])
    for fields in [{'sha256':'a'*64},{'decodedVerticalUnit':'ft'},{'scale_tag':1},{'validation_status':'QUARANTINED'},{'pixel_registration':'Point'},{'data_type':'float32'},{'dimensions':[4,4]}]:
        reject({'datasets':[ar,br|fields]})
    print(f'TERRAIN_SOURCE_OVERLAP_PASS controls=14 negatives={negatives}')
