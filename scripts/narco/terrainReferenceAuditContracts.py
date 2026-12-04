#!/usr/bin/env python3
"""File: scripts/narco/terrainReferenceAuditContracts.py — offline replay admission.
L1/L2 validation; owns bounded, hash-pinned evidence descriptors, raw DTM grid
contract and numerical encoding error budget. Depends on rasterio, numpy,
importRegionalElevation.datum_evidence/digest, terrainSourceFileContract and
terrainPartitionAuditContracts.descriptor. Consumer: auditTerrainReferenceReplay.py;
regression: tests/terrain-reference-observations.py. Coordinates WGS84 degrees,
EGM2008 H in metres, signed ellipsoid-minus-geoid metres. Does not determine
source independence, classify land, rank terrain, authenticate publisher data or
modify runtime state. No network; exact local regular-file identities, rehash
before result publication. Explicit review required for untagged units/datum.
Reject incompatible raster metadata, ambiguous evidence, unsupported encoding,
and tolerance beyond a millimetre. The budget is numerical, not survey accuracy.
Caller-controlled offline files must not mutate during inspection; before/after
hashes do not guarantee atomic isolation against adversarial concurrent writes.
R84 register, world-reconstruction.md. Experimental research only.
"""
import math
from pathlib import Path
import re
import numpy as np
from importRegionalElevation import datum_evidence, digest
from terrainPartitionAuditContracts import descriptor
from terrainSourceFileContract import check_primary_source

MAX_NUMERICAL_ERROR_M = .001
MAX_REFERENCE_BYTES = 256 * 1024 * 1024
MAX_REPLAY_BYTES = 512 * 1024 * 1024
MAX_GEOID_BYTES = 160_000_044
MAX_RAW_BYTES = 4_000_000_000


def finite_number(value):
    """Reject booleans, strings and nonfinite descriptor numbers."""
    return type(value) in (int, float) and math.isfinite(value)


def evidence_file(root, entry, maximum):
    """Require one local regular file and its reviewed exact byte identity."""
    path = root / entry['path']
    sha = entry['sha256']
    if (not isinstance(sha, str) or not re.fullmatch(r'[a-f0-9]{64}', sha)
            or path.is_symlink() or not path.is_file()
            or not 0 < path.stat().st_size <= maximum or digest(path) != sha):
        raise ValueError('Replay input identity or extent mismatch')
    return path


def review_model(entry):
    """A model descriptor declares physical interpretation separately from precision."""
    if (not re.fullmatch(r'[A-Za-z0-9_]+', entry['name'])
            or entry['verticalDatum'] != 'EPSG:3855' or entry['verticalUnit'] != 'm'
            or entry['surfaceKind'] != 'DTM'
            or entry['registration'] not in ('Area', 'Point')
            or type(entry['allowUntaggedMetres']) is not bool
            or type(entry['allowUntaggedDatum']) is not bool
            or not all(finite_number(entry[k]) for k in ('scale','offset','toleranceM'))
            or entry['scale'] <= 0 or not 0 <= entry['toleranceM'] <= MAX_NUMERICAL_ERROR_M):
        raise ValueError('Invalid reviewed terrain comparison contract')


def review_geoid(entry):
    """The GUG1 bytes do not identify their datum; bind the reviewed sign and unit."""
    if (entry['verticalDatum'] != 'EPSG:3855' or entry['horizontalCrs'] != 'EPSG:4326'
            or entry['unit'] != 'm' or entry['direction'] != 'ellipsoid-minus-geoid'):
        raise ValueError('Invalid reviewed geoid comparison contract')


def verify_raw_grid(ds, entry):
    """Inspect actual physical tags and native lattice, not only SHA and scale."""
    unit = ds.units[0]
    if ((unit is None or not unit.strip()) and not entry['allowUntaggedMetres']
            or unit and unit.strip().lower() not in ('m','metre','metres','meter','meters')):
        raise ValueError('Raster vertical units conflict with metre comparison')
    evidence = datum_evidence(ds, entry['verticalDatum'])
    if evidence == 'product-declaration' and not entry['allowUntaggedDatum']:
        raise ValueError('Missing raster vertical datum without explicit review')
    t = ds.transform
    dtype = np.dtype(ds.dtypes[0]).kind
    if (ds.crs is None or ds.crs.to_epsg() != 4326 or ds.driver != 'GTiff' or ds.count != 1
            or ds.subdatasets or ds.width < 2 or ds.height < 2
            or not all(map(math.isfinite, (t.a,t.b,t.c,t.d,t.e,t.f)))
            or t.b != 0 or t.d != 0 or t.a <= 0 or t.e >= 0
            or ds.tags().get('AREA_OR_POINT') != entry['registration']
            or (ds.scales[0],ds.offsets[0]) != (entry['scale'],entry['offset'])
            or dtype not in 'iuf' or ((entry['scale'] != 1 or entry['offset'] != 0) and dtype not in 'iu')):
        raise ValueError('Raster grid differs from reviewed comparison contract')
    west,north = ds.xy(0,0);east,south = ds.xy(ds.height-1,ds.width-1)
    if not (-90 <= south < north <= 90 and -180 <= west < east <= 180):
        raise ValueError('Invalid native geographic extent')


def admit(root, config, config_sha):
    """Validate every source before numerical replay, including hidden TIFF dependencies."""
    cfg = descriptor(config, config_sha, 1024*1024)
    models = cfg['rawModels']
    if not isinstance(models,list) or not 1 <= len(models) <= 4 or len({m['name'] for m in models}) != len(models):
        raise ValueError('Invalid or duplicate model selection')
    review_geoid(cfg['geoid'])
    files = [(cfg['reference'],MAX_REFERENCE_BYTES),(cfg['replay'],MAX_REPLAY_BYTES),(cfg['geoid'],MAX_GEOID_BYTES)]
    for entry in models:
        review_model(entry)
        path = evidence_file(root,entry,MAX_RAW_BYTES)
        check_primary_source(path)
        files.append((entry,MAX_RAW_BYTES))
    for entry,limit in files[:3]:
        evidence_file(root,entry,limit)
    return cfg, files
