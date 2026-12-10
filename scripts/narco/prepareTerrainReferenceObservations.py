#!/usr/bin/env python3
"""File: scripts/narco/prepareTerrainReferenceObservations.py — offline reference intake.
L1 research; verifies a reviewed catalogue and exact CSV bytes, compares canonical
segment identities across explicitly selected regions, writes conditional EPSG:4979
reference evidence. Depends on terrainReferenceObservationContract.py and stdlib. Consumers replayTerrainReferenceObservations.mts,
R83 archived evidence, tests/terrain-reference-observations.py. No external fetch,
source priority, quality inference, geoid conversion or gameplay data. Input catalogue
hash is independently supplied; local regular files only. WGS84 degrees, metres.
Original strings compared before deriving numeric evidence, pilot duplicates not counted as additional observations.
Bounds: 1M rows, 64 MiB/file, <=512 selected files; deterministic; output exclusive.
Failure: inconsistent identity, coverage, interval, pilot overlap, metadata or hash.
R85 derived row validation via terrainReferenceRowContract.py; reserve aggregate
label and bound region selection before reading. R83/R85 registers,
world-reconstruction.md. Experimental offline only.
"""
import argparse
from datetime import date
import hashlib
import io
import json
from pathlib import Path
from terrainReferenceObservationContract import MAX_ROWS, read_rows
from terrainReferenceRowContract import valid_region, validate_reference_rows, MAX_REGIONS


def snapshot(path, expected, maximum):
    """Read a bounded local regular file, verify the exact captured bytes."""
    if path.is_symlink() or not path.is_file() or not 0 < path.stat().st_size <= maximum:
        raise ValueError('Invalid reference source file extent')
    raw = path.read_bytes()
    if len(raw) > maximum or hashlib.sha256(raw).hexdigest() != expected:
        raise ValueError('Reference source checksum mismatch')
    return raw


def unique_object(pairs):
    """Do not let duplicate JSON properties replace reviewed evidence."""
    result = {}
    for k, v in pairs:
        if k in result:
            raise ValueError('Duplicate reference metadata key')
        result[k] = v
    return result


def prepare(root, catalogue_hash, broad, pilots, first, last):
    """Read original CSV files in a hash-pinned catalogue; never infer a source role."""
    catalogue = json.loads(snapshot(root/'source_catalogue.json', catalogue_hash, 16*1024*1024), object_pairs_hook=unique_object)
    regions = [broad, *pilots]
    if len(regions) > MAX_REGIONS or len(set(regions)) != len(regions) or not all(valid_region(r) for r in regions):
        raise ValueError('Invalid reference region selection')
    selected = {r: {} for r in regions}
    hashes = {}
    total = 0
    for entry in catalogue['source_files']:
        path = Path(entry['path'])
        if len(path.parts) != 4 or path.parts[:2] != ('original_sources','nasa_icesat2_atl08_v7') or path.parts[2] not in selected or path.suffix != '.csv':
            continue
        # The catalogue is not a licence to traverse the local file system or relabel heights.
        if path.name in ('..','.') or entry['path'] in hashes or len(hashes) >= 512 or entry['product'] != 'ICESat-2 ATL08 Version 7' or entry['vertical_reference'] != 'ATL08 heights above WGS84 ellipsoid, ITRF2014 (product dictionary)' or entry['units'] != 'degrees and metres':
            raise ValueError('Invalid reviewed ATL08 source metadata')
        file = root / path
        if not file.resolve().is_relative_to(root.resolve()) or any((root.joinpath(*path.parts[:i])).is_symlink() for i in range(1,len(path.parts)+1)):
            raise ValueError('Invalid source path')
        raw = snapshot(file, entry['sha256'], 64*1024*1024)
        if len(raw) != entry['file_size_bytes']:
            raise ValueError('Reference source byte extent mismatch')
        hashes[entry['path']] = entry['sha256']
        bucket = selected[path.parts[2]]
        count = 0
        for key, strings, values in read_rows(io.StringIO(raw.decode('utf-8')), entry['geographic_coverage'], first, last):
            total += 1; count += 1
            if total > MAX_ROWS or key in bucket:
                raise ValueError('Duplicate canonical identity or reference row budget exceeded')
            bucket[key] = (strings, values)
        if count != entry['observation_count'] or not count:
            raise ValueError('Reference observation count mismatch')
    if any(not selected[r] for r in regions):
        raise ValueError('Missing reviewed reference region')
    # Pilot records must exactly match the original broad subset (ignore only the API suffix in filename).
    primary = selected[broad]
    tags = {}
    for r in pilots:
        for key, (strings, _) in selected[r].items():
            if key not in primary or strings[:-1] != primary[key][0][:-1]:
                raise ValueError('Pilot record differs from regional source')
            tags.setdefault(key, []).append(r)
    rows = [[*key, *values, tags.get(key, [])] for key, (_, values) in primary.items()]
    result={'schema':1,'status':'conditional-reference','verticalDatum':'EPSG:4979', 'unit':'m',
            'sourceCatalogueSha256':catalogue_hash,'sourceFiles':hashes,'regions':{r:len(selected[r]) for r in regions},
            'observationInterval':[first.isoformat(),last.isoformat()],
            'uncertaintyQualified':sum(row[7] is not None for row in rows), 'rows':rows,
            'limitations':['No original HDF5 quality flags or prior DEM history', 'Segment midpoint estimates; no land/water or ground truth classification', 'No source authority or statistical independence established']}
    # Preserve the validated derived schema for both independent replay implementations.
    validate_reference_rows(result)
    return result


if __name__ == '__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('root',type=Path); p.add_argument('catalogue_sha256');p.add_argument('output',type=Path)
    p.add_argument('--broad',required=True);p.add_argument('--pilot',action='append',default=[])
    p.add_argument('--first-date',type=date.fromisoformat,required=True);p.add_argument('--last-date',type=date.fromisoformat,required=True)
    a=p.parse_args()
    result=prepare(a.root,a.catalogue_sha256,a.broad,a.pilot,a.first_date,a.last_date)
    with a.output.open('x') as stream:
        json.dump(result,stream,separators=(',',':'),allow_nan=False);stream.write('\n')
    print(json.dumps({k:v for k,v in result.items() if k not in ('rows','sourceFiles')}))
