#!/usr/bin/env python3
"""File: scripts/narco/auditTerrainSourceOverlap.py — independent source overlap controls.
L1/L2 offline research; owns hash-pinned local source manifest admission, bounded
native-centre coordinate comparison, missing-aware bilinear reference arithmetic,
and comparison evidence. Consumers R79 source replay, tests/terrain-source-overlap.py,
and auditTerrainReferenceReplay.py (independent bilinear oracle).
Depends on rasterio, numpy, Python stdlib, importRegionalElevation.digest, datum_evidence and exact_float64. WGS84 degrees and common declared source-datum metres. No warp,
source writes, production selection, survey claim, geoid conversion or terrain fill.
Native positions and positive-weight source masks are preserved; comparison is
not an independent accuracy test when products share inputs. Max 100k controls,
1M input cells per comparison window. Explicit failure on mismatched identities,
metadata, unsupported encoding, datum or extent. Deterministic except external
file changes, rechecked before output. R79 register, world-reconstruction.md.
"""
import argparse
import hashlib
import json
import math
import re
from pathlib import Path
import numpy as np
import rasterio
from rasterio.windows import Window
from importRegionalElevation import digest, datum_evidence, exact_float64

MAX_CONTROLS = 100_000
MAX_WINDOW = 1_000_000


def reviewed_record(manifest, path):
    """Select only an exact acquired source; quarantine entries never participate."""
    sha = digest(path)
    records = [r for r in manifest['datasets'] if r['sha256'] == sha]
    if len(records) != 1 or not records[0]['validation_status'].startswith('PASS'):
        raise ValueError('Source missing from reviewed acquisition manifest or quarantined')
    r = records[0]
    if r['size_bytes'] != path.stat().st_size:
        raise ValueError('Source extent mismatch')
    return r


def reviewed_grid(ds, record, path):
    """Check actual metadata against the captured acquisition record, without relabeling."""
    if ds.driver != 'GTiff' or ds.count != 1 or ds.subdatasets or {Path(f).resolve() for f in ds.files} != {path.resolve()}:
        raise ValueError('Expected one self-contained GeoTIFF grid')
    t = ds.transform
    scale = 1 if record['scale_tag'] is None else record['scale_tag']
    offset = 0 if record['offset_tag'] is None else record['offset_tag']
    expected_dtype = record['data_type'].lower()
    # The R48 acquisition schema expresses decoded units in reviewed text.
    # Also accept an explicit structured metre declaration for future manifests.
    unit_review = record.get('elevation_units')
    if not (record.get('decodedVerticalUnit') == 'm' or
            (scale == 1 and offset == 0 and unit_review == 'metres '+record['data_type']) or
            (scale == .1 and offset == 0 and unit_review == 'decimetres '+record['data_type']+', scale 0.1 to metres')):
        raise ValueError('Explicit reviewed decoded metre units required')
    band_unit = ds.units[0]
    if band_unit and band_unit.strip().lower() not in ('m','metre','metres','meter','meters'):
        raise ValueError('Conflicting raster vertical units')
    if (ds.crs is None or ds.crs.to_string() != record['horizontal_crs'] or record['horizontal_crs'] != 'EPSG:4326'
            or not all(map(math.isfinite, (t.a,t.b,t.c,t.d,t.e,t.f)))
            or t.b != 0 or t.d != 0 or t.a <= 0 or t.e >= 0 or ds.width < 2 or ds.height < 2
            or list((ds.width, ds.height)) != record['dimensions'] or ds.dtypes[0] != expected_dtype
            or ds.tags().get('AREA_OR_POINT') != record['pixel_registration']
            or ds.scales[0] != scale or ds.offsets[0] != offset or ds.nodata != record['nodata']
            or type(scale) not in (int,float) or type(offset) not in (int,float)
            or not math.isfinite(scale) or scale <= 0 or not math.isfinite(offset)
            or ((scale != 1 or offset != 0) and np.dtype(expected_dtype).kind not in 'iu')
            or not np.allclose([t.a,t.e], record['native_pixel_size_degrees'], rtol=0, atol=1e-15)
            or not np.allclose(list(ds.bounds), record['bounds_wsen'], rtol=0, atol=1e-10)):
        raise ValueError('Raster metadata differs from reviewed acquisition')
    west,north = ds.xy(0,0);east,south = ds.xy(ds.height-1,ds.width-1)
    if not (-90<=south<north<=90 and -180<=west<east<=180):
        raise ValueError('Invalid geographical sample-centre bounds')
    codes = re.findall(r'EPSG\s*:\s*(\d+)', record['vertical_datum'], re.I)
    if len(set(codes)) != 1 or codes[0] not in ('3855','5773','4979'):
        raise ValueError('Explicit supported source vertical datum required')
    datum = 'EPSG:'+codes[0]
    datum_evidence(ds, datum)
    return datum, scale, offset


def metres(ds, window, scale, offset):
    """Preserve raw validity before conversion; malformed valid samples fail."""
    a = ds.read(1, window=window, masked=True)
    valid = ~np.ma.getmaskarray(a)
    result = np.full(a.shape, np.nan, dtype=np.float64)
    with np.errstate(over='ignore', invalid='ignore'):
        result[valid] = exact_float64(a.data[valid])*scale+offset
    if not np.isfinite(result[valid]).all():
        raise ValueError('Nonfinite valid source elevation')
    return result


def bilinear_at(ds, lat, lon, scale, offset):
    """Evaluate the original lattice at matching coordinates, never extend coverage.

    Zero-weight missing corners are ignored; any contributing missing corner
    produces missing. The coordinate tolerance addresses only Float64 rounding.
    """
    t = ds.transform
    x, y = (lon-t.c)/t.a-.5, (lat-t.f)/t.e-.5
    xtol = max(1e-9, 8*np.finfo(float).eps*max(abs(t.c),1)/t.a)
    ytol = max(1e-9, 8*np.finfo(float).eps*max(abs(t.f),1)/abs(t.e))
    if max(xtol,ytol) > .001:
        raise ValueError('Unresolvable sample axis')
    x = np.where(np.abs(x-np.rint(x))<=xtol,np.rint(x),x)
    y = np.where(np.abs(y-np.rint(y))<=ytol,np.rint(y),y)
    covered = (x>=0)&(x<=ds.width-1)&(y>=0)&(y<=ds.height-1)
    result = np.full(x.shape,np.nan)
    if not covered.any():
        return result
    xx, yy = x[covered], y[covered]
    c0,r0 = np.floor(xx).astype(int),np.floor(yy).astype(int)
    c1,r1 = np.ceil(xx).astype(int),np.ceil(yy).astype(int)
    west,north = int(c0.min()),int(r0.min())
    width,height = int(c1.max())-west+1,int(r1.max())-north+1
    if width*height > MAX_WINDOW:
        raise ValueError('Comparison source window exceeds budget')
    raw = metres(ds,Window(west,north,width,height),scale,offset)
    fx,fy = xx-c0,yy-r0
    values = np.zeros(xx.shape);valid = np.ones(xx.shape,dtype=bool)
    for r,c,w in ((r0,c0,(1-fx)*(1-fy)),(r0,c1,fx*(1-fy)),(r1,c0,(1-fx)*fy),(r1,c1,fx*fy)):
        corner = raw[r-north,c-west];used = w>0
        valid &= ~used | np.isfinite(corner)
        values += np.where(used & np.isfinite(corner),corner,0)*w
    result[covered] = np.where(valid,values,np.nan)
    return result


def compare(manifest, reference, comparison, window):
    """Produce native-centre controls plus descriptive residuals, no source ranking."""
    records = [reviewed_record(manifest,p) for p in (reference,comparison)]
    if records[0]['sha256'] == records[1]['sha256']:
        raise ValueError('Comparison requires distinct source bytes')
    r,c,h,w = window
    if any(type(v) is not int for v in window) or min(r,c)<0 or min(h,w)<1 or h*w>MAX_CONTROLS:
        raise ValueError('Invalid comparison control window')
    with rasterio.Env(GDAL_PAM_ENABLED='NO'), rasterio.open(reference) as a, rasterio.open(comparison) as b:
        ad,asc,ao = reviewed_grid(a,records[0],reference)
        bd,bsc,bo = reviewed_grid(b,records[1],comparison)
        if ad != bd or r+h>a.height or c+w>a.width:
            raise ValueError('Source datum or reference window mismatch')
        rows,cols = np.indices((h,w));t = a.transform
        lat = (t.f+(rows+r+.5)*t.e).ravel();lon = (t.c+(cols+c+.5)*t.a).ravel()
        av = metres(a,Window(c,r,w,h),asc,ao).ravel()
        bv = bilinear_at(b,lat,lon,bsc,bo)
    if any(digest(p)!=record['sha256'] for p,record in zip((reference,comparison),records)):
        raise ValueError('Source bytes changed during comparison')
    both = np.isfinite(av)&np.isfinite(bv);delta=bv[both]-av[both]
    stats = dict(controls=len(av),paired=int(both.sum()),referenceMissing=int(np.isnan(av).sum()),comparisonMissing=int(np.isnan(bv).sum()),bothMissing=int((np.isnan(av)&np.isnan(bv)).sum()))
    if delta.size:
        stats.update(minM=float(delta.min()),maxM=float(delta.max()),meanM=float(delta.mean()),medianM=float(np.median(delta)),rmseM=float(np.sqrt(np.mean(delta*delta))),p95AbsM=float(np.percentile(np.abs(delta),95)))
    return dict(admission='research-comparison-only',verticalDatum=ad,referenceSha256=records[0]['sha256'],comparisonSha256=records[1]['sha256'],referenceProduct=records[0]['dataset_identifier'],comparisonProduct=records[1]['dataset_identifier'],window=window,stats=stats,
                controls=[[float(la),float(lo),float(x) if np.isfinite(x) else None,float(y) if np.isfinite(y) else None] for la,lo,x,y in zip(lat,lon,av,bv)])


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('reference',type=Path);parser.add_argument('comparison',type=Path)
    parser.add_argument('--manifest',required=True,type=Path);parser.add_argument('--manifest-sha256',required=True)
    parser.add_argument('--window',required=True,nargs=4,type=int,metavar=('ROW','COL','HEIGHT','WIDTH'))
    parser.add_argument('--output',required=True,type=Path)
    args=parser.parse_args()
    raw=args.manifest.read_bytes()
    if len(raw)>1024*1024 or hashlib.sha256(raw).hexdigest()!=args.manifest_sha256:
        raise ValueError('Acquisition manifest hash or extent mismatch')
    report=compare(json.loads(raw),args.reference,args.comparison,args.window)
    report['manifestSha256']=args.manifest_sha256
    # Exclusive publication; never replace a previous evidence record.
    with args.output.open('x') as stream:
        json.dump(report,stream,separators=(',',':'),allow_nan=False);stream.write('\n')
    print(json.dumps(report['stats'],allow_nan=False))
