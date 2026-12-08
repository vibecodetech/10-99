#!/usr/bin/env python3
"""File: scripts/narco/auditRetainedCorridorEvidence.py — retained native extracts.
L1/L2 read-only source-readiness audit. Depends sourceEvidenceJson.py, Python
stdlib, verifyRetainedRoadWidths.mjs (Node), native-source-catalogue manifest and retained native road fixture
contracts; consumers continuation-state.md and source readiness tracker;
controls tests/native/test_retained_corridor_evidence.py. Counts raw tags and
explicit estimated/reported width bases, preserves complete record identity,
input digest and original PBF claim. WGS84 degrees, metres as extractor values
only (not qualified ECEF chord). No actual PBF authentication if absent,
no survey, acquisition, interpolation, geometry construction, runtime or writes.
Conflicting records, source identity or malformed claims fail; deterministic.
Status: implemented audit of selected extracts, not complete regional coverage.
"""
import argparse
import hashlib
from collections import Counter
import json
import re
import subprocess
from pathlib import Path
from sourceEvidenceJson import read_evidence_json, validate_road_line, finite_number


def require(condition, message):
    """Reject invalid evidence rather than dropping it from the denominator."""
    if not condition:
        raise ValueError(message)


def native_roads(data, path):
    """Support the retained top-level and chunk-scoped extraction contracts."""
    require(isinstance(data, dict), f'invalid extract: {path}')
    if 'roads' in data and 'chunk' not in data:
        records = data['roads']
    elif 'chunk' in data and 'roads' not in data and isinstance(data['chunk'], dict):
        records = data['chunk'].get('roads')
    else:
        raise ValueError(f'ambiguous retained road collection: {path}')
    require(isinstance(records, list), f'missing retained roads: {path}')
    return records


def validate_native(record, path):
    """Validate original node references and the extractor's declared width basis."""
    validate_road_line(record, path)
    identity = record['id']
    require(re.fullmatch(r'w_[1-9][0-9]*', identity), f'invalid native road ID {identity}')
    tags, refs = record.get('sourceTags'), record.get('sourceNodeIds')
    require(isinstance(tags, dict) and all(isinstance(value, str) for value in tags.values()),
            f'invalid native tags {identity}')
    require(isinstance(refs, list) and len(refs) == len(record['coords']) and
            all(isinstance(value, str) and re.fullmatch(r'[1-9][0-9]*', value) for value in refs) and
            type(record.get('sourceGeometryComplete')) is bool,
            f'invalid native node references {identity}')
    claim = record.get('widthEvidence')
    require(isinstance(claim, dict) and isinstance(claim.get('value'), str) and
            finite_number(record.get('width')) and record['width'] > 0,
            f'invalid width evidence {identity}')
    basis = claim.get('source')
    if basis == 'osm_width':
        require(claim['value'] == tags.get('width', '').strip(), f'raw width tag mismatch {identity}')
    elif basis == 'osm_lanes_estimate':
        require(re.fullmatch(r'[1-8]', claim['value']) and claim['value'] == tags.get('lanes', '').strip()
                and type(record.get('lanes')) is int and record['lanes'] == int(claim['value']),
                f'lane-derived width tag mismatch {identity}')
    elif basis == 'type_estimate':
        # A fallback is an estimate, not an independently measured road width.
        pass
    else:
        raise ValueError(f'unknown native width basis {identity}: {basis}')


def verify_original_pbf(path, source):
    """Optional byte verification; never claim re-extraction or survey accuracy."""
    if path is None:
        return False
    digest, count = hashlib.sha256(), 0
    with Path(path).open('rb') as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            count += len(block)
            if count > source['byteSize']:
                raise ValueError('original PBF byte size exceeds manifest')
            digest.update(block)
    require(count == source['byteSize'] and digest.hexdigest() == source['sha256'],
            'original PBF does not match source manifest')
    return True


def audit(manifest_path, extract_paths, focus_ids=(), original_pbf=None):
    """Reconcile retained copies against the original catalogue identity claim."""
    manifest, manifest_digest = read_evidence_json(manifest_path)
    source = manifest.get('source') if isinstance(manifest, dict) else None
    require(isinstance(source, dict) and isinstance(source.get('sha256'), str) and
            re.fullmatch(r'[0-9a-f]{64}', source['sha256']), 'invalid manifest source identity')
    require(type(source.get('byteSize')) is int and source['byteSize'] > 0,
            'invalid manifest source byte size')
    original_verified = verify_original_pbf(original_pbf, source)
    require(bool(extract_paths), 'no retained extracts supplied')
    paths = sorted(Path(p) for p in extract_paths)
    require(len(set(paths)) == len(paths), 'duplicate extract path')
    records, signatures, inputs, node_coords = {}, {}, [], {}
    occurrences = 0
    for path in paths:
        data, digest = read_evidence_json(path)
        require(isinstance(data, dict) and data.get('sourceSha256') == source['sha256'],
                f'retained extract source identity mismatch: {path}')
        rows = native_roads(data, path)
        # Historical catalogue digest is a separate identity from the current
        # archived manifest copy. Preserve a mismatch rather than authenticate it.
        catalogue_claim = data.get('catalogueManifestSha256')
        require(catalogue_claim is None or isinstance(catalogue_claim, str) and
                re.fullmatch(r'[0-9a-f]{64}', catalogue_claim), f'invalid catalogue digest claim: {path}')
        inputs.append({'file': str(path), 'sha256': digest, 'road_occurrences': len(rows),
                       'claimed_catalogue_manifest_sha256': catalogue_claim,
                       'catalogue_manifest_bytes_match': None if catalogue_claim is None else catalogue_claim == manifest_digest})
        local = set()
        for road in rows:
            validate_native(road, path)
            identity = road['id']
            require(identity not in local, f'duplicate road in extract {path} {identity}')
            local.add(identity)
            # Shared original node identity must not imply two different locations.
            # Coordinate equality is represented-value equality, not survey proof.
            for ref, point in zip(road['sourceNodeIds'], road['coords']):
                require(ref not in node_coords or node_coords[ref] == point,
                        f'conflicting retained source node {ref} in {identity}')
                node_coords[ref] = point
            signature = json.dumps(road, sort_keys=True, separators=(',', ':'), allow_nan=False)
            require(identity not in signatures or signatures[identity] == signature,
                    f'conflicting retained source record {identity}')
            signatures[identity], records[identity] = signature, road
            occurrences += 1
    # Replay the complete extractor metadata contract once per unique record. A missing
    # Node executable or a policy mismatch is an explicit failed admission.
    verifier = Path(__file__).with_name("verifyRetainedRoadWidths.mjs")
    try:
        subprocess.run(["node", str(verifier)], input=json.dumps(list(records.values()), allow_nan=False),
                       text=True, capture_output=True, check=True)
    except subprocess.CalledProcessError as error:
        raise ValueError(f"retained road semantic replay failed: {error.stderr.strip()}") from error
    except OSError as error:
        raise ValueError(f"retained road semantic verifier unavailable: {error}") from error
    bases, tags = Counter(), Counter()
    for road in records.values():
        bases[road['widthEvidence']['source']] += 1
        for key in ('lanes', 'width', 'sidewalk', 'sidewalk:left', 'sidewalk:right', 'ele', 'elevation'):
            tags[key] += int(key in road['sourceTags'])
    focus = {}
    for identity in sorted(set(focus_ids)):
        require(identity in records, f'requested road missing from retained extracts: {identity}')
        road = records[identity]
        # Preserve raw tags and recorded values; do not convert generic tags
        # to chord claims or relabel an estimated width as a surveyed width.
        focus[identity] = {k: road[k] for k in ('id', 'name', 'width', 'widthEvidence', 'sourceTags', 'coords') if k in road}
    return {'manifest_sha256': manifest_digest, 'claimed_original_pbf_sha256': source['sha256'],
            'claimed_original_pbf_bytes': source['byteSize'], 'original_pbf_verified': original_verified,
            'inputs': inputs, 'road_occurrences': occurrences, 'unique_road_ids': len(records),
            'duplicate_occurrences': occurrences-len(records), 'unique_referenced_nodes': len(node_coords), 'width_basis_counts': dict(sorted(bases.items())),
            'raw_tag_counts': dict(sorted(tags.items())),
            'all_coordinates_with_third_component': sum(all(len(p)==3 for p in r['coords']) for r in records.values()),
            'complete_native_geometry_records': sum(r['sourceGeometryComplete'] for r in records.values()),
            'focus_records': focus,
            'qualification': 'Retained subset with matching claimed source digest; original bytes verified only when explicitly supplied and matched. Extracts not independently re-decoded from PBF. Raw tags and estimates do not qualify per-band chord, boundary or vertical evidence.'}


def main():
    """Caller-selected input paths; deterministic JSON, no source writes."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('manifest', type=Path)
    parser.add_argument('extracts', nargs='+', type=Path)
    parser.add_argument('--focus', action='append', default=[])
    parser.add_argument('--original-pbf', type=Path)
    args = parser.parse_args()
    print(json.dumps(audit(args.manifest, args.extracts, args.focus, args.original_pbf), indent=2))


if __name__ == '__main__':
    main()
