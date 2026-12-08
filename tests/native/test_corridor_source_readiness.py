#!/usr/bin/env python3
"""File: tests/native/test_corridor_source_readiness.py — source census controls.
Engineering tests only; imports scripts/narco/auditCorridorSourceReadiness.py.
Temporary JSON packs, no repository or network writes. Verifies duplicate
identity variants are not merged and invalid data fails; field presence never
implies measurement or datum. No physical coordinates inferred. R129 evidence,
knowledge continuation-state.md; deterministic unittest, experimental.
"""
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'scripts/narco'))
from auditCorridorSourceReadiness import audit


class CensusTest(unittest.TestCase):
    """Isolate each archive fixture and exercise actual audit admission."""

    def test_duplicate_and_conflict(self):
        """Equal duplicates collapse; contradictory variants contribute no field count."""
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)
            a = {'id': 'a', 'coords': [[1, 2], [2, 3]], 'lanes': 2}
            b = {'id': 'b', 'coords': [[1, 2, 0], [2, 3, 1]], 'widthEvidence': {'source': 'reported'}, 'sidewalk': 'no'}
            c = {'id': 'c', 'coords': [[1, 2], [2, 3]], 'lanes': 1}
            (path / 'a.json').write_text(json.dumps({'x': {'roads': [a, b, c]}}))
            (path / 'b.json').write_text(json.dumps({'y': {'roads': [a, dict(c, lanes=2)]}}))
            result = audit(path)
            self.assertEqual(result['records_including_duplicates'], 5)
            self.assertEqual(result['unique_ids'], 3)
            self.assertEqual(result['counts'], {'single_variant_ids': 2, 'multiple_full_record_variants': 1,
                                               'width_provenance_present': 1, 'lane_count_present': 1,
                                               'sidewalk_tag_present': 1, 'all_coordinates_have_third_component': 1})

    def test_duplicate_json_and_chunk_membership(self):
        """Duplicate keys/membership cannot erase or multiply source coverage."""
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)
            pack = path / 'a.json'
            for raw in ('{"c":{"roads":[{"id":"x","coords":[[1,2],[2,3]]}]},"c":{"roads":[]}}',
                        '{"c":{"roads":[],"roads":[]}}',
                        '{"c":{"roads":[{"id":"x","coords":[[1,2],[2,3]]},{"id":"x","coords":[[1,2],[2,3]]}]}}'):
                with self.subTest(raw=raw):
                    pack.write_text(raw)
                    with self.assertRaises(ValueError):
                        audit(path)
            pack.write_text('{"c":{"roads":[]}}')
            (path / 'b.json').write_text('{"c":{"roads":[]}}')
            with self.assertRaises(ValueError):
                audit(path)

    def test_malformed_numeric_and_degenerate_lines(self):
        """Coordinates are actual finite numbers in WGS84 range, not strings or booleans."""
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)
            for coords in ('[]', '[[1,2]]', '[[1,2],[1,2,3]]',
                           '[[true,2],[2,3]]', '[["1",2],[2,3]]',
                           '[[91,2],[2,3]]', '[[1,181],[2,3]]',
                           '[[1,2,NaN],[2,3]]', '[[1,2,1e309],[2,3]]'):
                with self.subTest(coords=coords):
                    (path / 'a.json').write_text('{"c":{"roads":[{"id":"x","coords":'+coords+'}]}}')
                    with self.assertRaises(ValueError):
                        audit(path)

    def test_empty_and_bad_layout(self):
        """Missing packs, absent road array and invalid coordinates fail explicitly."""
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)
            with self.assertRaises(ValueError):
                audit(path)
            for bad in ({'x': {}}, {'x': {'roads': [{'id': '', 'coords': []}]}},
                        {'x': {'roads': [{'id': 'x', 'coords': [[1]]}]}}):
                (path / 'bad.json').write_text(json.dumps(bad))
                with self.assertRaises(ValueError):
                    audit(path)


if __name__ == '__main__':
    unittest.main()
