#!/usr/bin/env python3
"""File: scripts/narco/terrainReferenceObservationContract.py — ATL08 CSV contract.
L1 research; parses explicit NASA OpenAltimetry ATL08 V7 CSV subset rows, owns
canonical granule/beam/segment identities, exact input strings and conditional
height admission. Depends on csv, datetime, math, re; consumed by
prepareTerrainReferenceObservations.py and tests/terrain-reference-observations.py.
WGS84 latitude/longitude degrees; positive-up ellipsoid metres; 100 m segment
midpoint estimate, not survey point. No datum conversion, ranking, geoid lookup,
land/water classification, network or physical authority. Reject invalid schema,
coordinates, heights, granule/track/date and duplicate canonical identities.
Uncertainty fill/negative/nonfinite stays unqualified, never a zero weight.
Deterministic; bounded rows and file bytes in caller. R83 research evidence,
world-reconstruction.md, R83 register. Experimental offline only.
"""
import csv
from datetime import datetime
import math
import re

FIELDS = ('segment_id_beg', 'segment_id_end', 'longitude', 'latitude', 'h_te_best_fit',
          'h_te_uncertainty', 'h_canopy', 'h_canopy_uncertainty', 'track_id', 'beam', 'file_name')
GRANULE = re.compile(r'^(ATL08_(\d{14})_(\d{4})\d{4}_007_\d{2}\.h5)(?:_[A-Za-z0-9]+)?$')
BEAMS = frozenset(f'gt{i}{side}' for i in range(1, 4) for side in ('l', 'r'))
# Broad numerical corruption bound, not an accuracy criterion. Fill is far larger.
HEIGHT_LIMIT = 100_000.0
MAX_ROWS = 1_000_000


def integer(value):
    """Keep identity integers exact; no float parsing or signed zero aliases."""
    if not re.fullmatch(r'0|[1-9][0-9]{0,14}', value):
        raise ValueError('Invalid segment/track integer')
    return int(value)


def parse_row(row, bounds, first_date, last_date):
    """Return canonical identity, original strings and explicitly qualified height."""
    if len(row) != len(FIELDS):
        raise ValueError('Unexpected ATL08 CSV row width')
    a, b, lon, lat, height, uncertainty, _, _, track, beam, name = row
    a, b, track = integer(a), integer(b), integer(track)
    m = GRANULE.fullmatch(name)
    if not m or beam not in BEAMS or not 1 <= track <= 1387 or track != int(m[3]) or not 0 <= a <= b:
        raise ValueError('Invalid ATL08 V7 identity')
    date = datetime.strptime(m[2], '%Y%m%d%H%M%S').date()
    if not first_date <= date <= last_date:
        raise ValueError('Observation outside reviewed acquisition interval')
    lon, lat, height = float(lon), float(lat), float(height)
    w, s, e, n = bounds
    if not (math.isfinite(lat) and math.isfinite(lon) and -90 <= s <= lat <= n <= 90
            and -180 <= w <= lon <= e <= 180 and math.isfinite(height) and abs(height) <= HEIGHT_LIMIT):
        raise ValueError('Invalid ATL08 coordinate or ellipsoid elevation')
    # Missing quality is not a malformed height. Do not promote a fill to an uncertainty estimate.
    u = float(uncertainty)
    u = u if math.isfinite(u) and 0 <= u <= HEIGHT_LIMIT else None
    return (m[1], beam, a, b), tuple(row), (lat, lon, height, u)


def read_rows(stream, bounds, first_date, last_date):
    """Reject duplicate/missing columns; retain exact numeric strings for overlap checks."""
    reader = csv.reader(stream, strict=True)
    try:
        header = tuple(v.strip() for v in next(reader))
    except StopIteration as error:
        raise ValueError('Empty ATL08 response') from error
    if header != FIELDS:
        raise ValueError('Unexpected ATL08 CSV schema')
    for row in reader:
        yield parse_row(row, bounds, first_date, last_date)
