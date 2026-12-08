#!/usr/bin/env python3
"""File: scripts/narco/sourceEvidenceJson.py — strict geographical evidence JSON.
L1/L2 read-only audit boundary; owns decoded bytes/digest, not acquisition,
geometry, source truth or datum conversion. Depends on stdlib json/hashlib/math.
Consumers auditCorridorSourceReadiness.py, auditRetainedCorridorEvidence.py,
 auditSourceRegistry.py;
controls tests/native/test_corridor_source_readiness.py and
 test_retained_corridor_evidence.py. Deterministic; duplicate object keys,
nonfinite numbers, malformed WGS84 tuples or degenerate line shapes fail.
WGS84 latitude/longitude degrees; optional finite third component has no
assumed datum. No writes. See corridor-source-readiness.md, R130 register.
Status: implemented audit helper, not survey certification or runtime parser.
"""
import hashlib
import json
import math
from pathlib import Path


def unique_object(pairs):
    """Do not let JSON's usual last-key-wins behavior erase source evidence."""
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f'duplicate JSON key: {key}')
        result[key] = value
    return result


def reject_constant(value):
    """Reject nonstandard JSON NaN and Infinity, even outside geometry."""
    raise ValueError(f'nonfinite JSON constant: {value}')


def parse_finite_float(value):
    """A syntactically valid huge exponent must not decode to infinity."""
    result = float(value)
    if not math.isfinite(result):
        raise ValueError(f'nonfinite JSON number: {value}')
    return result


def read_evidence_json(path):
    """Bind the digest to the exact bytes parsed; expose malformed input clearly."""
    path = Path(path)
    raw = path.read_bytes()
    try:
        data = json.loads(raw, object_pairs_hook=unique_object,
                          parse_constant=reject_constant, parse_float=parse_finite_float)
    except ValueError as error:
        raise ValueError(f'{path}: {error}') from error
    return data, hashlib.sha256(raw).hexdigest()


def finite_number(value):
    """JSON booleans are not geographic or dimensional measurements."""
    if type(value) not in (int, float):
        return False
    try:
        return math.isfinite(value)
    except OverflowError:
        return False


def validate_road_line(record, context):
    """Validate finite WGS84 tuple shape without changing source coordinates."""
    if not isinstance(record, dict) or not isinstance(record.get('id'), str) or not record['id']:
        raise ValueError(f'invalid road identity: {context}')
    coords = record.get('coords')
    if not isinstance(coords, list) or len(coords) < 2:
        raise ValueError(f'incomplete road coordinate layout: {context} {record["id"]}')
    for point in coords:
        if (not isinstance(point, list) or len(point) not in (2, 3)
                or not all(finite_number(value) for value in point)
                or abs(point[0]) > 90 or abs(point[1]) > 180):
            raise ValueError(f'invalid road coordinate: {context} {record["id"]}')
    if not any(point[:2] != coords[0][:2] for point in coords[1:]):
        raise ValueError(f'degenerate road horizontal line: {context} {record["id"]}')
