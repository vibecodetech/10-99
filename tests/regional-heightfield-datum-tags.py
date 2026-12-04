#!/usr/bin/env python3
"""File: tests/regional-heightfield-datum-tags.py — shared datum admission controls.
Purpose: reproduce case-sensitive GDAL metadata loss and test both real encoders.
Responsibilities: independent synthetic GeoTIFFs, positive/negative datum controls;
non-responsibilities: datum transformations, survey accuracy, runtime integration.
Layer: construction test; owns ephemeral fixture files and output checks.
Depends on scripts/narco/importRegionalElevation.py, importMaskedRegionalElevation.py,
rasterio, NumPy, Python stdlib. Consumed by R53 offline regression; CLI entry only.
Contract: declared EPSG:3855 metres; WGS84 native grid; every matching dataset/band
metadata key is checked irrespective of case. Contradictions never install packs.
Deterministic test data; temporary directory removed after run. Exceptions fail test.
Limitations: only the supported VERTICAL_DATUM key, not arbitrary CRS namespaces.
Knowledge: world-reconstruction.md; CHANGELOG.md; R53 Master Repair Register.
Status: research importer regression, not a production terrain acceptance test.
"""
import json
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import numpy as np
import rasterio
from rasterio.transform import from_origin

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts/narco'))
from importRegionalElevation import import_source
from importMaskedRegionalElevation import import_masked_source


def write_fixture(path, dataset_tags, band_tags):
    """Write a real TIFF and independently verify that GDAL preserved tag keys."""
    with rasterio.open(path, 'w', driver='GTiff', width=3, height=3, count=1,
                       dtype='float32', crs='EPSG:4326',
                       transform=from_origin(151, -33, 1/3600, 1/3600)) as ds:
        ds.write(np.arange(9, dtype='float32').reshape(3, 3), 1)
        ds.update_tags(AREA_OR_POINT='Point', **dataset_tags)
        ds.update_tags(1, **band_tags)
        ds.set_band_unit(1, 'm')
    # Check actual decoded tags rather than assume the fixture writer kept them.
    with rasterio.open(path) as ds:
        assert all(ds.tags().get(k) == v for k, v in dataset_tags.items())
        assert all(ds.tags(1).get(k) == v for k, v in band_tags.items())


def exercise(root, name, dataset_tags, band_tags, accepted, evidence):
    """Both encoders use the same source gate; no output on a negative case."""
    source = root / (name + '.tif')
    write_fixture(source, dataset_tags, band_tags)
    results = []
    for suffix, encoder in [('rhe1', import_source), ('rhe2', import_masked_source)]:
        output = root / (name + '.' + suffix)
        args = SimpleNamespace(source=str(source), output=str(output), archive=str(root/'archive'),
                               tile_cells=16, max_error=.01, surface_kind='DTM',
                               vertical_datum='EPSG:3855', source_uri='fixture', attribution='fixture',
                               product_id='fixture-v1', assume_metres=False, area_centres=False)
        try:
            result = encoder(args)
        except ValueError as exc:
            assert not accepted and 'Embedded vertical datum conflicts' in str(exc), (name, suffix, str(exc))
            assert not output.exists(), (name, suffix, 'negative output installed')
        else:
            assert accepted, (name, suffix, 'contradictory datum accepted')
            assert output.exists() and result['metadata']['verticalDatumEvidence'] == evidence
            assert result['metadata']['verticalDatum'] == 'EPSG:3855'
        results.append({'case': name, 'format': suffix, 'accepted': accepted})
    return results


if __name__ == '__main__':
    # Matching tags retain explicit raster evidence; untagged products preserve
    # the separate reviewed-product declaration contract from prior revisions.
    cases = [
        ('untagged', {}, {}, True, 'product-declaration'),
        ('lower_match', {'vertical_datum':'EPSG:3855'}, {}, True, 'raster-tag'),
        ('mixed_band_match', {}, {'Vertical_Datum':'EPSG:3855'}, True, 'raster-tag'),
        ('both_match', {'VERTICAL_DATUM':'EGM2008/EPSG:3855'}, {'vertical_datum':'EPSG:3855'}, True, 'raster-tag'),
        ('lower_conflict', {'vertical_datum':'EPSG:5773'}, {}, False, None),
        ('mixed_band_conflict', {}, {'Vertical_Datum':'EPSG:5773'}, False, None),
        ('cross_level_conflict', {'VERTICAL_DATUM':'EPSG:3855'}, {'vertical_datum':'EPSG:5773'}, False, None),
        ('reverse_level_conflict', {'vertical_datum':'EPSG:5773'}, {'VERTICAL_DATUM':'EPSG:3855'}, False, None),
        ('mixed_unknown', {}, {'Vertical_Datum':'unknown'}, False, None),
    ]
    with tempfile.TemporaryDirectory() as temp:
        results = [r for case in cases for r in exercise(Path(temp), *case)]
    print('DATUM_TAGS_PASS', json.dumps(results))
