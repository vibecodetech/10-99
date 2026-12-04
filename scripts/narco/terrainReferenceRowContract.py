#!/usr/bin/env python3
"""File: scripts/narco/terrainReferenceRowContract.py — derived reference rows.
L2 offline admission; owns CSV-safe observation identity, coordinate, uncertainty
and named-subset contracts. Depends on math/re and terrainReferenceObservationContract
numeric bounds; consumers prepareTerrainReferenceObservations.py and
 auditTerrainReferenceReplay.py; paired TS contract terrainReferenceRowContract.mts.
WGS84 degrees, ellipsoid metres, finite nonnegative uncertainty or null; no datum
conversion, source independence, ground classification or physical authority.
Unique rows, reserved aggregate label `all`, bounded region labels; deterministic
validation, no writes/network. Invalid evidence fails before arithmetic. Tests:
tests/terrain-reference-observations.py and tests/terrain-reference-row-contract.ts;
R85 register, world-reconstruction.md. Experimental offline only.
"""
import math
import re
from terrainReferenceObservationContract import HEIGHT_LIMIT, MAX_ROWS

MAX_SAFE_INTEGER = 2**53-1
MAX_REGIONS = 512


def valid_region(value):
    """Protect CSV region delimiters and the reserved complete-dataset aggregate."""
    return isinstance(value, str) and value != 'all' and re.fullmatch(r'[A-Za-z0-9_-]+', value) is not None


def finite(value):
    """JSON booleans are not physical quantities despite Python int inheritance."""
    return type(value) in (int, float) and math.isfinite(value)


def validate_reference_rows(observations):
    """Admit the same derived observation contract as the native offline replay."""
    if (not isinstance(observations, dict) or type(observations.get('schema')) is not int or observations['schema'] != 1
            or observations.get('status') != 'conditional-reference'
            or observations.get('verticalDatum') != 'EPSG:4979' or observations.get('unit') != 'm'):
        raise ValueError('Invalid conditional reference descriptor')
    rows = observations.get('rows')
    if not isinstance(rows, list) or not 0 < len(rows) <= MAX_ROWS:
        raise ValueError('Invalid reference row extent')
    expected = {}
    regions = set()
    for row in rows:
        # No source-derived numeric value or identity may be silently coerced.
        if not isinstance(row, list) or len(row) != 9:
            raise ValueError('Invalid derived reference row width')
        identity, beam, begin, end, lat, lon, height, uncertainty, tags = row
        if (not isinstance(identity, str) or not re.fullmatch(r'[A-Za-z0-9_. -]+', identity)
                or not isinstance(beam, str) or not re.fullmatch(r'[A-Za-z0-9_-]+', beam)
                or type(begin) is not int or type(end) is not int
                or not 0 <= begin <= end <= MAX_SAFE_INTEGER):
            raise ValueError('Invalid derived reference identity')
        if (not all(finite(v) for v in (lat, lon, height)) or abs(lat) > 90
                or abs(lon) > 180 or abs(height) > HEIGHT_LIMIT
                or uncertainty is not None and (not finite(uncertainty) or not 0 <= uncertainty <= HEIGHT_LIMIT)):
            raise ValueError('Invalid derived reference coordinate, height or uncertainty')
        # Bound aggregation work and reject labels which would replace overall statistics.
        if (not isinstance(tags, list) or len(tags) > MAX_REGIONS
                or not all(valid_region(tag) for tag in tags) or len(set(tags)) != len(tags)):
            raise ValueError('Invalid or reserved derived reference region')
        regions.update(tags)
        if len(regions) > MAX_REGIONS:
            raise ValueError('Reference region budget exceeded')
        key = (identity, beam, begin, end)
        if key in expected:
            raise ValueError('Duplicate derived reference identity')
        expected[key] = row
    return expected
