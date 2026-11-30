"""File: tests/browser/gitlab_handoff.py | GitLab-native local repair handoff.
Purpose: derive exact-SHA engineering work items from local browser triage.
Responsibilities: validate identity and suite status, enumerate open reality scope,
and emit structured JSON and one sanitized summary log for scheduled connector.
Non-responsibilities: networking, issue writes, deployment, world acceptance.
Layer/ownership: engineering evidence; reads immutable artifacts and requirement
register; owns only repair-handoff/handoff.json.
Depends on: Python stdlib, smoke_suites.py, smoke_triage.py triage contract,
.aistudio/knowledge/project_engineering_reference/artifacts/reality-acceptance.json.
Consumers: .gitlab/ci/handoff.yml; tests/browser/test_gitlab_handoff.py;
GitLab repair automation and durable issue #1.
Contracts: only exact verified SHA local reports; malformed/missing/duplicate
evidence is BLOCKED; stable case keys; no inferred results or auto-close.
Units: Git SHA, pipeline/job identifiers and suite/case names; no coordinates.
Determinism/lifecycle: sorted evidence, no network, one output per pipeline.
Failure: incomplete/invalid evidence recorded; malformed requirement register fails.
Tests: tests/browser/test_gitlab_handoff.py.
Knowledge: continuous-repair-loop.md, operations.md, docs/browser-smoke.md.
Status: implemented; first GitLab validation pending.
"""
import argparse
import json
import os
import re
from pathlib import Path
from smoke_suites import SUITES, required_cases

REQUIREMENTS = Path(".aistudio/knowledge/project_engineering_reference/artifacts/reality-acceptance.json")


def read_suite(path, sha, suite):
    """Accept only matching explicit triage and well-formed case items."""
    report = json.loads(path.read_text(encoding="utf-8"))
    if (report.get("target"), report.get("suite"), report.get("expected_commit"),
            report.get("verified_commit")) != ("local", suite, sha, sha):
        raise ValueError("Missing or mismatched release identity")
    status, items = report.get("status"), report.get("items")
    if status not in ("PASS", "FAIL", "BLOCKED") or not isinstance(items, list):
        raise ValueError("Invalid suite status or items")
    # A favorable status must not contradict observed required nonpasses.
    if status == "PASS" and items:
        raise ValueError("PASS contains nonpassing items")
    if status == "FAIL" and not any(isinstance(i, dict) and i.get("status") == "FAIL" for i in items):
        raise ValueError("FAIL without failing case")
    work = []
    seen = set()
    for item in items:
        # Unknown case IDs and malformed work items cannot enter the defect queue.
        if not isinstance(item, dict) or not isinstance(item.get("case"), str):
            raise ValueError("Malformed case item")
        case, state = item["case"], item.get("status")
        if state not in ("FAIL", "BLOCKED", "NOT VERIFIED"):
            raise ValueError("Unexpected case status")
        if state == "FAIL" and case in required_cases(suite) and case not in seen:
            work.append({"key": f"local:{suite}:{case}", "case": case})
            seen.add(case)
    return {"suite": suite, "status": status, "work_items": work,
            "artifact": str(path)}


def collect(root, sha, pipeline, requirements):
    """Keep independent suite outcomes and open reality scope; never infer deployment."""
    if not re.fullmatch(r"[0-9a-f]{40}", sha) or not str(pipeline).isdigit():
        raise ValueError("Invalid GitLab pipeline identity")
    if not isinstance(requirements, list) or not requirements:
        raise ValueError("Reality requirements missing")
    records = []
    for suite in SUITES:
        # A suite owns its exact artifact directory; no cross-suite fallback.
        path = root / suite / "triage.json"
        matches = sorted(root.rglob(f"{suite}/triage.json"))
        try:
            if matches != [path]:
                raise ValueError("Missing or duplicate suite evidence")
            records.append(read_suite(path, sha, suite))
        except (OSError, ValueError, TypeError, AttributeError) as exc:
            records.append({"suite": suite, "status": "BLOCKED", "work_items": [],
                            "detail": str(exc)})
    unresolved = [r["id"] for r in requirements if r.get("status") != "ACCEPTED"]
    return {"sha": sha, "pipeline": str(pipeline), "local_suites": records,
            "open_reality_requirements": unresolved,
            "local_evidence": "PASS" if all(r["status"] == "PASS" for r in records) else "NOT VERIFIED",
            "deployed_evidence": "NOT EVALUATED", "owner_acceptance": "NOT VERIFIED"}


def main():
    """Write handoff before printing compact metadata; connector handles issue writes."""
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True)
    parser.add_argument("--output", required=True)
    args = parser.parse_args()
    requirements = json.loads(REQUIREMENTS.read_text(encoding="utf-8"))["requirements"]
    report = collect(Path(args.input), os.environ["CI_COMMIT_SHA"],
                     os.environ["CI_PIPELINE_ID"], requirements)
    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)
    (output / "handoff.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print("GITLAB_REPAIR_HANDOFF " + json.dumps(report), flush=True)


if __name__ == "__main__":
    main()
