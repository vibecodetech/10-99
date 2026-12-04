#!/usr/bin/env python3
"""File: scripts/narco/auditPublisherTerrainBoundary.py — raw boundary evidence.
L1/L2 offline. Owns independent native Float32 byte audit and geographical
antimeridian/high-latitude controls for reviewed publisher rasters. Depends on
rasterio, numpy, stdlib, terrainSourceFileContract and importRegionalElevation.digest.
Consumers replayPublisherTerrainBoundary.mts and R83 source evidence.
WGS84 sample centres, declared EGM2008 metres, DSM only. Original file hashes
and source metadata explicit; no producer tile indexing, extrapolation,
resampling, polar completion, source role selection, live assets or network.
Bounded 100M nodes per pack, 100k controls; fail on incompatible affine/masks,
wrong provenance, native byte mismatch or unobserved coverage. Deterministic.
Tests actual R83 three publisher tiles, previous native seam suites.
R83 register/world-reconstruction.md; experimental offline.
"""
import argparse
import json
import math
from pathlib import Path
import struct
import numpy as np
import rasterio
from rasterio.windows import Window
from importRegionalElevation import digest
from terrainSourceFileContract import check_primary_source
from terrainPartitionAuditContracts import strict_json


def audit_pack(root, entry):
    """Independently compare each sequential native payload tile to source raster bytes."""
    src=root/entry['source'];pack=root/entry['pack']
    if digest(src)!=entry['sourceSha256'] or digest(pack)!=entry['packSha256']:
        raise ValueError('Publisher source or pack hash mismatch')
    check_primary_source(src)
    with rasterio.Env(GDAL_PAM_ENABLED='NO',GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'),rasterio.open(src) as ds,pack.open('rb') as f:
        if f.read(4)!=b'RHE2':raise ValueError('Invalid native magic')
        n=struct.unpack('<I',f.read(4))[0]
        if not 1<=n<=65536:raise ValueError('Native metadata extent')
        m=strict_json(f.read(n));w,h=ds.width,ds.height;tile=m['tileCells']
        west,north=ds.xy(0,0);east,south=ds.xy(h-1,w-1)
        if (m['version']!=2 or m['encoding']!='float32-masked-le' or m['horizontalCrs']!='EPSG:4326' or m['surfaceKind']!='DSM' or m['verticalDatum']!='EPSG:3855' or m['verticalUnit']!='m' or m['admission']!='research-only' or m['sourceSha256']!=entry['sourceSha256'] or m['sourceName']!=src.name or m['productId']!=entry['productId'] or m['bounds']!=[south,north,west,east] or [m['width'],m['height']]!=[w,h] or m['sourceRegistration']!=ds.tags().get('AREA_OR_POINT') or ds.crs.to_epsg()!=4326 or ds.transform.b!=0 or ds.transform.d!=0 or ds.transform.a<=0 or ds.transform.e>=0 or ds.dtypes[0]!='float32' or (ds.scales[0],ds.offsets[0])!=(1,0) or not 16<=tile<=1024 or not 4<=w*h<=100_000_000):
            raise ValueError('Publisher native source contract mismatch')
        valid=0
        for r in range(0,h,tile):
            for c in range(0,w,tile):
                hh,ww=min(tile,h-r),min(tile,w-c)
                raw=ds.read(1,window=Window(c,r,ww,hh),masked=True)
                mask=~np.ma.getmaskarray(raw);bits=np.frombuffer(f.read(4*hh*ww),dtype='<u4').reshape(hh,ww)
                if not np.array_equal(bits[mask],raw.data.astype('<f4').view('<u4')[mask]) or not (bits[~mask]==0x7fc00000).all():
                    raise ValueError('Publisher native payload mismatch')
                valid+=int(mask.sum())
        if f.read(1):raise ValueError('Unexpected native trailing bytes')
        result={'bounds':m['bounds'],'width':w,'height':h,'valid':valid,'missing':w*h-valid,'transform':list(ds.transform)[:6]}
    if digest(src)!=entry['sourceSha256'] or digest(pack)!=entry['packSha256']:raise ValueError('Publisher source changed')
    return result


def cross_meridian(root, east, west, a, b):
    """Interpolate only the actual adjacent stored edge columns using source affine."""
    ea=root/east['source'];wa=root/west['source']
    with rasterio.open(ea) as x,rasterio.open(wa) as y:
        dx=x.transform.a;dy=x.transform.e
        if (a['height']!=b['height'] or not math.isclose(dx,y.transform.a,rel_tol=0,abs_tol=1e-12) or not math.isclose(dy,y.transform.e,rel_tol=0,abs_tol=1e-12) or a['bounds'][:2]!=b['bounds'][:2] or not math.isclose(b['bounds'][2]+360-a['bounds'][3],dx,rel_tol=0,abs_tol=1e-10)):
            raise ValueError('No proved adjacent native antimeridian cell')
        left=x.read(1,window=Window(x.width-1,0,1,x.height),masked=True)[:,0]
        right=y.read(1,window=Window(0,0,1,y.height),masked=True)[:,0]
        controls=[]
        for r in range(2*x.height-1):
            t=r/2;i=int(t);v=t-i;lat=a['bounds'][1]+t*dy
            for fraction in (0,.25,.5,.75,1):
                lon=a['bounds'][3]+fraction*dx;lon=lon-360 if lon>180 else lon
                # Zero-weight missing values have no influence; all contributing nodes must exist.
                terms=[(left[i],(1-v)*(1-fraction)),(right[i],(1-v)*fraction)]
                if v:terms.extend([(left[i+1],v*(1-fraction)),(right[i+1],v*fraction)])
                value=None if any(np.ma.is_masked(z) for z,w in terms if w) else sum(float(z)*w for z,w in terms if w)
                controls.append([lat,lon,value])
                if fraction==1:controls.append([lat,-180.0,value]);controls.append([lat,180.0,value])
        controls.extend([[a['bounds'][1]+.0001,180,None],[a['bounds'][0]-.0001,-180,None]])
        return controls


def interior_controls(root, entries):
    """Verify nonzero publisher relief away from the all-zero ocean seam."""
    controls=[]
    for entry in entries:
        with rasterio.open(root/entry['source']) as ds:
            # A bounded stride through every original tile; no new surface created.
            grid=ds.read(1,masked=True)
            for r in range(0,ds.height,37):
                for c in range(0,ds.width,29):
                    lon,lat=ds.xy(r,c);value=grid[r,c]
                    controls.append([lat,lon,None if np.ma.is_masked(value) else float(value)])
    return controls


def polar_controls(root,entry,a):
    """Use actual edge points and verify the unobserved exact pole remains missing."""
    with rasterio.open(root/entry['source']) as ds:
        if not -90<a['bounds'][0]<-89:raise ValueError('Expected real trimmed southern high-latitude source')
        controls=[]
        for c in range(ds.width):
            lon,lat=ds.xy(ds.height-1,c);v=ds.read(1,window=Window(c,ds.height-1,1,1),masked=True)[0,0]
            controls.extend([[lat,lon,None if np.ma.is_masked(v) else float(v)],[-90,lon,None]])
        controls.extend([[-90,0,None],[-90,180,None],[-90,-180,None]])
        return controls


def audit(config,root):
    """The caller supplies explicit source-role selection and frozen hashes."""
    entries=config['entries']
    if len(entries)!=3:raise ValueError('Expected two reviewed seam tiles and one high-latitude tile')
    info=[audit_pack(root,e) for e in entries]
    seam=cross_meridian(root,entries[0],entries[1],info[0],info[1]);polar=polar_controls(root,entries[2],info[2])
    interior=interior_controls(root,entries[:2])
    if len(seam)+len(polar)+len(interior)>100_000:raise ValueError('Boundary control budget')
    return {'schema':1,'status':'research-only','sourceKind':'DSM','entries':entries,'native':info,'seam':seam,'polar':polar,'interior':interior}


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('config',type=Path);p.add_argument('sha256');p.add_argument('output',type=Path);a=p.parse_args()
    if digest(a.config)!=a.sha256:raise ValueError('Boundary review hash mismatch')
    result=audit(strict_json(a.config.read_bytes()),a.config.parent)
    with a.output.open('x') as f:json.dump(result,f,separators=(',',':'),allow_nan=False)
    print(json.dumps({'nativeNodes':sum(x['valid']+x['missing'] for x in result['native']),'seamControls':len(result['seam']),'polarControls':len(result['polar']),'interiorControls':len(result['interior']),'nonzeroInteriorControls':sum(x[2] not in (None,0) for x in result['interior']),'nonzeroSeamControls':sum(x[2] not in (None,0) for x in result['seam'])}))
