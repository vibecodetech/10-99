"""File: tests/browser/test_smoke_issue_queue.py — pure issue-filter regression.
Engineering layer; depends on publish_smoke_issues.py and unittest; consumer browser-smoke.yml.
Synthetic exact-SHA fixtures, no network or mutation. Units stable case keys and SHA.
Contract: blocked, unknown, stale or unverified failures cannot create issues.
Knowledge docs/browser-smoke.md; status validation pending.
"""
import unittest
from publish_smoke_issues import failed_keys

class QueueTests(unittest.TestCase):
    def test_only_verified_known_failures(self):
        report={"suite":"core","target":"local","verified_commit":"sha","expected_commit":"sha","items":[
            {"case":"06_forward_movement","status":"FAIL"},
            {"case":"07_sprint","status":"NOT VERIFIED"},
            {"case":"unknown","status":"FAIL"}]}
        self.assertEqual(list(failed_keys(report,"sha")),["local/core/06_forward_movement"])
        self.assertEqual(list(failed_keys(report,"other")),[])
        report["verified_commit"]=None
        self.assertEqual(list(failed_keys(report,"sha")),[])

if __name__=="__main__":
    unittest.main()
