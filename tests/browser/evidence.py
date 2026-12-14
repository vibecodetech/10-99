"""Collect bounded browser evidence and explicit per-case acceptance results.

File: tests/browser/evidence.py. Responsibility: evidence capture/reporting, not game control or deployment.
Layer engineering; state owned per run; depends on Python stdlib, Playwright page contract.
Consumers run_smoke.py and smoke_triage.py (report.json). Units: seconds, exact Git SHA.
No source mutation or game injection; preserve incomplete evidence. Tests: test_smoke_triage.py.
Knowledge: docs/browser-smoke.md, engineering operations; status: validation pending.
No production code injection, credentials, or external geographical acquisition.
Depends also on spawn_diagnostics.py; emit at most 64 allowlisted phase records
per run for startup triage. R197 construction_diagnostics.py adds a separate
64-record allowlist for destination CPU phases, not actor acceptance. Raw console
remains in existing private artifact; tests test_construction_diagnostics.py.
"""
import json
import os
import time
from pathlib import Path
from urllib.parse import urlsplit
from spawn_diagnostics import parse_spawn_phase
from construction_diagnostics import parse_construction_profile

class NotVerified(Exception):
    """Required evidence or capability was unavailable."""

class Evidence:
    def __init__(self, output, url):
        self.root = Path(output)
        self.root.mkdir(parents=True, exist_ok=True)
        self.origin = urlsplit(url).netloc
        self.report = {"url": url, "expected_commit": os.environ.get("SMOKE_EXPECTED_COMMIT", ""), "suite": os.environ.get("SMOKE_SUITE","all"), "target": os.environ.get("SMOKE_TARGET","manual"), "cases": [], "events": [], "event_count": 0,
                       "external_requests": [], "page_errors": [],
                       "world_http_errors": [], "release": None}
        self.page = None
        self.spawn_phase_count = 0
        self.construction_profile_count = 0
        self.started = time.monotonic()
        self.save()  # Preserve run identity even if browser startup is interrupted.

    def event(self, kind, **data):
        self.report["event_count"] += 1
        if len(self.report["events"]) < 2000:
            self.report["events"].append({"kind": kind, **data})

    def bind(self, page):
        self.page = page
        def console_message(msg):
            # Preserve the existing artifact; publish only typed timing fields.
            self.event("console", level=msg.type, text=msg.text[:2000])
            if self.spawn_phase_count < 64:
                phase = parse_spawn_phase(msg.text)
                if phase is not None:
                    self.spawn_phase_count += 1
                    print("SMOKE_SPAWN_PHASE " + json.dumps(phase), flush=True)
            # CPU timing has its own bound and never changes case acceptance.
            if self.construction_profile_count < 64:
                profile = parse_construction_profile(msg.text)
                if profile is not None:
                    self.construction_profile_count += 1
                    print("SMOKE_CHUNK_CONSTRUCTION_PROFILE " + json.dumps(profile), flush=True)
        page.on("console", console_message)
        def page_error(error):
            self.report["page_errors"].append(str(error)[:2000])
        page.on("pageerror", page_error)
        def request(req):
            parsed = urlsplit(req.url)
            if parsed.scheme in ("http", "https") and parsed.netloc != self.origin:
                entry = {"origin": parsed.netloc, "path": parsed.path, "type": req.resource_type}
                if len(self.report["external_requests"]) < 500:
                    self.report["external_requests"].append(entry)
        page.on("request", request)
        def response(res):
            if res.status >= 400:
                self.event("http_error", url=res.url, status=res.status)
                if urlsplit(res.url).netloc == self.origin and "/narco-world/" in urlsplit(res.url).path:
                    self.report["world_http_errors"].append({"url": res.url, "status": res.status})
        page.on("response", response)
        page.on("requestfailed", lambda req: self.event("request_failed", url=req.url, error=req.failure))

    def screenshot(self, name):
        if not self.page or self.page.is_closed():
            return
        try:
            self.page.screenshot(path=str(self.root / (name + ".png")), timeout=15000)
        except Exception as exc:
            self.event("screenshot_error", name=name, error=str(exc)[:500])

    def case(self, name, fn, required=True, capture=True):
        start = time.monotonic()
        # Relative wall-clock timeline; video begins after release preflight.
        started_seconds = round(start-self.started, 2)
        # Durable checkpoint exposes interrupted cases, never converts them to PASS.
        self.report['active_case'] = name
        self.save()
        status, detail = "PASS", None
        try:
            detail = fn()
        except NotVerified as exc:
            status, detail = "NOT VERIFIED", str(exc)
        except Exception as exc:
            status, detail = "FAIL", str(exc)
        result = {"name": name, "status": status, "required": required,
                  "detail": detail, "started_seconds": started_seconds, "elapsed_seconds": round(time.monotonic()-start, 2)}
        self.report["cases"].append(result)
        self.report['active_case'] = None
        print("SMOKE_CASE " + json.dumps(result, ensure_ascii=True), flush=True)
        if capture:
            self.screenshot(name)
        self.save()
        return status == "PASS"

    def save(self):
        (self.root / "report.json").write_text(json.dumps(self.report, indent=2), encoding="utf-8")

    def finish(self, required_cases):
        # Explicit missing-case records prevent partial coverage from being accepted.
        observed = {c["name"] for c in self.report["cases"]}
        for name in required_cases:
            if name not in observed:
                self.report["cases"].append({"name":name,"status":"NOT VERIFIED","required":True,"detail":"Required case not reached"})
        self.save()
        counts = {s: sum(c["status"] == s for c in self.report["cases"])
                  for s in ("PASS", "FAIL", "NOT VERIFIED")}
        lines = ["# 10-99 deployed browser smoke", "",
                 "Release: " + str(self.report["release"]), "",
                 " | ".join(f"{k}: {v}" for k,v in counts.items()), "",
                 "| Case | Result | Required |", "|---|---|---|"]
        lines += [f"| {c['name']} | {c['status']} | {c['required']} |" for c in self.report["cases"]]
        summary = "\n".join(lines) + "\n"
        (self.root / "summary.md").write_text(summary, encoding="utf-8")
        if os.environ.get("GITHUB_STEP_SUMMARY"):
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as file:
                file.write(summary)
        print("SMOKE_TOTAL " + json.dumps(counts), flush=True)
        return 1 if any(c["status"] == "FAIL" or
                        (c["required"] and c["status"] != "PASS")
                        for c in self.report["cases"]) else 0
