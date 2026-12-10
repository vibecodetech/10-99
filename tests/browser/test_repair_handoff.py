"""File: tests/browser/test_repair_handoff.py — deterministic handoff tests.
Engineering layer; depends on repair_handoff.py, smoke_suites.py, unittest and tempfile.
Consumer browser-smoke.yml. Synthetic test evidence only; no network or source mutation.
Invariants: missing/stale evidence cannot pass; open reality scope remains open after green smoke.
Knowledge continuous-repair-loop.md. Status CI pending.
"""
import json
import tempfile
import unittest
from pathlib import Path
from repair_handoff import collect, TARGETS
from smoke_suites import SUITES

class HandoffTests(unittest.TestCase):
    def test_missing(self):
        with tempfile.TemporaryDirectory() as folder:
            result=collect(Path(folder),"sha",[{"id":"BUILD-02","status":"OPEN"}],"failure","failure")
            self.assertEqual(len(result["suites"]),6)
            self.assertTrue(all(s["status"]=="BLOCKED" for s in result["suites"]))
            self.assertEqual(result["world_completion"],"NOT ESTABLISHED")

    def test_green_smoke_is_not_reality_acceptance(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            for target in TARGETS:
                for suite in SUITES:
                    path=root/(target+"-"+suite);path.mkdir()
                    (path/"triage.json").write_text(json.dumps({"target":target,"suite":suite,"status":"PASS","expected_commit":"sha","verified_commit":"sha"}))
                    (path/"video-index.json").write_text('{"status":"PASS"}')
            result=collect(root,"sha",[{"id":"BUILD-02","status":"OPEN"}],"success","success")
            self.assertEqual(result["smoke_evidence_status"],"PASS")
            self.assertEqual(result["next_action"],"REPAIR_OR_ADVANCE_OPEN_REQUIREMENT")
            self.assertEqual(result["world_completion"],"NOT ESTABLISHED")
            stale=collect(root,"newsha",[],"success","success")
            self.assertEqual(stale["smoke_evidence_status"],"NOT VERIFIED")

if __name__=="__main__":
    unittest.main()
