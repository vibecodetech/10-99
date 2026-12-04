#!/usr/bin/env python3
"""File: scripts/narco/partitionMaskedTerrainSource.py — native partition transaction.
L1/L2 offline construction. Owns exact parent snapshot admission, derived-window
lineage, bounded child RHE2 construction, and manifest-last publication. Depends
on nativeTerrainSourceWindows.py, importRegionalElevation.py,
importMaskedRegionalElevation.py, reviewedTerrainEncoding.py, rasterio, stdlib.
Consumer tests/native-terrain-partition.py and replayNativeTerrainPartition.mts.
No world manifest change, runtime fetching, datum transform, source priority or
physical admission. WGS84 native centre degrees, source-datum metres, pixel
rectangles row/column/height/width. Parent identity and optional review verified;
child source identities are real derived TIFF SHA256, not aliases of the parent.
At most 64 packs of <=100M nodes. All samples/masks verified against the archived
parent before encoding. Child reviews retain the original scale/offset; manifest
captures ancestry and exact pack hashes. Exclusive output folder, manifest last,
cleanup on failure, L1 archives never deleted. No concurrent writers to owned
output. R80 register, world-reconstruction.md; experimental research-only.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import tempfile
from types import SimpleNamespace
import rasterio
from importRegionalElevation import archive_source, digest, inspect_grid
from importMaskedRegionalElevation import import_masked_source
from reviewedTerrainEncoding import load_encoding_review
from nativeTerrainSourceWindows import MAX_PACKS, MAX_PACK_NODES, plan_windows, copy_window


def json_bytes(value):
    """Canonical deterministic evidence bytes; nonfinite metadata is inadmissible."""
    return (json.dumps(value,sort_keys=True,separators=(',',':'),allow_nan=False)+'\n').encode()


def partition_source(args):
    """Archive original, validate all disjoint child windows, publish manifest last."""
    src=Path(args.source);out=Path(args.output);archive=Path(args.archive)
    if out.exists():raise ValueError('Partition output already exists')
    if archive.resolve().is_relative_to(out.resolve()):raise ValueError('Durable archive must be outside the transaction output')
    sha=digest(src)
    if sha!=args.source_sha256:raise ValueError('Parent source checksum mismatch')
    reviewed=load_encoding_review(args.encoding_review,args.encoding_review_sha256,sha,args)
    archived=archive_source(src,archive,sha)
    # Parent grid budget is separate from the unchanged per-pack limit.
    with rasterio.Env(GDAL_PAM_ENABLED='NO',GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'),rasterio.open(archived) as ds:
        windows=plan_windows(ds.width,ds.height,args.max_pack_nodes)
        bounds,registration,datum_evidence=inspect_grid(ds,args.assume_metres,args.area_centres,args.vertical_datum,
            reviewed_encoding=reviewed,max_source_nodes=MAX_PACKS*MAX_PACK_NODES)
        out.mkdir(parents=True,exist_ok=False)
        try:
            entries=[]
            parent_review_name=None
            if reviewed is not None:
                # Preserve the exact reviewed input, not a regenerated assertion.
                with Path(args.encoding_review).open("rb") as stream: original_review=stream.read(16385)
                if hashlib.sha256(original_review).hexdigest()!=args.encoding_review_sha256:
                    raise ValueError("Parent review changed during partition")
                parent_review_name="parent-encoding.json"
                (out/parent_review_name).write_bytes(original_review)
            for r,c,h,w in windows:
                stem=f'row{r:09d}-col{c:09d}-h{h}-w{w}'
                child=out/(stem+'.tif');pack=out/(stem+'.rhe2')
                expected_valid=copy_window(ds,child,(r,c,h,w))
                child_sha=digest(child)
                child_review=None;child_review_sha=None
                if reviewed is not None:
                    # A derived source cannot reuse its parent's exact-byte review.
                    record={k:v for k,v in reviewed.items() if k!='reviewSha256'}
                    record['sourceSha256']=child_sha
                    child_review=out/(stem+'.encoding.json')
                    raw=json_bytes(record);child_review.write_bytes(raw)
                    child_review_sha=hashlib.sha256(raw).hexdigest()
                child_args=SimpleNamespace(**vars(args))
                child_args.source=str(child);child_args.output=str(pack)
                child_args.encoding_review=child_review;child_args.encoding_review_sha256=child_review_sha
                info=import_masked_source(child_args)
                if info['valid']!=expected_valid or info['metadata']['sourceSha256']!=child_sha or info['valid']+info['missing']!=h*w:
                    raise ValueError('Child pack validity or identity mismatch')
                entries.append(dict(window=[r,c,h,w],source=child.name,sourceSha256=child_sha,
                    encodingReview=child_review.name if child_review else None,encodingReviewSha256=child_review_sha,
                    pack=pack.name,packSha256=info['packSha256'],packBytes=info['bytes'],
                    valid=info['valid'],missing=info['missing'],maxObservedErrorM=info['maxObservedErrorM'],bounds=info['metadata']['bounds']))
            if sum(e['valid']+e['missing'] for e in entries)!=ds.width*ds.height or digest(archived)!=sha or digest(src)!=sha:
                raise ValueError('Partition extent or parent changed')
            manifest=dict(schema=1,admission='research-only',parentSourceSha256=sha,parentSourceName=src.name,
                parentReview=parent_review_name,parentReviewSha256=args.encoding_review_sha256,productId=args.product_id,surfaceKind=args.surface_kind,
                verticalDatum=args.vertical_datum,registration=registration,verticalDatumEvidence=datum_evidence,
                width=ds.width,height=ds.height,bounds=bounds,transform=list(ds.transform)[:6],
                maxPackNodes=args.max_pack_nodes,entries=entries)
            # A completed manifest is required by the reviewed partition replay.
            raw=json_bytes(manifest)
            with tempfile.NamedTemporaryFile(dir=out,delete=False) as stream:
                pending=Path(stream.name)
                stream.write(raw);stream.flush();os.fsync(stream.fileno())
            try:os.link(pending,out/"partition.json")
            finally:pending.unlink(missing_ok=True)
            return dict(parentSourceSha256=sha,manifestSha256=hashlib.sha256(raw).hexdigest(),packs=len(entries),
                        valid=sum(e['valid'] for e in entries),missing=sum(e['missing'] for e in entries),
                        maxObservedErrorM=max(e['maxObservedErrorM'] for e in entries))
        except BaseException:
            shutil.rmtree(out)
            raise


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('source');p.add_argument('output');p.add_argument('--archive',required=True)
    p.add_argument('--source-sha256',required=True);p.add_argument('--max-pack-nodes',type=int,default=50_000_000)
    p.add_argument('--product-id',required=True);p.add_argument('--surface-kind',choices=['DTM','DSM','bathymetry'],required=True)
    p.add_argument('--vertical-datum',required=True);p.add_argument('--source-uri',required=True);p.add_argument('--attribution',required=True)
    p.add_argument('--tile-cells',type=int,default=256);p.add_argument('--max-error',type=float,default=.01)
    p.add_argument('--encoding-review');p.add_argument('--encoding-review-sha256')
    p.add_argument('--assume-metres',action='store_true');p.add_argument('--area-centres',action='store_true')
    print(json.dumps(partition_source(p.parse_args()),indent=2))
