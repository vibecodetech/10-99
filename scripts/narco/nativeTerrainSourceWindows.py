#!/usr/bin/env python3
"""File: scripts/narco/nativeTerrainSourceWindows.py — native source subdivision.
L1 construction, owns bounded deterministic rectangular partitions and lossless
GeoTIFF child windows; no RHE2 encoding, datum conversion, reprojection,
resampling, source ranking or runtime authority. Depends on rasterio, numpy,
stdlib. Consumer partitionMaskedTerrainSource.py; tests/native-terrain-partition.py.
Units: original row/column, affine WGS84 degrees, original raw samples.
Each native node appears exactly once. Windows have >=2 cells per axis,
<=100M nodes, <=64 windows, no invented overlap. Source registration, nodata,
scale, offset, CRS, units and datum tags preserved. Bounded 256x256 working
windows; internal masks; independent raw/mask readback required.
Reject ambiguous source, insufficient budget, changed values or metadata.
R80 register, world-reconstruction.md; experimental construction-only.
"""
from pathlib import Path
import numpy as np
import rasterio
from rasterio.windows import Window

MAX_PACK_NODES = 100_000_000
MAX_PACKS = 64


def plan_windows(width, height, limit):
    """Split along the longer feasible axis; exact disjoint coverage by construction."""
    if any(type(v) is not int for v in (width,height,limit)) or min(width,height)<2 or not 4<=limit<=MAX_PACK_NODES or width*height>MAX_PACKS*limit:
        raise ValueError('Invalid or excessive partition extent')
    pending=[(0,0,height,width)]
    complete=[]
    # Bisection avoids a single-cell remainder at the outermost edge.
    while pending:
        r,c,h,w=pending.pop()
        if h*w<=limit:
            complete.append((r,c,h,w))
        elif h>=4 and (h>=w or w<4):
            k=h//2
            pending.extend(((r,c,k,w),(r+k,c,h-k,w)))
        elif w>=4:
            k=w//2
            pending.extend(((r,c,h,k),(r,c+k,h,w-k)))
        else:
            raise ValueError('Cannot partition without degenerate native axes')
        if len(pending)+len(complete)>MAX_PACKS:
            raise ValueError('Partition exceeds 64 pack budget')
    return sorted(complete)


def blocks(height,width):
    """Bounded I/O windows in the child's native index space."""
    for r in range(0,height,256):
        for c in range(0,width,256):
            yield Window(c,r,min(256,width-c),min(256,height-r))


def copy_window(ds,path,rectangle):
    """Write original sample bytes and masks, then independently verify readback."""
    r,c,h,w=rectangle
    parent=Window(c,r,w,h)
    transform=ds.window_transform(parent)
    # Explicit profile excludes external references and original overviews.
    profile=dict(driver='GTiff',width=w,height=h,count=1,dtype=ds.dtypes[0],
                 crs=ds.crs,transform=transform,nodata=ds.nodata,tiled=True,
                 blockxsize=256,blockysize=256,compress='deflate',BIGTIFF='IF_SAFER')
    with rasterio.Env(GDAL_TIFF_INTERNAL_MASK=True), rasterio.open(path,'w',**profile) as out:
        out.update_tags(**ds.tags())
        out.update_tags(1,**ds.tags(1))
        out.scales=ds.scales;out.offsets=ds.offsets
        if ds.units[0]:out.set_band_unit(1,ds.units[0])
        for win in blocks(h,w):
            src=Window(c+win.col_off,r+win.row_off,win.width,win.height)
            out.write(ds.read(1,window=src),1,window=win)
            out.write_mask(ds.read_masks(1,window=src),window=win)
    # Readback validates physical coordinates and raw representation, not just statistics.
    valid=0
    with rasterio.open(path) as out:
        if ({Path(f).resolve() for f in out.files}!={path.resolve()} or out.subdatasets or
            out.transform!=transform or out.crs!=ds.crs or out.dtypes!=ds.dtypes or
            out.scales!=ds.scales or out.offsets!=ds.offsets or out.units!=ds.units or
            out.tags()!=ds.tags() or out.tags(1)!=ds.tags(1) or
            not ((out.nodata==ds.nodata) or (out.nodata is not None and ds.nodata is not None and np.isnan(out.nodata) and np.isnan(ds.nodata)))):
            raise ValueError('Derived window metadata changed')
        for win in blocks(h,w):
            src=Window(c+win.col_off,r+win.row_off,win.width,win.height)
            original=ds.read(1,window=src);derived=out.read(1,window=win)
            mask=ds.read_masks(1,window=src)!=0;actual=out.read_masks(1,window=win)!=0
            if original.tobytes()!=derived.tobytes() or not np.array_equal(mask,actual):
                raise ValueError('Derived window raw samples or validity changed')
            valid+=int(mask.sum())
    return valid
