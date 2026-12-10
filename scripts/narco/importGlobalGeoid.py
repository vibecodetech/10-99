#!/usr/bin/env python3
"""File: scripts/narco/importGlobalGeoid.py — native global geoid GeoTIFF -> GTX or GUG1.
L1/L2 construction-only; owns immutable source archive and atomic native geoid snapshot.
Depends on rasterio/GDAL, numpy, Python stdlib, importRegionalElevation.py archive_source,
digest and datum_evidence. Consumer src/world/geoidUndulationGrid.ts; tests/global-geoid-import.py.
Public CLI and import_global_geoid; WGS84 point centres degrees, positive-up signed
undulation metres N=h-H. Reviewed exact original hash/datum/units/PROJ direction required.
Preserve native Float32 values, no resampling; south-to-north rows, big-endian.
R58: GUG1 magic plus GTX-shaped header declares complete finite data without a
reserved numeric sentinel. Legacy GTX retains its sentinel rejection.
Full globe only, unique periodic longitude nodes, exact polar agreement, <=40M nodes.
Fail closed on missing/invalid values, sidecars, contradictory CRS/datum tags, nonunit
scale/offset, ambiguous grid phase, malformed source or destination collision.
No terrain-height mutation, network, ECEF/physics, production admission or overwrite.
R56 register, world-reconstruction.md, geodesy-physics.md, CHANGELOG.md. Experimental.
R57: shared archive admission rejects ambiguous primary raster directories;
regression tests/geotiff-primary-grid-admission.py.
"""
import argparse
import json
import math
import os
from pathlib import Path
import re
import struct
import tempfile
import numpy as np
import rasterio
from rasterio.windows import Window
from rasterio.crs import CRS
from importRegionalElevation import archive_source, digest, datum_evidence

MAX_NODES = 40_000_000
NODATA = np.float32(-88.8888)
GUG1_MAGIC = b"GUG1"


def inspect_geoid_grid(ds, datum):
    """Require an explicit native geoid grid, not an ordinary elevation raster."""
    t = ds.transform
    if (ds.driver != 'GTiff' or ds.count != 1 or ds.crs is None or ds.crs.to_epsg() not in (4326, 4979)
            or ds.tags().get('AREA_OR_POINT') != 'Point' or ds.dtypes[0] != 'float32'
            or ds.scales[0] != 1 or ds.offsets[0] != 0 or t.b != 0 or t.d != 0
            or t.a <= 0 or t.e >= 0 or ds.width < 2 or ds.height < 2
            or ds.width * ds.height > MAX_NODES):
        raise ValueError('Expected native WGS84 point-registered Float32 geoid')
    if (ds.units[0] or '').strip().lower() not in ('m', 'metre', 'metres', 'meter', 'meters'):
        raise ValueError('Geoid requires explicit metre units')
    # Official PROJ vertical-offset TIFF convention. A source label is not enough:
    # check all available dataset/band CRS declarations against the reviewed model.
    tags = [(k.strip().casefold(), v.strip()) for scope in (ds.tags(), ds.tags(1))
            for k, v in scope.items()]
    kinds = [v for k, v in tags if k == 'type']
    if not kinds or any(v != 'VERTICAL_OFFSET_GEOGRAPHIC_TO_VERTICAL' for v in kinds):
        raise ValueError('Unsupported or missing geoid grid type')
    # A geoid is N=h-H, not an arbitrary vertical-offset/hydroid grid. GDAL
    # exposes PROJ's band DESCRIPTION role through descriptions, not tags.
    if ds.descriptions[0] != 'geoid_undulation':
        raise ValueError('Expected signed geoid_undulation band')
    # PROJ GTG uses EPSG:4979 in GeoTIFF 1.1 geokeys; the source EPSG
    # tag can be absent if geokeys already establish that source. For 2D
    # EPSG:4326 geokeys we require an explicit 3D source declaration.
    for prefix, expected in (('source', 4979), ('target', int(datum.split(':')[1]))):
        codes = [v for k, v in tags if k == prefix + '_crs_epsg_code']
        wkts = [v for k, v in tags if k == prefix + '_crs_wkt']
        if (any(v != str(expected) for v in codes)
                or any(CRS.from_wkt(v).to_epsg() != expected for v in wkts)
                or not (codes or wkts or (prefix == 'source' and ds.crs.to_epsg() == 4979))):
            raise ValueError('Geoid CRS declaration conflicts with reviewed model: ' + prefix)
    # An explicit interpolation override cannot secretly change the reference.
    for k, v in tags:
        if k == 'interpolation_crs_wkt' and CRS.from_wkt(v).to_epsg() not in (4326, 4979):
            raise ValueError('Geoid interpolation CRS conflicts with WGS84')
    datum_evidence(ds, datum)
    west, north = ds.xy(0, 0)
    _, south = ds.xy(ds.height - 1, 0)
    if not all(map(math.isfinite, (west, north, south, t.a, t.e))):
        raise ValueError('Nonfinite native geoid extent')
    # Canonical GTX header represents the same native centres within rounding,
    # not a resampled or shifted globe. Duplicate seam columns are unsupported.
    origin = min((-180., 0.), key=lambda x: abs(west-x))
    if (abs(west-origin) > 1e-10 or abs(north-90) > 1e-10 or abs(south+90) > 1e-10
            or abs(t.a*ds.width-360) > 1e-10 or abs(-t.e*(ds.height-1)-180) > 1e-10):
        raise ValueError('Unsupported global geoid lattice')
    return origin, -t.e, t.a


def import_global_geoid(args):
    """Install one byte-preserving native geoid payload from a reviewed source."""
    source, dest = Path(args.source), Path(args.output)
    encoding = getattr(args, "format", "gtx")
    if encoding not in ("gtx", "gug1"):
        raise ValueError("Unsupported geoid encoding")
    if (dest.exists() or args.datum not in ('EPSG:5773', 'EPSG:3855')
            or not re.fullmatch(r'[0-9a-f]{64}', args.sha256)
            or not args.source_uri.strip() or not args.attribution.strip()):
        raise ValueError('Invalid reviewed source identity or existing output')
    sha = digest(source)
    if sha != args.sha256:
        raise ValueError('Original geoid checksum mismatch')
    archived = archive_source(source, Path(args.archive), sha)
    dest.parent.mkdir(parents=True, exist_ok=True)
    temp = None
    try:
        # Never decode mutable original bytes or attach ambient sidecars.
        with rasterio.Env(GDAL_PAM_ENABLED='NO', GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'), rasterio.open(archived) as ds:
            west, dy, dx = inspect_geoid_grid(ds, args.datum)
            with tempfile.NamedTemporaryFile(dir=dest.parent, delete=False) as out:
                temp = Path(out.name)
                # GUG1 carries a distinct magic; a legacy GTX reader must not
                # interpret valid sentinel-valued samples as missing.
                if encoding == 'gug1':
                    out.write(GUG1_MAGIC)
                out.write(struct.pack('>4d2i', -90., west, dy, dx, ds.height, ds.width))
                # Rasterio reads north-first; GTX reads south-first. Process
                # bounded row windows, reversing row order without resampling.
                for end in range(ds.height, 0, -64):
                    start = max(0, end-64)
                    a = ds.read(1, window=Window(0, start, ds.width, end-start), masked=True)
                    if (np.any(np.ma.getmaskarray(a)) or not np.isfinite(a.data).all()
                            or np.any(np.abs(a.data) > 1000)):
                        raise ValueError('Missing or invalid native geoid undulation')
                    # Legacy GTX reserves a value that occurs in real EGM2008.
                    # A mask-validated complete GUG1 grid has no reserved value.
                    if encoding == 'gtx' and np.any(a.data == NODATA):
                        raise ValueError('GTX sentinel collision; use explicit GUG1 encoding')
                    for row in (0, ds.height-1):
                        if start <= row < end and not np.all(a.data[row-start] == a.data[row-start, 0]):
                            raise ValueError('Longitude-dependent polar undulation')
                    out.write(a.data[::-1].astype('>f4').tobytes(order='C'))
            if (temp.stat().st_size != 40+(4 if encoding == "gug1" else 0)+4*ds.width*ds.height
                    or digest(archived) != sha or digest(source) != sha):
                raise ValueError('Geoid output extent or source identity changed')
            grid_sha = digest(temp)
            # Link only after successful complete validation; never overwrite.
            os.link(temp, dest)
            return dict(review=dict(verticalDatum=args.datum, horizontalCrs='EPSG:4326', unit='m',
                                     direction='ellipsoid-minus-geoid', gridSha256=grid_sha, sourceSha256=sha,
                                     sourceUri=args.source_uri, attribution=args.attribution),
                        encoding=encoding, width=ds.width, height=ds.height, longitudeSpacingDeg=dx, latitudeSpacingDeg=dy,
                        sourceName=source.name, archivedSource=str(archived), bytes=dest.stat().st_size)
    finally:
        if temp is not None:
            temp.unlink(missing_ok=True)


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('source'); p.add_argument('output'); p.add_argument('--archive', required=True)
    p.add_argument('--sha256', required=True, help='Independently reviewed original source SHA-256')
    p.add_argument('--format', choices=['gtx', 'gug1'], default='gtx')
    p.add_argument('--datum', required=True, choices=['EPSG:5773', 'EPSG:3855'])
    p.add_argument('--source-uri', required=True); p.add_argument('--attribution', required=True)
    print(json.dumps(import_global_geoid(p.parse_args()), indent=2))
