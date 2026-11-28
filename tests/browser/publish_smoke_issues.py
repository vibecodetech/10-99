"""File: tests/browser/publish_smoke_issues.py — bounded CI-to-issue bridge.
Engineering layer; reads triage artifacts, writes GitHub issues using job-scoped token.
Depends on stdlib, smoke_suites.py and GitHub REST issues contract.
Consumer: browser-smoke.yml repair-queue job. No code changes, secrets in output or auto-close.
Only exact-SHA FAIL cases with known scenario IDs are filed; environmental blockers are not game defects.
Stable target/suite/case key deduplicates open issues; serialized CI job prevents concurrent duplicates.
Knowledge docs/browser-smoke.md; status: validation pending.
"""
import json
import os
import sys
from pathlib import Path
from urllib.request import Request, urlopen
from smoke_suites import required_cases

def api(method,path,body=None):
    """Use GitHub's scoped job credential without printing headers or payloads."""
    request=Request("https://api.github.com/repos/"+os.environ["GITHUB_REPOSITORY"]+path,
                    data=None if body is None else json.dumps(body).encode(),method=method,
                    headers={"Authorization":"Bearer "+os.environ["GITHUB_TOKEN"],"Accept":"application/vnd.github+json","Content-Type":"application/json","User-Agent":"10-99-smoke-issue-publisher"})
    with urlopen(request,timeout=30) as response:
        return json.load(response)

def open_issues():
    """Paginate existing open issues, excluding pull requests."""
    page=1
    while True:
        batch=api("GET",f"/issues?state=open&per_page=100&page={page}")
        yield from (item for item in batch if "pull_request" not in item)
        if len(batch)<100:
            return
        page+=1

def failed_keys(report, sha):
    """Accept only failures from a known suite and exactly verified release."""
    target,suite=report.get("target"),report.get("suite")
    if target not in ("local","deployed") or suite not in ("core","flight","world"):
        return
    if report.get("verified_commit")!=sha or report.get("expected_commit")!=sha:
        return
    for item in report["items"]:
        case=item.get("case")
        if item.get("status")=="FAIL" and case in required_cases(suite):
            yield f"{target}/{suite}/{case}"

def main(root):
    """Publish only known failures, with stable marker and exact reproduction link."""
    sha=os.environ["GITHUB_SHA"]
    run=os.environ["GITHUB_RUN_ID"]
    attempt=os.environ["GITHUB_RUN_ATTEMPT"]
    link="https://github.com/"+os.environ["GITHUB_REPOSITORY"]+"/actions/runs/"+run
    existing=list(open_issues())
    observed=set()
    for path in sorted(root.rglob("triage.json")):
        report=json.loads(path.read_text(encoding="utf-8"))
        for key in failed_keys(report,sha):
            if key in observed:
                continue
            observed.add(key)
            marker=f"<!-- 10-99-smoke:{key} -->"
            run_marker=f"<!-- smoke-run:{run}/{attempt} -->"
            body=f"{marker}\n{run_marker}\nExact build: `{sha}`\nEnvironment/suite/scenario: `{key}`.\nObserved FAIL. Reproduce with the same scenario and inspect logs, JSON, video, trace and checkpoints: {link}.\nRoot cause not yet established. Preserve the original assertion; close only after a corrected exact-SHA retest and required acceptance."
            match=next((i for i in existing if marker in (i.get("body") or "")),None)
            if match:
                # Keep the original issue intact; add current evidence as a comment.
                # Rerunning this publisher can add another comment, not another issue.
                if run_marker not in (match.get("body") or ""):
                    api("POST",f"/issues/{match['number']}/comments",{"body":run_marker+"\nLatest observed failure: "+link+" · "+sha})
                print("SMOKE_ISSUE existing",match["number"],key)
            else:
                issue=api("POST","/issues",{"title":"[Smoke] "+key,"body":body})
                print("SMOKE_ISSUE created",issue["number"],key)
    print("SMOKE_ISSUE_TOTAL",len(observed))

if __name__=="__main__":
    main(Path(sys.argv[1]))
