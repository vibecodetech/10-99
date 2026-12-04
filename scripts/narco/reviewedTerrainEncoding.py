#!/usr/bin/env python3
"""File: scripts/narco/reviewedTerrainEncoding.py — explicit source integer decoding.
L1/L2 construction-only. Owns review descriptor admission and integer-to-metre
arithmetic, not source discovery, product approval, interpolation, vertical datum
conversion, physical authority or publishing. Depends on Python stdlib;
consumers importMaskedRegionalElevation.py and tests/reviewed-terrain-encoding.py.
Exact source SHA256 and independently supplied review SHA256, source product,
surface, datum, integer dtype, scale and offset; source-datum metres. A review
is a local engineering assertion, not publisher authentication or survey evidence.
Default unit-scale import remains unchanged. Scaled floats are not admitted here.
Finite positive scale, finite offset, bounded review bytes and strict keys; reject
ambiguous metadata or identity. No I/O except descriptor read; deterministic.
R79 register, world-reconstruction.md, CHANGELOG.md; experimental research only.
"""
import hashlib
import json
import math
import re
from pathlib import Path


_FIELDS = {'schema', 'sourceSha256', 'productId', 'surfaceKind', 'verticalDatum',
           'rawDataType', 'scaleToMetres', 'offsetM', 'reference'}
_INTEGER_TYPES = {'int8', 'uint8', 'int16', 'uint16', 'int32', 'uint32', 'int64', 'uint64'}


def load_encoding_review(path, expected_sha, source_sha, args):
    """Capture a bounded descriptor and bind it to the exact source and import contract."""
    if path is None and expected_sha is None:
        return None
    if not path or not isinstance(expected_sha, str) or not re.fullmatch(r'[a-f0-9]{64}', expected_sha):
        raise ValueError('Both encoding review and exact review SHA256 required')
    with Path(path).open('rb') as stream:
        raw = stream.read(16385)
    if len(raw) > 16384 or hashlib.sha256(raw).hexdigest() != expected_sha:
        raise ValueError('Encoding review hash or extent mismatch')
    # Duplicate JSON keys must not allow contradictory provenance to disappear.
    def unique_pairs(pairs):
        out = {}
        for key, value in pairs:
            if key in out:
                raise ValueError('Duplicate encoding review field')
            out[key] = value
        return out
    review = json.loads(raw, object_pairs_hook=unique_pairs)
    if (not isinstance(review, dict) or set(review) != _FIELDS or type(review['schema']) is not int or review['schema'] != 1
            or review['sourceSha256'] != source_sha or review['productId'] != args.product_id
            or review['surfaceKind'] != args.surface_kind or review['verticalDatum'] != args.vertical_datum):
        raise ValueError('Encoding review source contract mismatch')
    dtype, scale, offset, reference = (review[k] for k in ('rawDataType', 'scaleToMetres', 'offsetM', 'reference'))
    if (not isinstance(dtype, str) or dtype not in _INTEGER_TYPES
            or type(scale) not in (int, float) or type(offset) not in (int, float)
            or not math.isfinite(scale) or scale <= 0 or not math.isfinite(offset)
            or (scale == 1 and offset == 0) or not isinstance(reference, str)
            or not reference.strip() or len(reference) > 2048):
        raise ValueError('Invalid reviewed integer encoding')
    return {**review, 'reviewSha256': expected_sha}


def check_encoding_tags(ds, review):
    """Admit only the reviewed original integer encoding, never reinterpret a scaled float."""
    if (ds.count != 1 or ds.dtypes[0] != review['rawDataType']
            or ds.scales[0] != review['scaleToMetres'] or ds.offsets[0] != review['offsetM']):
        raise ValueError('Raster encoding differs from exact reviewed integer encoding')


def encoding_metadata(review):
    """Persist the exact decoding contract with the native Float32 research payload."""
    return {key: review[key] for key in ('rawDataType', 'scaleToMetres', 'offsetM', 'reference', 'reviewSha256')}
