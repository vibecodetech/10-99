#!/usr/bin/env python3
"""File: scripts/narco/auditNativeTerrainPartition.py — independent partition byte audit.
L1/L2 offline evidence. Owns exact manifest and native pack verification against
original parent raster, disjoint rectangle coverage, and bounded seam controls.
Depends on rasterio, numpy, stdlib, auditTerrainSourceOverlap.bilinear_at,
importRegionalElevation.digest/exact_float64, reviewedTerrainEncoding.py and
terrainPartitionAuditContracts.py and terrainSourceFileContract.py. Consumers replayNativeTerrainPartition.mts,
tests/native-terrain-partition.py. Does not use producer tile-address helpers;
sequential row-major tile decoding. WGS84 native degrees/source datum metres.
No source mutation, resampling, automatic priority, physics or publishing.
All payload words, raw validity, file hashes, source registration and native
coordinates checked; bounded 1024-square tiles, <=100k seam controls. Fails on
inconsistent identity/coverage/encoding; reports source-relative precision only.
R80/R81 registers, world-reconstruction.md. Experimental construction-only.
"""
import argparse
import json
import math
from pathlib import Path
import struct
import numpy as np
import rasterio
from rasterio.windows import Window
from importRegionalElevation import digest, datum_evidence, exact_float64
from reviewedTerrainEncoding import load_encoding_review
from types import SimpleNamespace
from terrainPartitionAuditContracts import (checked_file, descriptor, strict_json,
    check_child_metadata)
from terrainSourceFileContract import check_primary_source
from auditTerrainSourceOverlap import bilinear_at


def audit(parent,manifest_path,expected_hash):
    """Verify the actual original parent and every stored native sample."""
    root=manifest_path.parent
    m=descriptor(manifest_path,expected_hash,1_048_576)
    check_primary_source(parent)
    if (type(m['schema']) is not int or m['schema']!=1 or m['admission']!='research-only' or
        digest(parent)!=m['parentSourceSha256'] or not isinstance(m['entries'],list) or
        not 1<=len(m['entries'])<=64 or m['surfaceKind'] not in ('DTM','DSM','bathymetry') or
        not isinstance(m['productId'],str) or not m['productId'].strip()):
        raise ValueError('Invalid partition lineage')
    original_review=None
    if m['parentReview'] is not None:
        review_path=checked_file(root,m['parentReview'],m['parentReviewSha256'])
        # Reuse the reviewed encoding admission contract, not the payload encoder.
        review_args=SimpleNamespace(product_id=m['productId'],surface_kind=m['surfaceKind'],vertical_datum=m['verticalDatum'])
        reviewed=load_encoding_review(review_path,m['parentReviewSha256'],m['parentSourceSha256'],review_args)
        original_review={k:v for k,v in reviewed.items() if k!='reviewSha256'}
    elif m['parentReviewSha256'] is not None:raise ValueError('Missing parent review')
    with rasterio.Env(GDAL_PAM_ENABLED='NO',GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'),rasterio.open(parent) as ds:
        if (ds.driver!='GTiff' or ds.count!=1 or ds.subdatasets or {Path(f).resolve() for f in ds.files}!={parent.resolve()} or [ds.width,ds.height]!=[m['width'],m['height']] or list(ds.transform)[:6]!=m['transform'] or ds.tags().get('AREA_OR_POINT')!=m['registration']):
            raise ValueError('Parent grid mismatch')
        west,north=ds.xy(0,0);east,south=ds.xy(ds.height-1,ds.width-1)
        if (ds.crs is None or ds.crs.to_epsg()!=4326 or m['bounds']!=[south,north,west,east] or
            not (-90<=south<north<=90 and -180<=west<east<=180) or
            ds.transform.b!=0 or ds.transform.d!=0 or ds.transform.a<=0 or ds.transform.e>=0 or
            m['registration'] not in ('Point','Area') or np.dtype(ds.dtypes[0]).kind not in 'iuf' or
            (ds.units[0] and ds.units[0].strip().lower() not in ('m','metre','metres','meter','meters')) or
            datum_evidence(ds,m['verticalDatum'])!=m['verticalDatumEvidence'] or
            type(m['maxPackNodes']) is not int or not 4<=m['maxPackNodes']<=100_000_000):
            raise ValueError('Parent coordinates, datum or budget mismatch')
        scale,offset=ds.scales[0],ds.offsets[0]
        if original_review is None and (scale,offset)!=(1,0):raise ValueError('Missing reviewed encoding')
        if original_review is not None and (original_review['rawDataType']!=ds.dtypes[0] or (original_review['scaleToMetres'],original_review['offsetM'])!=(scale,offset)):
            raise ValueError('Parent reviewed encoding mismatch')
        rectangles=[];total=valid=0;max_error=0.;seen=set()
        for e in m['entries']:
            r,c,h,w=e['window']
            if any(type(v) is not int for v in (r,c,h,w)) or min(r,c)<0 or min(h,w)<2 or r+h>ds.height or c+w>ds.width or h*w>min(m['maxPackNodes'],100_000_000):raise ValueError('Invalid partition rectangle')
            if any(max(r,y)<min(r+h,y+hh) and max(c,x)<min(c+w,x+ww) for y,x,hh,ww in rectangles):raise ValueError('Overlapping partition rectangles')
            rectangles.append((r,c,h,w));total+=h*w
            if e['sourceSha256'] in seen:raise ValueError('Duplicate source identity')
            seen.add(e['sourceSha256'])
            child=checked_file(root,e['source'],e['sourceSha256']);pack=checked_file(root,e['pack'],e['packSha256'])
            if pack.stat().st_size!=e['packBytes']:raise ValueError('Pack extent mismatch')
            review_sha=e['encodingReviewSha256']
            if original_review is not None:
                child_review=descriptor(checked_file(root,e['encodingReview'],review_sha),review_sha,16384)
                if child_review!={**original_review,'sourceSha256':e['sourceSha256']}:raise ValueError('Child encoding lineage differs')
            elif e['encodingReview'] is not None or review_sha is not None:raise ValueError('Unexpected child review')
            # Inspect ambient dependencies before opening the isolated raster view.
            check_primary_source(child)
            with rasterio.open(child) as source,pack.open('rb') as f:
                # Physical window identity and exact sequential payload contract.
                check_child_metadata(ds,source,ds.window_transform(Window(c,r,w,h)),w,h)
                if f.read(4)!=b'RHE2':raise ValueError('Invalid pack magic')
                length=struct.unpack('<I',f.read(4))[0]
                if not 1<=length<=65536:raise ValueError('Invalid pack metadata extent')
                meta=strict_json(f.read(length))
                if not isinstance(meta,dict):raise ValueError('Native pack metadata must be an object')
                tile=meta['tileCells']
                west,north=ds.xy(r,c);east,south=ds.xy(r+h-1,c+w-1)
                if (meta['version']!=2 or meta['encoding']!='float32-masked-le' or meta['admission']!='research-only' or meta['horizontalCrs']!='EPSG:4326' or meta['verticalUnit']!='m' or meta['sourceSha256']!=e['sourceSha256'] or (meta['width'],meta['height'])!=(w,h) or not np.allclose(meta['bounds'],[south,north,west,east],rtol=0,atol=1e-12) or meta['bounds']!=e['bounds'] or meta['productId']!=m['productId'] or meta['surfaceKind']!=m['surfaceKind'] or meta['verticalDatum']!=m['verticalDatum'] or meta['sourceRegistration']!=m['registration'] or type(tile) is not int or not 16<=tile<=1024 or not math.isfinite(meta['maxErrorM']) or meta['maxErrorM']<=0 or meta.get('sourceEncoding',{}).get('reviewSha256')!=review_sha):raise ValueError('Pack lineage mismatch')
                # The native header must describe this exact child and the same datum/unit evidence.
                if (meta.get('sourceName')!=child.name or meta.get('verticalDatumEvidence')!=m['verticalDatumEvidence'] or
                    meta.get('verticalUnitEvidence')!=('band-tag' if ds.units[0] else 'product-declaration') or
                    any(not isinstance(meta.get(k),str) or not meta[k].strip() for k in ('sourceUri','attribution'))):
                    raise ValueError('Pack source provenance mismatch')
                if original_review is not None:
                    expected_encoding={k:original_review[k] for k in ('rawDataType','scaleToMetres','offsetM','reference')}
                    expected_encoding['reviewSha256']=review_sha
                    if meta.get('sourceEncoding')!=expected_encoding:raise ValueError('Pack reviewed encoding mismatch')
                elif 'sourceEncoding' in meta:raise ValueError('Unexpected pack encoding review')
                local_valid=0;local_error=0.
                for y in range(0,h,tile):
                    for x in range(0,w,tile):
                        rows,cols=min(tile,h-y),min(tile,w-x)
                        orig=ds.read(1,window=Window(c+x,r+y,cols,rows),masked=True)
                        derived=source.read(1,window=Window(x,y,cols,rows),masked=True)
                        mask=~np.ma.getmaskarray(orig)
                        if orig.data.tobytes()!=derived.data.tobytes() or not np.array_equal(mask,~np.ma.getmaskarray(derived)):raise ValueError('Derived raw source mismatch')
                        bits=np.frombuffer(f.read(4*rows*cols),dtype='<u4').reshape(rows,cols)
                        vals=exact_float64(orig.data[mask])
                        if original_review is not None:vals=vals*scale+offset
                        expected=vals.astype('<f4').view('<u4')
                        if not np.isfinite(vals).all() or not np.array_equal(bits[mask],expected) or not (bits[~mask]==0x7fc00000).all():raise ValueError('Native payload differs from raw source')
                        error=float(np.max(np.abs(bits[mask].view('<f4').astype(np.float64)-vals))) if vals.size else 0.
                        if error>meta['maxErrorM']:raise ValueError('Native encoding precision exceeded')
                        local_error=max(local_error,error);local_valid+=int(mask.sum())
                if f.read(1) or local_valid!=e['valid'] or h*w-local_valid!=e['missing'] or local_error!=e['maxObservedErrorM']:raise ValueError('Pack count, precision or extent mismatch')
                valid+=local_valid;max_error=max(max_error,local_error)
            if digest(child)!=e['sourceSha256'] or digest(pack)!=e['packSha256']:raise ValueError('Derived bytes changed during verification')
        if total!=ds.width*ds.height:raise ValueError('Incomplete parent coverage')
        # Generate native half-cell controls across every internal boundary.
        # A uniform bounded stride is applied if a boundary is exceptionally wide.
        controls=[]
        for i,(r,c,h,w) in enumerate(rectangles):
            for y,x,hh,ww in rectangles[i+1:]:
                if r+h==y or y+hh==r:
                    start,end=max(c,x),min(c+w,x+ww)
                    if start<end:controls.extend(seam(ds,max(r,y)-.5,start,end,True,scale,offset))
                if c+w==x or x+ww==c:
                    start,end=max(r,y),min(r+h,y+hh)
                    if start<end:controls.extend(seam(ds,max(c,x)-.5,start,end,False,scale,offset))
                if len(controls)>100_000:raise ValueError('Seam control budget exceeded')
        # Interior rectangle corners exercise four-owner cells and T junctions,
        # not merely one-dimensional shared boundaries.
        junctions=set()
        for r,c,h,w in rectangles:
            for y in (r,r+h):
                for x in (c,c+w):
                    if 0<y<ds.height and 0<x<ds.width:junctions.add((y,x))
        for y,x in sorted(junctions):
            lat=np.array([ds.transform.f+y*ds.transform.e]);lon=np.array([ds.transform.c+x*ds.transform.a])
            z=bilinear_at(ds,lat,lon,scale,offset)[0]
            controls.append([float(lat[0]),float(lon[0]),float(z) if np.isfinite(z) else None])
        if not controls:
            # A parent already within the partition budget still receives native
            # checks, so producer and replay accept the same one-pack contract.
            rows=np.array([0,0,ds.height-1,ds.height-1,(ds.height-1)/2])
            cols=np.array([0,ds.width-1,0,ds.width-1,(ds.width-1)/2])
            lat=ds.transform.f+(rows+.5)*ds.transform.e;lon=ds.transform.c+(cols+.5)*ds.transform.a
            # Corner/centre windows are evaluated independently for bounded I/O.
            for a,b in zip(lat,lon):
                z=bilinear_at(ds,np.array([a]),np.array([b]),scale,offset)[0]
                controls.append([float(a),float(b),float(z) if np.isfinite(z) else None])
        if len(controls)>100_000:raise ValueError('Seam control budget exceeded')
    if digest(parent)!=m['parentSourceSha256']:raise ValueError('Parent bytes changed')
    return dict(manifestSha256=expected_hash,parentSourceSha256=m['parentSourceSha256'],verifiedNodes=total,valid=valid,missing=total-valid,maxErrorM=max_error,controls=controls)


def seam(ds,fixed,start,end,horizontal,scale,offset):
    """Use the original affine and an independent missing-aware bilinear oracle."""
    # The actual 10,000-column seam is sampled at every node and midpoint.
    stride=max(1,math.ceil((end-start)/10_000))
    q=np.unique(np.r_[np.arange(start,end,stride),np.arange(start+.5,end-1,stride),end-1])
    row=np.full(q.shape,fixed) if horizontal else q
    col=q if horizontal else np.full(q.shape,fixed)
    t=ds.transform;lat=t.f+(row+.5)*t.e;lon=t.c+(col+.5)*t.a
    result=[]
    # Bound the source comparison window even for very long native boundaries.
    for i in range(0,len(q),1024):
        la,lo=lat[i:i+1024],lon[i:i+1024]
        v=bilinear_at(ds,la,lo,scale,offset)
        result.extend([float(a),float(b),float(z) if np.isfinite(z) else None] for a,b,z in zip(la,lo,v))
    return result


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('parent',type=Path);p.add_argument('manifest',type=Path);p.add_argument('manifest_sha256');p.add_argument('output',type=Path);args=p.parse_args()
    report=audit(args.parent,args.manifest,args.manifest_sha256)
    with args.output.open('x') as f:json.dump(report,f,separators=(',',':'),allow_nan=False)
    print(json.dumps({**report,'controls':len(report['controls'])},allow_nan=False))
