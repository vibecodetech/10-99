"""File: tests/browser/test_construction_diagnostics.py — CPU timing parser controls.

Engineering unit test; depends on construction_diagnostics.py, json, unittest.
Consumers test_spawn_diagnostics.py and browser smoke runners. Synthetic ms/counts,
no runtime browser or source mutation. Fails nonzero on invalid acceptance.
Knowledge r197-entry-profile-audit.md and r199-release-audit.md; staged.
R199: reject incomplete returned counts, while permitting partial failed reports.
R200: retain legacy records and reject inconsistent mesh subphase partitions.
R201: duplicate/escaped-key, non-JSON constants and partial-total controls;
knowledge r201-diagnostic-admission-audit.md.
"""
import json
import unittest
from construction_diagnostics import PREFIX, PHASES, MESH_PHASES, parse_construction_profile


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
            # Real retained-only reports contain no mesh/index intervals.
            phases = dict(self.record["phaseMs"])
            if counts["builtChunks"] == 0:
                phases.update(mesh=0, index=0)
            self.assertIsNotNone(self.parse(**counts, phaseMs=phases,
                                            elapsedMs=sum(phases.values())))
        # A failed transaction may stop before construction or indexing completes.
        self.assertIsNotNone(self.parse(outcome="failed", builtChunks=1, indexedChunks=0))

    def test_mesh_partition(self):
        # The existing aggregate-only record remains byte-for-byte comparable.
        self.assertEqual(self.parse(), self.record)
        mesh = dict.fromkeys(MESH_PHASES, 0.0)
        mesh.update(roads=0.25, buildings=0.75)
        self.assertEqual(self.parse(meshPhaseMs=mesh)["meshPhaseMs"], mesh)
        self.assertEqual(self.parse(meshPhaseMs=mesh, timingValid=False)["meshPhaseMs"], mesh)
        for bad in (None, {}, dict(mesh, unknown=0), dict(mesh, roads=True),
                    dict(mesh, roads=float("nan")), dict(mesh, roads=-1),
                    dict(mesh, roads=0.5), dict(mesh, buildings=0.0),
                    {k:v for k,v in mesh.items() if k != "cleanup"}):
            with self.subTest(bad=bad):
                self.assertIsNone(self.parse(meshPhaseMs=bad))
        self.assertIsNone(self.parse(meshPhaseMs=dict(mesh, roads=2), timingValid=False))

    def test_ambiguous_json(self):
        # Python last-wins decoding used to conceal conflicting evidence.
        mesh = dict.fromkeys(MESH_PHASES, 0)
        mesh["roads"] = 1
        raw = json.dumps(dict(self.record, meshPhaseMs=mesh))
        for bad in ('{"outcome":"failed",' + raw[1:],
                    '{"outcome":"returned",' + raw[1:],
                    raw.replace('"roads": 1', '"roads": 9,"r\\u006fads": 1'),
                    raw.replace('"mesh": 1.0', '"mesh": 9,"mesh": 1.0'),
                    raw[:-1] + ',"unused":{"x":0,"x":1}}',
                    raw[:-1] + ',"unused":NaN}',
                    raw[:-1] + ',"unused":Infinity}',
                    raw[:-1] + ',"unused":-Infinity}'):
            with self.subTest(bad=bad):
                self.assertNotEqual(bad, raw)
                self.assertIsNone(parse_construction_profile(PREFIX + bad))
        self.assertIsNotNone(parse_construction_profile(PREFIX + raw))

    def test_partial_total_and_retained_only(self):
        # Invalid-clock reports retain measured work; they do not invent totals.
        self.assertIsNone(self.parse(timingValid=False, elapsedMs=99))
        self.assertIsNotNone(self.parse(timingValid=False, outcome="failed"))
        retained = dict(readyChunks=3, retainedChunks=3, builtChunks=0, indexedChunks=0)
        for phase in ("mesh", "index"):
            phases = dict.fromkeys(PHASES, 0)
            phases[phase] = 1
            self.assertIsNone(self.parse(**retained, phaseMs=phases, elapsedMs=1))
            self.assertIsNone(self.parse(**retained, phaseMs=phases, elapsedMs=1, timingValid=False))
            self.assertIsNotNone(self.parse(**retained, phaseMs=phases, elapsedMs=1, outcome="failed"))
        self.assertIsNotNone(self.parse(**retained, phaseMs=dict.fromkeys(PHASES, 0), elapsedMs=0))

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
