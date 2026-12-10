#!/usr/bin/env python3
"""File: scripts/narco/importRegionalElevation.py — native regular-grid source import.
L1/L2 construction-only; archives exact GeoTIFF bytes and writes one indexed RHE1
quantized research pack. No runtime HTTP, datum conversion, DTM inference, reprojection,
terrain carving or publishing. Depends on GDAL-backed rasterio, numpy, Python stdlib;
consumer src/world/regionalHeightfield.ts, tests/regional-heightfield.ts, R46 audit.
R53 case-insensitive datum-tag enumeration rejects contradictory declarations;
R79: optional exact reviewed integer encoding only for masked consumer; dense default unchanged.
R80 partitionMaskedTerrainSource.py may inspect a bounded larger parent; single-pack admission unchanged.
R50 shared grid admission, digest and archive also consumed by
scripts/narco/importMaskedRegionalElevation.py; R52 shared native-axis admission.
WGS84 sample-centre degrees, declared vertical datum metres. R49: explicit
cell-centre admission for pixel-is-area; embedded datum must agree with declaration. Windowed processing,
row-major overlap nodes, shared quantization lattice across every internal tile.
R57: reject ambiguous primary raster directories; internal overviews remain admissible.
R82: terrainSourceFileContract.py forces dependency discovery for every archive caller.
Reject external raster dependencies, nonmetre/undeclared units, invalid provenance,
nonfinite/masked/unsupported raster, precision over budget, unsafe overwrite.
R47: process immutable snapshot, explicit metre declaration for untagged sources;
tests/regional-heightfield-import.py, tests/regional-heightfield-source-contract.py,
tests/regional-heightfield-registration.py, tests/regional-heightfield-datum-tags.py,
tests/geotiff-primary-grid-admission.py.
Output is atomically installed only after validation; archive is content-addressed.
Status: experimental source import; normalized production terrain admission pending.
"""
import argparse
import hashlib
import json
import math
import os
import re
from pathlib import Path
import shutil
import struct
import sys
import tempfile
import numpy as np
import rasterio
from rasterio.windows import Window
from terrainSourceFileContract import check_primary_source


def digest(path):
    """Hash the original bytes without loading a whole country in RAM."""
    h = hashlib.sha256()
    with open(path, 'rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def exact_float64(values):
    """Prevent silent integer rounding before the encoding error calculation."""
    if values.dtype.kind in "iu" and values.size:
        # Python int conversion keeps unsigned and signed 64-bit extrema exact.
        if int(values.min()) < -(2**53-1) or int(values.max()) > 2**53-1:
            raise ValueError("Unsafe integer elevation before Float64 conversion")
    return values.astype(np.float64)


def checked_window(ds, window):
    """Reject missing data rather than turn it into terrain at sea level."""
    data = ds.read(1, window=window, masked=True)
    if np.any(np.ma.getmaskarray(data)) or not np.isfinite(data.data).all():
        raise ValueError(f'Invalid or missing source sample in {window}')
    return exact_float64(data.data)


def datum_evidence(ds, declared):
    """Require embedded datum agreement; do not transform or infer a geoid.

    An EPSG authority code is compared as a code, not a fuzzy name match.
    Untagged historical products still require the caller's documented declaration.
    Unknown or contradictory tags fail closed rather than relabel elevations.
    """
    # GDAL preserves metadata key spelling. Enumerate every matching key at
    # both levels: case-sensitive lookup silently discards a lowercase datum,
    # and selecting just one match can conceal contradictory duplicate tags.
    tags = [value for scope in (ds.tags(), ds.tags(1))
            for key, value in scope.items() if key.strip().casefold() == 'vertical_datum']
    for tag in tags:
        codes = re.findall(r'\bEPSG\s*:\s*(\d+)\b', tag, re.IGNORECASE)
        requested = re.fullmatch(r'EPSG\s*:\s*(\d+)', declared.strip(), re.IGNORECASE)
        if codes:
            if not requested or set(codes) != {requested[1]}:
                raise ValueError('Embedded vertical datum conflicts with declared datum')
        elif tag.strip().casefold() != declared.strip().casefold() or not tag.strip():
            raise ValueError('Embedded vertical datum conflicts with declared datum')
    return 'raster-tag' if tags else 'product-declaration'


def validate_axis_resolution(origin, end, count):
    """Match nativeTerrainAxis.ts: fail before encoding an unresolvable lattice."""
    spacing = abs(end - origin) / (count - 1)
    if not math.isfinite(spacing) or spacing <= 0:
        raise ValueError('Native terrain axis cannot resolve sample positions')
    tolerance = max(1e-8, 4 * sys.float_info.epsilon * max(abs(origin), abs(end), 1) / spacing
                    + 4 * sys.float_info.epsilon * (count - 1))
    if not math.isfinite(tolerance) or tolerance > .001:
        raise ValueError('Native terrain axis cannot resolve sample positions')


def inspect_grid(ds, assume_metres, area_centres, vertical_datum, *, reviewed_encoding=None, max_source_nodes=100_000_000):
    """Admit native north-up point or explicitly reviewed area-centre grids."""
    # R80: a bounded partition planner may inspect a larger parent raster, but
    # every individual encoder retains the default 100M-node limit.
    if type(max_source_nodes) is not int or not 4 <= max_source_nodes <= 64 * 100_000_000:
        raise ValueError("Invalid source inspection budget")
    t = ds.transform
    # Untagged files need a conscious product-documentation assertion; a tagged
    # nonmetre raster must be normalized in a separate source-derived stage.
    units = ds.units[0] if ds.count == 1 else None
    if units and units.strip().lower() not in ("m", "metre", "metres", "meter", "meters"):
        raise ValueError("Source vertical units are not metres: " + units)
    if not units and not assume_metres:
        raise ValueError("Untagged vertical units; explicit --assume-metres required")
    registration = ds.tags().get('AREA_OR_POINT')
    # GDAL's affine transform describes pixel corners for both conventions.
    # Point rasters already use the GDAL-adjusted transform; area cells may be
    # represented at their centres only after explicit product review. Neither
    # path shifts the affine grid or claims measured point elevations.
    if registration != 'Point' and not (registration == 'Area' and area_centres):
        raise ValueError('Unsupported source registration; Area requires --area-centres')
    # R79: only the masked importer supplies an hash-pinned, explicit integer
    # encoding review; the legacy dense importer retains its strict default.
    if reviewed_encoding is not None:
        from reviewedTerrainEncoding import check_encoding_tags
        check_encoding_tags(ds, reviewed_encoding)
    if (ds.driver != "GTiff" or ds.count != 1 or np.dtype(ds.dtypes[0]).kind not in 'iuf' or ds.crs is None or ds.crs.to_epsg() != 4326 or
        t.b != 0 or t.d != 0 or t.a <= 0 or t.e >= 0 or
        ds.width < 2 or ds.height < 2 or ds.width * ds.height > max_source_nodes or
        (reviewed_encoding is None and (ds.scales[0] != 1 or ds.offsets[0] != 0))):
        raise ValueError('Expected bounded north-up EPSG:4326 unit-scale metre raster')
    evidence = datum_evidence(ds, vertical_datum)
    west, north = ds.xy(0, 0)
    east, south = ds.xy(ds.height - 1, ds.width - 1)
    bounds = [south, north, west, east]
    if not all(map(math.isfinite, bounds)) or not (-90 <= south < north <= 90 and -180 <= west < east <= 180):
        raise ValueError('Invalid native sample-centre bounds')
    # Both source formats must emit only numerically distinguishable grids.
    validate_axis_resolution(west, east, ds.width)
    validate_axis_resolution(north, south, ds.height)
    return bounds, registration, evidence


def inspect(ds, assume_metres, area_centres, vertical_datum):
    """Preserve RHE1 dense-only contract; RHE2 reuses grid admission separately."""
    bounds, registration, evidence = inspect_grid(ds, assume_metres, area_centres, vertical_datum)
    low, high = math.inf, -math.inf
    # Bound explicit working arrays even when a source uses very large GDAL
    # blocks. The GDAL decoder's own cache is separate from this memory bound.
    for y in range(0, ds.height, 1024):
        for x in range(0, ds.width, 1024):
            a = checked_window(ds, Window(x, y, min(1024, ds.width-x), min(1024, ds.height-y)))
            low, high = min(low, float(a.min())), max(high, float(a.max()))
    return bounds, low, high, registration, evidence


def archive_source(src, archive, sha):
    """Store exact immutable bytes before decoding; reject dependent rasters.

    GDAL may discover PAM, masks, VRT references or external overviews. Merely
    hashing the primary file does not preserve those dependencies. This native
    importer intentionally accepts self-contained TIFFs only.
    """
    # Discover source dependencies before any isolation of the archived bytes.
    check_primary_source(src)
    archived = archive / sha / src.name
    archived.parent.mkdir(parents=True, exist_ok=True)
    if not archived.exists():
        at = None
        try:
            with tempfile.NamedTemporaryFile(dir=archived.parent, delete=False) as f:
                at = Path(f.name)
                with src.open('rb') as inp:
                    shutil.copyfileobj(inp, f, 1024*1024)
            if digest(at) != sha:
                raise ValueError('Archive copy hash mismatch')
            try:
                os.link(at, archived)
            except FileExistsError:
                # A concurrent identical snapshot is acceptable only after hash verification.
                pass
        finally:
            if at is not None:
                at.unlink(missing_ok=True)
    if archived.is_symlink() or not archived.is_file() or digest(archived) != sha:
        raise ValueError('Existing content-addressed source differs')
    return archived


def import_source(args):
    """Pack overlapping native grids with a common min/step, not independent edge rounding."""
    src, dest, archive = Path(args.source), Path(args.output), Path(args.archive)
    if dest.exists() or not isinstance(args.tile_cells, int) or not 16 <= args.tile_cells <= 1024 or not math.isfinite(args.max_error) or args.max_error <= 0:
        raise ValueError('Existing output or invalid tile/error policy')
    if args.surface_kind not in ('DSM', 'DTM', 'bathymetry') or not all(
        isinstance(s, str) and s.strip() for s in (args.vertical_datum, args.source_uri, args.attribution)
    ):
        raise ValueError('Invalid source provenance or surface kind')
    sha = digest(src)
    dest.parent.mkdir(parents=True, exist_ok=True)
    archived = archive_source(src, archive, sha)
    # Never allow ambient auxiliary files to reinterpret the archived bytes.
    # Decode the same snapshot that the metadata identifies.
    with rasterio.Env(GDAL_PAM_ENABLED="NO", GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR"), rasterio.open(archived) as ds:
        bounds, low, high, registration, evidence = inspect(ds, args.assume_metres, args.area_centres, args.vertical_datum)
        step = (high - low) / 65535
        if not math.isfinite(step) or step / 2 > args.max_error:
            raise ValueError('Source range exceeds quantization error budget; use Float32 or a reviewed shared lattice')
        cells = args.tile_cells
        rows = math.ceil((ds.height - 1) / cells)
        cols = math.ceil((ds.width - 1) / cells)
        metadata = dict(version=1, width=ds.width, height=ds.height, bounds=bounds,
                        tileCells=cells, minHeight=low, step=step, maxErrorM=args.max_error,
                        surfaceKind=args.surface_kind, verticalDatum=args.vertical_datum,
                        horizontalCrs='EPSG:4326', verticalUnit='m',
                        sourceRegistration=registration, verticalDatumEvidence=evidence,
                        verticalUnitEvidence='band-tag' if ds.units[0] else 'product-declaration', sourceSha256=sha,
                        sourceName=src.name, sourceUri=args.source_uri, attribution=args.attribution,
                        admission='research-only')
        header = json.dumps(metadata, sort_keys=True, separators=(',', ':'), allow_nan=False).encode('utf8')
        if len(header) > 65536:
            raise ValueError('Metadata exceeds limit')
        temp = None
        max_error = 0.
        try:
            # Write a single region file, not hundreds of filesystem objects.
            with tempfile.NamedTemporaryFile(dir=dest.parent, delete=False) as out:
                temp = Path(out.name)
                out.write(b'RHE1' + struct.pack('<I', len(header)) + header)
                for r in range(rows):
                    for c in range(cols):
                        y, x = r*cells, c*cells
                        a = checked_window(ds, Window(x, y, min(cells+1, ds.width-x), min(cells+1, ds.height-y)))
                        # Guard before casting: an out-of-range float must never wrap modulo 65536.
                        rounded = np.zeros(a.shape) if step == 0 else np.rint((a-low)/step)
                        if not np.isfinite(rounded).all() or np.any(rounded < 0) or np.any(rounded > 65535):
                            raise ValueError('Quantization code outside uint16 range')
                        q = rounded.astype('<u2')
                        error = float(np.max(np.abs(low + q.astype(np.float64)*step - a)))
                        if error > args.max_error:
                            raise ValueError('Quantization budget exceeded')
                        max_error = max(max_error, error)
                        out.write(q.tobytes(order='C'))
            expected = 8 + len(header) + 2*(ds.width+cols-1)*(ds.height+rows-1)
            if temp.stat().st_size != expected or digest(archived) != sha or digest(src) != sha:
                raise ValueError('Pack size or source bytes changed during import')
            os.link(temp, dest)  # no replacement even if another writer created the path
        finally:
            if temp is not None:
                temp.unlink(missing_ok=True)
    return dict(metadata=metadata, tiles=rows*cols, maxObservedErrorM=max_error,
                bytes=dest.stat().st_size, packSha256=digest(dest), archived=str(archived))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source'); parser.add_argument('output'); parser.add_argument('--archive', required=True)
    parser.add_argument('--surface-kind', choices=['DSM', 'DTM', 'bathymetry'], required=True)
    parser.add_argument('--vertical-datum', required=True); parser.add_argument('--source-uri', required=True)
    parser.add_argument('--attribution', required=True); parser.add_argument('--tile-cells', type=int, default=256)
    parser.add_argument('--max-error', type=float, default=.01)
    parser.add_argument('--assume-metres', action='store_true', help='Confirm metre units from product documentation only when the TIFF has no band unit')
    parser.add_argument('--area-centres', action='store_true', help='Explicitly interpret reviewed pixel-is-area values at native cell centres; no resampling')
    args = parser.parse_args()
    if not all(s.strip() for s in [args.vertical_datum, args.source_uri, args.attribution]):
        parser.error('Source provenance and vertical datum are required')
    print(json.dumps(import_source(args), indent=2))
