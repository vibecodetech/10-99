#!/usr/bin/env python3
"""File: scripts/narco/auditCorridorSourceReadiness.py — archived road evidence census.
L1/L2 read-only engineering audit of caller-selected regional JSON chunk packs.
Depends on Python stdlib, sourceEvidenceJson.py and legacy pack contract; consumers
engineering continuation state, source readiness tracker and source reconciliation.
No acquisition, source mutation, survey interpretation, corridor construction or
runtime access. Counts exact record variants and field presence (not truth);
coordinates are stored WGS84 degrees; a third component does not prove datum.
Deterministic JSON to stdout; absent/invalid packs, malformed records or invalid
identity fail explicitly. Duplicate variants excluded from field coverage counts.
Validation: R129/R130 Belize archive audit and tests/native/test_corridor_source_readiness.py.
Knowledge native-physical64.md, continuation-state.md; experimental audit tool.
"""
import argparse
from collections import defaultdict
import json
from pathlib import Path
from sourceEvidenceJson import read_evidence_json, validate_road_line


def audit(pack_dir):
    """Count legacy record coverage without merging contradictory identities."""
    paths = sorted(Path(pack_dir).glob('*.json'))
    if not paths:
        raise ValueError('no JSON chunk packs found')
    variants = defaultdict(dict)
    occurrences = 0
    chunk_ids = set()
    for path in paths:
        # Never skip invalid chunk or road shapes; an incomplete census is not a pass.
        data, _ = read_evidence_json(path)
        if not isinstance(data, dict):
            raise ValueError(f'invalid chunk pack: {path}')
        for chunk_id, chunk in data.items():
            # Each archived chunk has one owner; duplicate keys or packs cannot
            # silently overwrite source membership.
            if chunk_id in chunk_ids:
                raise ValueError(f'duplicate chunk identity: {path} {chunk_id}')
            chunk_ids.add(chunk_id)
            if not isinstance(chunk, dict) or not isinstance(chunk.get('roads'), list):
                raise ValueError(f'invalid road chunk: {path}')
            local_ids = set()
            for road in chunk['roads']:
                validate_road_line(road, path)
                if road['id'] in local_ids:
                    raise ValueError(f'duplicate road membership: {path} {chunk_id} {road["id"]}')
                local_ids.add(road['id'])
                serialized = json.dumps(road, sort_keys=True, separators=(',', ':'), allow_nan=False)
                variants[road['id']][serialized] = road
                occurrences += 1
    counts = dict.fromkeys(('single_variant_ids', 'multiple_full_record_variants',
                           'width_provenance_present', 'lane_count_present',
                           'sidewalk_tag_present', 'all_coordinates_have_third_component'), 0)
    for versions in variants.values():
        if len(versions) != 1:
            counts['multiple_full_record_variants'] += 1
            continue
        road = next(iter(versions.values()))
        counts['single_variant_ids'] += 1
        counts['width_provenance_present'] += int(bool(road.get('widthEvidence')))
        counts['lane_count_present'] += int(road.get('lanes') is not None)
        counts['sidewalk_tag_present'] += int(any(road.get(key) is not None for key in ('sidewalk', 'sidewalkLeft', 'sidewalkRight')))
        counts['all_coordinates_have_third_component'] += int(bool(road['coords']) and all(len(p) == 3 for p in road['coords']))
    return {'packs': len(paths), 'records_including_duplicates': occurrences,
            'unique_ids': len(variants), 'counts': counts,
            'qualification': 'Legacy pack field census only; not raw source coverage, survey, usable width or verified vertical datum.'}


def main():
    """Accept any regional pack directory; emit a reproducible JSON census."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pack_dir', type=Path)
    args = parser.parse_args()
    print(json.dumps(audit(args.pack_dir), indent=2))


if __name__ == '__main__':
    main()
