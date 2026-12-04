#!/usr/bin/env python3
"""File: scripts/narco/terrainPartitionAuditContracts.py — partition audit admission.
L1/L2 evidence-only. Owns strict bounded JSON, linked file identity and independent
parent/child source metadata checks. Consumed by auditNativeTerrainPartition.py
terrainReferenceAuditContracts.py, auditTerrainReferenceReplay.py and
tests/native-terrain-partition.py; depends on pathlib,
importRegionalElevation.digest. Primary-file discovery is owned separately by
terrainSourceFileContract.py. No producer address math, datum conversion,
source ranking or physical admission. Native affine degrees, raw stored units,
source-datum metre declarations. Reject contradictory metadata, external primary
raster dependencies, ambiguous descriptors and invalid linked files. No writes.
R81/R82 registers, world-reconstruction.md; experimental offline verification.
"""
import hashlib
import json
import math
from pathlib import Path
import re

from importRegionalElevation import digest


def strict_json(raw):
    """Reject duplicate keys and nonstandard nonfinite JSON at every object depth."""
    def unique(pairs):
        result = {}
        for key, value in pairs:
            if key in result:
                raise ValueError('Duplicate partition evidence field: ' + key)
            result[key] = value
        return result

    def invalid(token):
        raise ValueError('Nonfinite partition evidence: ' + token)

    def finite_float(token):
        value = float(token)
        if not math.isfinite(value):
            return invalid(token)
        return value

    return json.loads(raw, object_pairs_hook=unique, parse_constant=invalid,
                      parse_float=finite_float)


def checked_file(root, name, sha):
    """Bind a manifest leaf to one regular local file, not a symlink or device."""
    if not isinstance(name, str) or Path(name).name != name or name in ('', '.', '..'):
        raise ValueError('Invalid partition filename')
    if not isinstance(sha, str) or not re.fullmatch(r'[0-9a-f]{64}', sha):
        raise ValueError('Invalid partition artifact SHA256')
    path = root / name
    if path.is_symlink() or not path.is_file() or digest(path) != sha:
        raise ValueError('Partition artifact identity mismatch')
    return path


def descriptor(path, sha, limit):
    """Read bounded, exact evidence bytes before interpreting their contents."""
    if path.is_symlink() or not path.is_file():
        raise ValueError('Partition descriptor must be a regular file')
    with path.open('rb') as stream:
        raw = stream.read(limit + 1)
    if len(raw) > limit or hashlib.sha256(raw).hexdigest() != sha:
        raise ValueError('Partition descriptor hash or size mismatch')
    value = strict_json(raw)
    if not isinstance(value, dict):
        raise ValueError('Partition descriptor must be an object')
    return value


def check_child_metadata(parent, child, transform, width, height):
    """Independently compare the full source contract, not only raw samples."""
    a, b = parent.nodata, child.nodata
    same_nodata = a == b or (a is not None and b is not None and math.isnan(a) and math.isnan(b))
    if (child.driver != 'GTiff' or child.count != 1 or child.subdatasets or
            child.transform != transform or (child.width, child.height) != (width, height) or
            child.crs != parent.crs or child.dtypes != parent.dtypes or
            child.scales != parent.scales or child.offsets != parent.offsets or
            child.units != parent.units or child.tags() != parent.tags() or
            child.tags(1) != parent.tags(1) or not same_nodata):
        raise ValueError('Child source metadata differs from original parent')
