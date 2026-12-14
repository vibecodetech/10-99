"""File: tests/browser/test_construction_diagnostics.py — CPU timing parser controls.

Engineering unit test; depends on construction_diagnostics.py, json, unittest.
Consumers test_spawn_diagnostics.py and browser smoke runners. Synthetic ms/counts,
no runtime browser or source mutation. Fails nonzero on invalid acceptance.
Knowledge r197-entry-profile-audit.md and r199-release-audit.md; staged.
R199: reject incomplete returned counts, while permitting partial failed reports.
"""
import json
import unittest
from construction_diagnostics import PREFIX, PHASES, parse_construction_profile


class ConstructionDiagnosticsTest(unittest.TestCase):
    def setUp(self):
        self.record = dict(outcome="returned", timingValid=True, elapsedMs=12.0,
                           readyChunks=3, retainedChunks=1, builtChunks=2, indexedChunks=2,
                           phaseMs={p: 1.0 for p in PHASES})

    def parse(self, **changes):
        return parse_construction_profile(PREFIX + json.dumps(dict(self.record, **changes)))

    def test_projection(self):
        self.assertEqual(self.parse(secret="do not forward"), self.record)

    def test_failure_and_invalid_clock(self):
        self.assertEqual(self.parse(outcome="failed", indexedChunks=1)["outcome"], "failed")
        self.assertFalse(self.parse(timingValid=False)["timingValid"])

    def test_returned_requires_complete_counts(self):
        # A successful manager return has either retained or built every ready chunk.
        # Every newly built chunk must also have completed physical indexing.
        for changes in (dict(builtChunks=1, indexedChunks=1), dict(indexedChunks=1),
                        dict(retainedChunks=0), dict(timingValid=False, indexedChunks=1)):
            with self.subTest(changes=changes):
                self.assertIsNone(self.parse(**changes))
        # Zero ready (outside coverage) and all-retained paths are valid returns.
        for counts in (dict(readyChunks=0, retainedChunks=0, builtChunks=0, indexedChunks=0),
                       dict(readyChunks=3, retainedChunks=3, builtChunks=0, indexedChunks=0),
                       dict(readyChunks=3, retainedChunks=0, builtChunks=3, indexedChunks=3)):
            self.assertIsNotNone(self.parse(**counts))
        # A failed transaction may stop before construction or indexing completes.
        self.assertIsNotNone(self.parse(outcome="failed", builtChunks=1, indexedChunks=0))

    def test_rejections(self):
        # Reject missing/extra phase keys, booleans, nonfinite values, count and sum errors.
        cases = [dict(outcome=[]), dict(outcome="success"), dict(timingValid=1),
                 dict(elapsedMs=True), dict(elapsedMs=float("nan")), dict(elapsedMs=float("inf")),
                 dict(elapsedMs=-1), dict(elapsedMs=13), dict(readyChunks=2),
                 dict(indexedChunks=3), dict(builtChunks=True), dict(readyChunks=10**100),
                 dict(phaseMs={}), dict(phaseMs=dict(self.record["phaseMs"], private=0)),
                 dict(phaseMs=dict(self.record["phaseMs"], mesh=True)),
                 dict(phaseMs=dict(self.record["phaseMs"], mesh=float("inf")))]
        for changes in cases:
            with self.subTest(changes=changes):
                self.assertIsNone(self.parse(**changes))
        for message in (None, "unrelated", PREFIX+"{", PREFIX+"[]", PREFIX+"x"*3000):
            self.assertIsNone(parse_construction_profile(message))


if __name__ == "__main__":
    unittest.main()
