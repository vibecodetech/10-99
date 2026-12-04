#!/usr/bin/env python3
"""File: scripts/narco/terrainSourceFileContract.py — primary source file admission.
L1 construction and independent evidence validation; owns only self-contained
single-grid TIFF discovery. Depends on pathlib and rasterio; consumed by
importRegionalElevation.archive_source (RHE1/RHE2/geoid/partition producers)
and terrainPartitionAuditContracts.py / terrainReferenceAuditContracts.py
(offline auditors). No encoding, archive
writes, datum conversion, world state or runtime access. No coordinate transform;
raw source file identity only. Discovery deliberately overrides caller GDAL
isolation settings before the actual decoder isolates the archived snapshot.
Reject external masks, PAM, overviews, multiple primary grids and nonregular
source leaves. Internal overviews remain allowed. No concurrent mutation guarantee.
Tests geotiff-primary-grid-admission.py, regional-heightfield-source-contract.py,
native-terrain-partition.py, global-geoid-import.py. R82 register and world-
reconstruction.md. Experimental offline admission.
"""
from pathlib import Path
import rasterio


def check_primary_source(path):
    """Discover dependencies even when the caller has disabled GDAL discovery."""
    path = Path(path)
    if path.is_symlink() or not path.is_file():
        raise ValueError('Terrain source must be a regular file')
    # Discovery is intentionally the opposite of isolated snapshot decoding.
    # Otherwise an external mask can vanish before the primary TIFF is archived.
    with rasterio.Env(GDAL_PAM_ENABLED='YES', GDAL_DISABLE_READDIR_ON_OPEN='FALSE'), rasterio.open(path) as ds:
        if ds.driver != 'GTiff' or {Path(f).resolve() for f in ds.files} != {path.resolve()}:
            raise ValueError('Expected self-contained GeoTIFF; external raster dependencies unsupported')
        if ds.subdatasets:
            raise ValueError('Ambiguous GeoTIFF primary raster directories; review and extract one grid explicitly')
        if ds.count != 1:
            raise ValueError('Expected a single-grid GeoTIFF band')
