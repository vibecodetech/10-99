"""File: tests/browser/test_smoke_triage.py — deterministic triage contract tests.
Engineering layer; depends on smoke_triage.py and unittest. Consumer browser-smoke.yml.
No IO/network/production mutation; fixtures use synthetic SHAs and case results.
Invariants: missing coverage or mismatched releases never pass; actual failure remains FAIL.
Knowledge docs/browser-smoke.md. Status: validation pending.
"""
import unittest
from smoke_triage import classify

class TriageTests(unittest.TestCase):
    def fixture(self):
        return {"release": {"commit": "fixture"}, "cases": [
            {"name": name, "status": "PASS", "required": True} for name in (
                "04_cold_swing_bridge_spawn", "24_browser_network_and_errors", "25_webgl_disabled_recovery")]}

    def test_complete(self):
        self.assertEqual(classify(self.fixture(), "fixture")["status"], "PASS")

    def test_missing_or_wrong_release(self):
        self.assertEqual(classify(None, "fixture")["status"], "BLOCKED")
        self.assertEqual(classify(self.fixture(), "wrong")["status"], "BLOCKED")

    def test_interrupted(self):
        report = self.fixture()
        report["active_case"] = "movement"
        self.assertEqual(classify(report, "fixture")["status"], "BLOCKED")
        report["active_case"] = None
        report["cases"].pop()
        self.assertEqual(classify(report, "fixture")["status"], "BLOCKED")

    def test_failed(self):
        report = self.fixture()
        report["cases"][0]["status"] = "FAIL"
        self.assertEqual(classify(report, "fixture")["status"], "FAIL")

if __name__ == "__main__":
    unittest.main()
