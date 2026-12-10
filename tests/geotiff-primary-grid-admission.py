#!/usr/bin/env python3
"""File: tests/geotiff-primary-grid-admission.py — primary raster identity regression.
L1/L2 research source admission; owns independent GeoTIFF fixtures only.
Depends on rasterio, numpy, Python stdlib and scripts/narco/importRegionalElevation.py,
importMaskedRegionalElevation.py, importGlobalGeoid.py, partitionMaskedTerrainSource.py,
terrainSourceFileContract.py. Offline CLI test; no production consumers.
WGS84 degrees, positive-up metres, Float32. Creates primary IFDs and actual internal overviews.
Verifies all three importers reject ambiguous source selection; single primary data remains accepted.
Deterministic temporary files, explicit assertions, no network or permanent writes.
R57/R82 registers, world-reconstruction.md, CHANGELOG.md. Experimental offline test.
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
from partitionMaskedTerrainSource import partition_source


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


def ambient_dependency_controls(root):
    """Discovery must precede isolation for every shared archive consumer."""
    rejected = {'mask': 0, 'pam': 0}
    positives = 0
    for name, producer, geoid in [('rhe1', import_source, False), ('rhe2', import_masked_source, False),
                                  ('gtx', import_global_geoid, True), ('partition', partition_source, False)]:
        for kind in ('mask', 'pam', 'self-contained'):
            src = root / (name + '-' + kind + '.tif')
            write_grid(src, geoid=geoid)
            if kind == 'mask':
                # Real external mask: a formerly valid pixel becomes missing.
                with rasterio.Env(GDAL_TIFF_INTERNAL_MASK=False), rasterio.open(src, 'r+') as ds:
                    mask = np.full(ds.shape, 255, dtype='uint8')
                    mask[0, 0] = 0
                    ds.write_mask(mask)
            elif kind == 'pam':
                # Real external metadata, not authenticated by the TIFF digest.
                Path(str(src) + '.aux.xml').write_text('<PAMDataset><PAMRasterBand band="1"><UnitType>ft</UnitType></PAMRasterBand></PAMDataset>')
            with rasterio.Env(GDAL_PAM_ENABLED='YES', GDAL_DISABLE_READDIR_ON_OPEN='FALSE'), rasterio.open(src) as ds:
                assert (len(ds.files) > 1) == (kind != 'self-contained')
                if kind == 'mask':
                    assert bool(ds.read(1, masked=True).mask[0, 0])
                elif kind == 'pam':
                    assert ds.units[0] == 'ft'
            dest = root / (name + '-' + kind + '-out')
            args = arguments(src, dest, root / 'archive')
            args.source_sha256 = args.sha256
            args.max_pack_nodes = 512
            args.encoding_review = args.encoding_review_sha256 = None
            with rasterio.Env(GDAL_PAM_ENABLED='NO', GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'):
                with rasterio.open(src) as ds:
                    assert len(ds.files) == 1 and ds.units[0] == 'm'
                    assert not np.ma.getmaskarray(ds.read(1, masked=True))[0, 0]
                if kind == 'self-contained':
                    producer(args)
                    assert dest.exists()
                    positives += 1
                else:
                    try:
                        producer(args)
                    except ValueError as exc:
                        assert 'external raster dependencies' in str(exc), str(exc)
                        assert not dest.exists()
                        assert not (Path(args.archive) / args.sha256 / src.name).exists()
                        rejected[kind] += 1
                    else:
                        raise AssertionError(name + ' admitted hidden external ' + kind)
                # Admission must not change the caller's GDAL settings.
                with rasterio.open(src) as ds:
                    assert len(ds.files) == 1 and ds.units[0] == 'm'
    return {'external_mask_rejected': rejected['mask'], 'external_pam_rejected': rejected['pam'],
            'self_contained_admitted': positives}


with tempfile.TemporaryDirectory() as tmp:
    print('AMBIENT_DEPENDENCY_PASS', ambient_dependency_controls(Path(tmp)))


def regular_leaf_controls(root):
    """Reject mutable file aliases rather than report a symlink as an archived snapshot."""
    source = root / 'regular.tif'
    write_grid(source)
    sha = hashlib.sha256(source.read_bytes()).hexdigest()
    alias = root / 'alias.tif'
    alias.symlink_to(source)
    archive = root / 'archive'
    archived = archive / sha / source.name
    archived.parent.mkdir(parents=True)
    archived.symlink_to(source)
    for leaf, reason in ((alias, 'regular file'), (source, 'Existing content-addressed source differs')):
        dest = root / (leaf.stem + '.rhe2')
        try:
            import_masked_source(arguments(leaf, dest, archive))
        except ValueError as exc:
            assert reason in str(exc), str(exc)
            assert not dest.exists()
        else:
            raise AssertionError('Mutable source leaf admitted')
    assert archived.is_symlink() and hashlib.sha256(source.read_bytes()).hexdigest() == sha
    return 2


with tempfile.TemporaryDirectory() as tmp:
    print('REGULAR_SOURCE_LEAF_PASS', {'rejected': regular_leaf_controls(Path(tmp))})
