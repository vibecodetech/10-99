#!/usr/bin/env python3
"""File: tests/native/test_retained_corridor_evidence.py — retained evidence audit.
Engineering-only unittest; imports scripts/narco/auditRetainedCorridorEvidence.py
and shared sourceEvidenceJson.py. Temporary manifest/extract records, no writes
outside test temp directories. Verifies provenance identity, raw tag retention,
duplicate exact records, conflicting nodes/records, manifest claim distinction
and malformed inputs. No survey, native runtime, or source acquisition. Units
WGS84 degrees and extractor-reported metres. See R130 source readiness/register.
"""
import copy
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'scripts/narco'))
from auditRetainedCorridorEvidence import audit


class RetainedTest(unittest.TestCase):
    """Independent temporary source and manifest admission controls."""
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.manifest = self.root / 'manifest.json'
        self.digest = 'a' * 64
        self.manifest.write_text(json.dumps({'source': {'sha256': self.digest, 'byteSize': 100}}))
        self.road = {'id': 'w_1', 'coords': [[1, 2], [2, 3]], 'sourceNodeIds': ['1', '2'],
                     'sourceGeometryComplete': True, 'width': 7.2, 'lanes': 2,
                     'widthEvidence': {'source': 'osm_lanes_estimate', 'value': '2'},
                     'sourceTags': {'lanes': '2', 'oneway': 'yes'}}

    def write_extract(self, name, rows, source=None, chunk=False, claim=None):
        """Construct only a controlled archive fixture, never real source evidence."""
        path = self.root / name
        data = {'sourceSha256': source or self.digest}
        if claim is not None:
            data['catalogueManifestSha256'] = claim
        if chunk:
            data['chunk'] = {'roads': rows}
        else:
            data['roads'] = rows
        path.write_text(json.dumps(data))
        return path

    def test_exact_duplicates_and_claims(self):
        """A raw lane tag remains a tag; digest claim never proves raw source bytes."""
        first = self.write_extract('a.json', [self.road], claim='b' * 64)
        second = self.write_extract('b.json', [self.road], chunk=True)
        result = audit(self.manifest, [second, first], ['w_1'])
        self.assertEqual(result['road_occurrences'], 2)
        self.assertEqual(result['unique_road_ids'], 1)
        self.assertEqual(result['unique_referenced_nodes'], 2)
        self.assertEqual(result['width_basis_counts'], {'osm_lanes_estimate': 1})
        self.assertEqual(result['raw_tag_counts']['lanes'], 1)
        self.assertFalse(result['original_pbf_verified'])
        self.assertFalse(result['inputs'][0]['catalogue_manifest_bytes_match'])
        self.assertEqual(result['inputs'][0]['sha256'], hashlib.sha256(first.read_bytes()).hexdigest())
        self.assertEqual(result['focus_records']['w_1']['sourceTags'], self.road['sourceTags'])

    def test_invalid_source_and_conflicting_records(self):
        """A mismatch or conflicting exact ID must fail, not silently choose a version."""
        first = self.write_extract('a.json', [self.road])
        bad = self.write_extract('b.json', [self.road], source='b'*64)
        with self.assertRaises(ValueError):
            audit(self.manifest, [first, bad])
        changed = copy.deepcopy(self.road)
        changed['sourceTags']['oneway'] = 'no'
        bad = self.write_extract('b.json', [changed])
        with self.assertRaises(ValueError):
            audit(self.manifest, [first, bad])
        changed['id'] = 'w_2'
        changed['coords'][0] = [1.1, 2]
        bad = self.write_extract('b.json', [changed])
        with self.assertRaises(ValueError):
            audit(self.manifest, [first, bad])

    def test_original_byte_identity(self):
        """Matching bytes are separate from actual decoding or survey certification."""
        raw = b'controlled byte identity only'
        source = self.root / 'original.pbf'
        source.write_bytes(raw)
        self.digest = hashlib.sha256(raw).hexdigest()
        self.manifest.write_text(json.dumps({'source': {'sha256': self.digest, 'byteSize': len(raw)}}))
        extract = self.write_extract('a.json', [self.road])
        self.assertTrue(audit(self.manifest, [extract], original_pbf=source)['original_pbf_verified'])
        source.write_bytes(b'x' * len(raw))
        with self.assertRaises(ValueError):
            audit(self.manifest, [extract], original_pbf=source)
        source.write_bytes(raw + b'!')
        with self.assertRaises(ValueError):
            audit(self.manifest, [extract], original_pbf=source)

    def test_invalid_membership_and_raw_width_claim(self):
        """Malformed provenance, missing references and duplicate membership reject."""
        for field, value in [('sourceNodeIds', ['1']), ('sourceGeometryComplete', 1),
                             ('width', True), ('widthEvidence', {'source': 'osm_width', 'value': '7.2'}),
                             ('widthEvidence', {'source': 'osm_lanes_estimate', 'value': '3'})]:
            with self.subTest(field=field, value=value):
                changed = dict(self.road, **{field: value})
                with self.assertRaises(ValueError):
                    audit(self.manifest, [self.write_extract('a.json', [changed])])
        with self.assertRaises(ValueError):
            audit(self.manifest, [self.write_extract('a.json', [self.road, self.road])])


if __name__ == '__main__':
    unittest.main()
