#!/usr/bin/env python3
"""File: tests/geotiff-primary-grid-admission.py — primary raster identity regression.
L1/L2 research source admission; owns independent GeoTIFF fixtures only.
Depends on rasterio, numpy, Python stdlib and scripts/narco/importRegionalElevation.py,
importMaskedRegionalElevation.py, importGlobalGeoid.py. Offline CLI test; no production consumers.
WGS84 degrees, positive-up metres, Float32. Creates primary IFDs and actual internal overviews.
Verifies all three importers reject ambiguous source selection; single primary data remains accepted.
Deterministic temporary files, explicit assertions, no network or permanent writes.
R57 register, world-reconstruction.md, CHANGELOG.md. Experimental offline test.
"""
import argparse
import hashlib
from pathlib import Path
import sys
import tempfile
import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.transform import from_origin

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts/narco'))
from importRegionalElevation import import_source
from importMaskedRegionalElevation import import_masked_source
from importGlobalGeoid import import_global_geoid


def write_grid(path, *, geoid=False, append=False):
    """Build an actual primary TIFF directory, not a reduced-resolution overview."""
    width, height = (4, 3) if geoid else (32, 32)
    transform = from_origin(-225, 135, 90, 90) if geoid else from_origin(-89, 18, 1/3600, 1/3600)
    with rasterio.open(path, 'w', driver='GTiff', width=width, height=height, count=1,
                       dtype='float32', crs='EPSG:4326', transform=transform,
                       **({'APPEND_SUBDATASET': 'YES'} if append else {})) as ds:
        ds.write(np.full((height, width), 20 if append else 10, dtype='float32'), 1)
        ds.set_band_unit(1, 'm')
        ds.update_tags(AREA_OR_POINT='Point', VERTICAL_DATUM='EPSG:3855')
        if geoid:
            ds.update_tags(TYPE='VERTICAL_OFFSET_GEOGRAPHIC_TO_VERTICAL', source_crs_epsg_code='4979', target_crs_epsg_code='3855')
            ds.set_band_description(1, 'geoid_undulation')


def arguments(src, dest, archive):
    """Provide matching reviewed source metadata for each real producer."""
    return argparse.Namespace(source=str(src), output=str(dest), archive=str(archive),
        sha256=hashlib.sha256(src.read_bytes()).hexdigest(), datum='EPSG:3855',
        vertical_datum='EPSG:3855', surface_kind='DTM', source_uri='fixture:primary-grid',
        attribution='Synthetic test', product_id='fixture:v1', tile_cells=16,
        max_error=.01, assume_metres=False, area_centres=False)


with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    for name, producer, geoid in [('rhe1', import_source, False), ('rhe2', import_masked_source, False),
                                  ('gtx', import_global_geoid, True)]:
        source = root / (name + '.tif')
        write_grid(source, geoid=geoid)
        # An ordinary internally stored overview is not an ambiguous primary grid.
        if not geoid:
            with rasterio.open(source, 'r+') as ds:
                ds.build_overviews([2, 4], Resampling.nearest)
            with rasterio.open(source) as ds:
                assert ds.overviews(1) == [2, 4] and not ds.subdatasets
        good = root / (name + '.good')
        producer(arguments(source, good, root / 'archive'))
        assert good.is_file()
        multi = root / (name + '-multi.tif')
        write_grid(multi, geoid=geoid)
        write_grid(multi, geoid=geoid, append=True)
        with rasterio.open(multi) as ds:
            assert len(ds.subdatasets) == 2 and len(ds.files) == 1
        bad = root / (name + '.bad')
        try:
            producer(arguments(multi, bad, root / 'archive'))
        except ValueError as exc:
            assert 'primary raster directories' in str(exc), str(exc)
            assert not bad.exists()
        else:
            raise AssertionError(name + ' admitted an ambiguous primary grid')
    print('PRIMARY_GRID_ADMISSION_PASS', {'producers': 3, 'ambiguous_rejected': 3, 'single_admitted': 3, 'internal_overview_admitted': 2})
