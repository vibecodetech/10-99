"""File: tests/browser/repair_handoff.py — durable exact-run engineering handoff.
Engineering layer; reads triage artifacts and reality-acceptance.json, writes handoff JSON
and a stable GitHub issue comment. Depends on smoke_suites.py and publish_smoke_issues.py API.
Consumer .github/workflows/browser-smoke.yml. No source mutation, external callback, auto-close,
secret logging or visual acceptance. Units: Git SHA, run ID, attempt, suite/case IDs.
Missing/mismatched evidence is BLOCKED; even a green smoke cannot close open reality requirements.
Knowledge continuous-repair-loop.md, docs/browser-smoke.md; status: CI pending.
"""
import argparse
import json
import os
from pathlib import Path
from publish_smoke_issues import api, open_issues
from smoke_suites import SUITES

MARKER = "<!-- 10-99-repair-handoff-v1 -->"
REQUIREMENTS = Path(".aistudio/knowledge/project_engineering_reference/artifacts/reality-acceptance.json")
TARGETS = ("local", "deployed")

def collect(root, sha, requirements, smoke_result, queue_result):
    """Keep each target/suite separate; missing or invalid evidence is explicit."""
    records={}
    for path in sorted(root.rglob("triage.json")):
        try:
            report=json.loads(path.read_text(encoding="utf-8"))
            key=(report.get("target"),report.get("suite"))
            if key[0] not in TARGETS or key[1] not in SUITES:
                continue
            valid=report.get("expected_commit")==sha and report.get("verified_commit")==sha
            status=report.get("status") if valid else "BLOCKED"
            if status not in ("PASS","FAIL","BLOCKED"):
                status="BLOCKED"
            # Duplicate evidence is ambiguous, never choose a favorable result.
            if key in records:
                records[key]={"status":"BLOCKED","detail":"Duplicate suite evidence"}
                continue
            video=path.parent/"video-index.json"
            video_status="NOT VERIFIED"
            if video.is_file():
                video_status=json.loads(video.read_text(encoding="utf-8")).get("status","NOT VERIFIED")
            records[key]={"status":status,"artifact":path.parent.name,"items":report.get("items",[]),
                          "recording_index":video_status,"verified_commit":report.get("verified_commit")}
        except (OSError,ValueError,TypeError,AttributeError):
            # The expected slot remains absent/blocked; malformed content is not success.
            continue
    suites=[{"target":t,"suite":s,**records.get((t,s),{"status":"BLOCKED","detail":"Required triage missing"})}
            for t in TARGETS for s in SUITES]
    unresolved=[r for r in requirements if r.get("status")!="ACCEPTED"]
    green=smoke_result=="success" and queue_result=="success" and all(
        s["status"]=="PASS" and s.get("recording_index")=="PASS" for s in suites)
    return {"sha":sha,"smoke_job":smoke_result,"issue_queue_job":queue_result,"suites":suites,
            "unresolved_reality_requirements":unresolved,
            "smoke_evidence_status":"PASS" if green else "NOT VERIFIED",
            "next_action":"REPAIR_OR_ADVANCE_OPEN_REQUIREMENT" if unresolved or not green else "REVIEW_REMAINING_WORLD_SCOPE",
            "world_completion":"NOT ESTABLISHED","direct_agent_callback":"NOT CONFIGURED"}

def post(handoff, link, run, attempt):
    """Append idempotent run evidence to a single open coordination issue."""
    issue=next((i for i in open_issues() if MARKER in (i.get("body") or "")),None)
    if issue is None:
        issue=api("POST","/issues",{"title":"[Engineering] Continuous repair handoff",
            "body":MARKER+"\nAppend-only exact-SHA workflow handoffs. This issue is an engineering coordination queue, not a claim of world acceptance. The repair task reads new run/attempt evidence and open requirements; no automatic closure."})
    marker=f"<!-- 10-99-handoff:{run}/{attempt} -->"
    page=1
    while True:
        batch=api("GET",f"/issues/{issue['number']}/comments?per_page=100&page={page}")
        if any(marker in (c.get("body") or "") for c in batch):
            print("REPAIR_HANDOFF_DUPLICATE",issue["number"],run,attempt)
            return
        if len(batch)<100:
            break
        page+=1
    lines=[marker,"Exact SHA: `"+handoff["sha"]+"`",f"Run/attempt: {run}/{attempt} — {link}",
           f"Smoke job: {handoff['smoke_job']}; issue queue: {handoff['issue_queue_job']}",
           "Evidence status: "+handoff["smoke_evidence_status"],
           "Next action: "+handoff["next_action"],"","| Target | Suite | Status | Recording index |","|---|---|---|---|"]
    lines.extend(f"| {s['target']} | {s['suite']} | {s['status']} | {s.get('recording_index','NOT VERIFIED')} |" for s in handoff["suites"])
    lines.extend(["","Open reality requirements: "+", ".join(r["id"] for r in handoff["unresolved_reality_requirements"]),
                  "Read handoff artifact, case issues, actual recordings and current branch; investigate, repair or advance one safe slice, then rerun. This is not an authenticated direct ChatGPT trigger."])
    api("POST",f"/issues/{issue['number']}/comments",{"body":"\n".join(lines)})
    print("REPAIR_HANDOFF_ISSUE",issue["number"],run,attempt)

def main():
    """Write handoff before notification, so issue permission failure preserves evidence."""
    parser=argparse.ArgumentParser()
    parser.add_argument("--input",required=True)
    parser.add_argument("--output",required=True)
    parser.add_argument("--notify",action="store_true")
    args=parser.parse_args()
    output=Path(args.output);output.mkdir(parents=True,exist_ok=True)
    run=os.environ["GITHUB_RUN_ID"];attempt=os.environ["GITHUB_RUN_ATTEMPT"]
    link="https://github.com/"+os.environ["GITHUB_REPOSITORY"]+"/actions/runs/"+run
    if args.notify:
        handoff=json.loads((output/"handoff.json").read_text(encoding="utf-8"))
        if handoff["sha"]!=os.environ["GITHUB_SHA"] or handoff["run"]!=run or handoff["attempt"]!=attempt:
            raise ValueError("Stale handoff identity")
        post(handoff,link,run,attempt)
        return
    requirements=json.loads(REQUIREMENTS.read_text(encoding="utf-8"))["requirements"]
    if not requirements:
        raise ValueError("Reality requirements missing")
    handoff=collect(Path(args.input),os.environ["GITHUB_SHA"],requirements,
                    os.environ["SMOKE_RESULT"],os.environ["QUEUE_RESULT"])
    handoff.update({"run":run,"attempt":attempt,"url":link})
    (output/"handoff.json").write_text(json.dumps(handoff,indent=2),encoding="utf-8")
    print("REPAIR_HANDOFF "+json.dumps({k:v for k,v in handoff.items() if k!="suites"}))

if __name__=="__main__":
    main()
