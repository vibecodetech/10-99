"""File: tests/browser/smoke_triage.py — summarize exact-SHA smoke evidence.
Responsibilities: classify failures, missing evidence and interrupted cases, emit JSON/Markdown.
Non-responsibilities: source repairs, deployment, claiming visual acceptance.
Engineering layer; owns derived triage files; depends on Python stdlib and evidence.py report schema.
Consumers: browser-smoke.yml, test_smoke_triage.py, engineering repair automation.
Units: SHA, case status, relative artifact filenames. Deterministic given report; writes only output folder.
Contract: missing/invalid/mismatched evidence never passes. Does not alter smoke exit status.
Knowledge: docs/browser-smoke.md and engineering operations. Status: validation pending.
"""
import argparse
import json
from pathlib import Path
from smoke_suites import required_cases

def classify(report, expected, suite='all'):
    """Convert required nonpasses to work items; distinguish environmental blockers."""
    if not isinstance(report, dict) or not isinstance(report.get("cases"), list):
        return {"status": "BLOCKED", "items": [{"case": "evidence", "status": "BLOCKED", "detail": "Missing or invalid report"}]}
    cases = report["cases"]
    release = report.get("release") or {}
    items = []
    for case in cases:
        if not isinstance(case, dict):
            items.append({"case": "evidence", "status": "BLOCKED", "detail": "Malformed case"})
            continue
        status = case.get("status")
        if status == "PASS" or (status == "NOT VERIFIED" and not case.get("required", True)):
            continue
        items.append({"case": case.get("name", "unknown"), "status": status or "BLOCKED",
                      "detail": str(case.get("detail"))[:3000]})
    if report.get("suite") != suite:
        items.append({"case":"suite_identity","status":"BLOCKED","detail":"Report suite does not match requested suite"})
    if not expected or release.get("commit") != expected:
        items.append({"case": "release_identity", "status": "BLOCKED", "detail": "Exact release not verified"})
    if report.get("active_case"):
        items.append({"case": report["active_case"], "status": "BLOCKED", "detail": "Interrupted before result"})
    # Full required sequence must reach final network and recovery checks.
    # Startup-only results and interrupted runs must never look green.
    names = {c.get("name") for c in cases if isinstance(c, dict)}
    for name in required_cases(suite):
        if name not in names:
            items.append({"case": name, "status": "NOT VERIFIED", "detail": "Required coverage absent"})
    status = "FAIL" if any(i["status"] == "FAIL" for i in items) else "BLOCKED" if items else "PASS"
    return {"status": status, "items": items}

def main():
    """Read original evidence without mutation; publish a bounded work queue."""
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", required=True)
    parser.add_argument("--expected", required=True)
    parser.add_argument("--suite", choices=("core","flight","world","all"),required=True)
    args = parser.parse_args()
    root = Path(args.output)
    root.mkdir(parents=True, exist_ok=True)
    try:
        report = json.loads((root / "report.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        report = None
    result = classify(report, args.expected, args.suite)
    result["suite"] = args.suite
    result["target"] = (report or {}).get("target","unknown")
    result["verified_commit"] = ((report or {}).get("release") or {}).get("commit")
    result["expected_commit"] = args.expected
    result["artifacts"] = sorted(str(p.relative_to(root)) for p in root.rglob("*") if p.is_file())
    (root / "triage.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
    print("SMOKE_TRIAGE " + json.dumps(result), flush=True)

if __name__ == "__main__":
    main()
