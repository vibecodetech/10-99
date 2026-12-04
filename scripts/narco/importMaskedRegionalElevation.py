#!/usr/bin/env python3
"""File: scripts/narco/importMaskedRegionalElevation.py — RHE2 construction encoder.
L1/L2 experimental, owns atomic research pack installation, including explicit reviewed integer decoding, not runtime or datum
conversion. Depends on sibling importRegionalElevation.py, numpy, rasterio and
stdlib. Consumer src/world/maskedRegionalHeightfield.ts; regression
 tests/masked-regional-heightfield-import.py and tests/regional-heightfield-datum-tags.py.
R53 inherits case-insensitive datum admission from the shared inspector. Native WGS84 sample-centre degrees,
source-datum metres, row-major nonoverlapping tiles, little-endian Float32.
A single canonical missing bit pattern (0x7fc00000) encodes source validity;
all other nonfinite data rejected. Precision is verified against original samples.
Maximum 100M samples per region; bounded windows; no resampling or production write.
Source snapshot identity, explicit product version, no overwrite, fail closed.
R50/R51/R52 registers, world-reconstruction.md, CHANGELOG.md. Experimental.
R79: reviewedTerrainEncoding.py binds scaled integer decoding to source and review hashes;
 tests/reviewed-terrain-encoding.py. Unit-scale default and scaled-float rejection retained.
R57: shared archive admission rejects ambiguous primary raster directories;
regression tests/geotiff-primary-grid-admission.py.
"""
import argparse
import json
import math
import os
from pathlib import Path
import struct
import tempfile
import numpy as np
import rasterio
from rasterio.windows import Window
from importRegionalElevation import archive_source, digest, exact_float64, inspect_grid
from reviewedTerrainEncoding import load_encoding_review, encoding_metadata

MISSING = 0x7fc00000


def encode_tile(ds, window, max_error, reviewed_encoding=None):
    """Read validity from source mask; validate finite *valid* pixels before encoding."""
    a = ds.read(1, window=window, masked=True)
    valid = ~np.ma.getmaskarray(a)
    original = exact_float64(a.data[valid])
    # Decode only valid native integer samples; missing sentinels never become metres.
    if reviewed_encoding is not None:
        with np.errstate(over="ignore", invalid="ignore"):
            original = original * reviewed_encoding["scaleToMetres"] + reviewed_encoding["offsetM"]
    if not np.isfinite(original).all():
        raise ValueError('Nonfinite valid elevation')
    # Check precision rather than assuming every source is already Float32.
    with np.errstate(over='ignore', invalid='ignore'):
        values = original.astype('<f4')
    if not np.isfinite(values).all():
        raise ValueError('Float32 elevation overflow')
    error = float(np.max(np.abs(values.astype(np.float64)-original))) if original.size else 0.
    if error > max_error:
        raise ValueError('Float32 precision budget exceeded')
    bits = np.full(a.shape, MISSING, dtype='<u4')
    bits[valid] = values.view('<u4')
    return bits.tobytes(order='C'), int(original.size), error


def import_masked_source(args):
    """Archive first; tile in deterministic order; install only complete verified bytes."""
    src, dest, archive = Path(args.source), Path(args.output), Path(args.archive)
    if dest.exists() or not isinstance(args.tile_cells,int) or not 16 <= args.tile_cells <= 1024 or not math.isfinite(args.max_error) or args.max_error <= 0:
        raise ValueError('Existing output or invalid tile/error policy')
    if args.surface_kind not in ('DTM','DSM','bathymetry') or not all(
        isinstance(s,str) and s.strip() for s in (args.vertical_datum,args.source_uri,args.attribution,args.product_id)
    ):
        raise ValueError('Invalid source provenance or product identity')
    sha = digest(src)
    reviewed = load_encoding_review(getattr(args, "encoding_review", None),
                                    getattr(args, "encoding_review_sha256", None), sha, args)
    dest.parent.mkdir(parents=True, exist_ok=True)
    archived = archive_source(src, archive, sha)
    temp = None
    try:
        # Disable ambient sidecars exactly as in the historical dense importer.
        with rasterio.Env(GDAL_PAM_ENABLED='NO', GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'), rasterio.open(archived) as ds:
            bounds, registration, evidence = inspect_grid(ds,args.assume_metres,args.area_centres,args.vertical_datum,reviewed_encoding=reviewed)
            c = args.tile_cells
            m = dict(version=2,width=ds.width,height=ds.height,bounds=bounds,tileCells=c,
                     encoding='float32-masked-le',maxErrorM=args.max_error,surfaceKind=args.surface_kind,
                     horizontalCrs='EPSG:4326',verticalDatum=args.vertical_datum,verticalUnit='m',
                     verticalUnitEvidence='band-tag' if ds.units[0] else 'product-declaration',
                     sourceRegistration=registration,verticalDatumEvidence=evidence,sourceSha256=sha,
                     sourceName=src.name,sourceUri=args.source_uri,attribution=args.attribution,
                     productId=args.product_id,admission='research-only')
            if reviewed is not None:
                m["sourceEncoding"] = encoding_metadata(reviewed)
            header = json.dumps(m,sort_keys=True,separators=(',',':'),allow_nan=False).encode('utf8')
            if len(header)>65536:
                raise ValueError('Metadata exceeds limit')
            valid, max_error, tiles = 0, 0., 0
            with tempfile.NamedTemporaryFile(dir=dest.parent,delete=False) as out:
                temp=Path(out.name)
                out.write(b'RHE2'+struct.pack('<I',len(header))+header)
                # No repeated edge nodes: a crossing interpolation reads both owners.
                for y in range(0,ds.height,c):
                    for x in range(0,ds.width,c):
                        payload,n,error=encode_tile(ds,Window(x,y,min(c,ds.width-x),min(c,ds.height-y)),args.max_error,reviewed)
                        out.write(payload)
                        valid+=n; max_error=max(max_error,error); tiles+=1
            if temp.stat().st_size != 8+len(header)+4*ds.width*ds.height or digest(archived)!=sha or digest(src)!=sha:
                raise ValueError('Pack size or source bytes changed during import')
            os.link(temp,dest)
        return dict(metadata=m,valid=valid,missing=m['width']*m['height']-valid,tiles=tiles,
                    maxObservedErrorM=max_error,bytes=dest.stat().st_size,packSha256=digest(dest))
    finally:
        if temp is not None:
            temp.unlink(missing_ok=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source'); parser.add_argument('output'); parser.add_argument('--archive',required=True)
    parser.add_argument('--product-id',required=True,help='Reviewed product and version, not inferred from attribution')
    parser.add_argument('--surface-kind',choices=['DTM','DSM','bathymetry'],required=True)
    parser.add_argument('--vertical-datum',required=True); parser.add_argument('--source-uri',required=True)
    parser.add_argument('--attribution',required=True); parser.add_argument('--tile-cells',type=int,default=256)
    parser.add_argument('--max-error',type=float,default=.01)
    parser.add_argument('--encoding-review',help='Exact reviewed integer source decoding descriptor')
    parser.add_argument('--encoding-review-sha256',help='Independent SHA256 of the review descriptor')
    parser.add_argument('--assume-metres',action='store_true'); parser.add_argument('--area-centres',action='store_true')
    print(json.dumps(import_masked_source(parser.parse_args()),indent=2))
