"""File: tests/browser/test_spawn_diagnostics.py — sanitized trace fixtures.

Purpose: prove exact event projection and rejection of arbitrary strings.
Layer: engineering tests; depends on spawn_diagnostics.py, unittest, json.
Consumer scripts/ci/runBrowserSmoke.sh; no browser, network or world writes.
Units: integer ms and counts; deterministic positive/negative fixtures.
Failure: nonzero unittest exit; knowledge docs/browser-smoke.md.
R197 imports ConstructionDiagnosticsTest so existing CI invocation covers both parsers.
R201 duplicate/escaped-key and invalid JSON constant controls;
knowledge r201-diagnostic-admission-audit.md. Status: staged.
"""
import json
import unittest
from spawn_diagnostics import PREFIX, parse_spawn_phase
from test_construction_diagnostics import ConstructionDiagnosticsTest

class SpawnDiagnosticsTest(unittest.TestCase):
    def setUp(self):
        self.record = dict(event="construct_end", phase="construct", reason="none",
                           generation=1, chunkCount=9, elapsedMs=110000)

    def test_projection(self):
        # Extra fields may contain private data; never relay them.
        self.assertEqual(parse_spawn_phase(PREFIX + json.dumps(
            dict(self.record, secret="must not appear"))), self.record)

    def test_ambiguous_json(self):
        # Reject duplicate decoded fields anywhere in the bounded input object.
        raw = json.dumps(self.record)
        for bad in ('{"event":"failure",' + raw[1:],
                    raw.replace('"generation": 1', '"generation": 2,"generati\\u006fn": 1'),
                    raw[:-1] + ',"unused":{"x":0,"x":1}}',
                    raw[:-1] + ',"unused":NaN}'):
            with self.subTest(bad=bad):
                self.assertNotEqual(bad, raw)
                self.assertIsNone(parse_spawn_phase(PREFIX + bad))
        self.assertEqual(parse_spawn_phase(PREFIX + raw), self.record)

    def test_invalid(self):
        for message in ("unrelated", PREFIX+"{", PREFIX+"[]", PREFIX+"x"*2000,
                        PREFIX+json.dumps(dict(self.record, event="unknown")),
                        PREFIX+json.dumps(dict(self.record, reason=["exception"])),
                        PREFIX+json.dumps(dict(self.record, elapsedMs=True)),
                        PREFIX+json.dumps(dict(self.record, elapsedMs=-1)),
                        PREFIX+json.dumps(dict(self.record, generation="1"))):
            with self.subTest(message=message[:80]):
                self.assertIsNone(parse_spawn_phase(message))

if __name__ == "__main__":
    unittest.main()
