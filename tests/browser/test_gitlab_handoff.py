"""File: tests/browser/test_gitlab_handoff.py | local handoff contract tests.
Purpose: independently cover exact identity, missing evidence, stable work keys.
Responsibilities: synthetic positive/negative fixtures; no real gameplay claims.
Layer: engineering tests; owns temporary fixture files only.
Depends on: gitlab_handoff.py, smoke_suites.py, unittest, tempfile.
Consumers: .gitlab/ci/handoff.yml.
Contracts: missing/stale/contradictory evidence blocked; deduplicate repeated cases;
green local results never imply deployment or owner acceptance.
Units: SHA, pipeline, case identifiers; deterministic; no network or permanent writes.
Failure: unittest nonzero on violated contract.
Knowledge: continuous-repair-loop.md; status first GitLab execution pending.
"""
import json
import tempfile
import unittest
from pathlib import Path
from gitlab_handoff import collect
from smoke_suites import SUITES, required_cases

SHA = "a" * 40
REQ = [{"id": "BUILD-02", "status": "OPEN"}]


class GitLabHandoffTests(unittest.TestCase):
    """Exercise three suite slots using temporary exact-SHA triage fixtures."""
    def fixture(self, root, suite, status="PASS", items=None, sha=SHA):
        path = root / suite
        path.mkdir(exist_ok=True)
        (path / "triage.json").write_text(json.dumps({
            "target": "local", "suite": suite, "expected_commit": SHA,
            "verified_commit": sha, "status": status, "items": items or []
        }), encoding="utf-8")

    def test_missing_and_stale(self):
        # Missing and stale reports must never satisfy a required suite.
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self.fixture(root, "core", sha="b" * 40)
            report = collect(root, SHA, "123", REQ)
            self.assertTrue(all(r["status"] == "BLOCKED" for r in report["local_suites"]))

    def test_green_local_is_not_deployed_or_owner_accepted(self):
        # Passing local evidence is distinct from deployment and reality scope.
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for suite in SUITES:
                self.fixture(root, suite)
            report = collect(root, SHA, "123", REQ)
            self.assertEqual(report["local_evidence"], "PASS")
            self.assertEqual(report["deployed_evidence"], "NOT EVALUATED")
            self.assertEqual(report["owner_acceptance"], "NOT VERIFIED")
            self.assertEqual(report["open_reality_requirements"], ["BUILD-02"])

    def test_failure_keys_are_deduplicated_and_contradictions_block(self):
        # Only known failing required cases enter the connector-owned issue queue.
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            case = sorted(required_cases("core"))[0]
            item = {"case": case, "status": "FAIL"}
            self.fixture(root, "core", "FAIL", [item, item])
            self.fixture(root, "flight", "PASS", [{"case": "evidence", "status": "BLOCKED"}])
            report = collect(root, SHA, "123", REQ)
            rows = {r["suite"]: r for r in report["local_suites"]}
            self.assertEqual(rows["core"]["work_items"], [{"key": f"local:core:{case}", "case": case}])
            self.assertEqual(rows["flight"]["status"], "BLOCKED")
            self.assertEqual(report["local_evidence"], "NOT VERIFIED")


if __name__ == "__main__":
    unittest.main()
