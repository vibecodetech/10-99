# Browser smoke — canonical development policy

**Current authority:** [continuation handoff](../.aistudio/knowledge/project_engineering_reference/artifacts/continuation-state.md) and [R154 cutover audit](../.aistudio/knowledge/project_engineering_reference/artifacts/r154-hosting-audit.md). Sole target https://10-99.10-99.workers.dev/; exact release identity /release.json must be checked separately from build success. Cloudflare tracks engineering/smoke-remediation, npm run build:pages, npx wrangler deploy --assets ./dist --name 10-99. Exact primary build/deployment and owner title/manifest verified; Workers Builds previews and workers.dev preview/version URLs disabled. External negative routing probe remains unverified. Preserve previous Worker versions for rollback, not separate live previews. No GitHub Actions/GitLab CI, main merge or physical acceptance implied. The following original records are historical; do not execute superseded procedures.

# Browser smoke — current policy and historical GitLab execution (2026-11-28)

**Current checkpoint:** [R127 continuation state](../.aistudio/knowledge/project_engineering_reference/artifacts/continuation-state.md) controls current status, open gates, source authority and next-task order. Earlier dated evidence is historical; do not treat prior validation as fresh R127 evidence.

## R114 active policy — legacy web smoke versus native validation

GitHub is sole engineering source, Cloudflare builds the legacy preview; do not run GitHub Actions or GitLab CI. Browser smoke remains required for the legacy build and is not native FP64 certification. Native tests: `python scripts/testRenderer64.py`, `CXX=clang++ python scripts/testRenderer64.py`, and `python scripts/testRenderer64.py --sanitize`. Actual native desktop/GPU/owner smoke is NOT VERIFIED, no playable native app. All older execution procedures below are retained only as historical evidence. See [native ADR](../.aistudio/knowledge/project_engineering_reference/artifacts/native-renderer64.md) and [operations](../.aistudio/knowledge/project_engineering_reference/artifacts/operations.md).

Use GitLab project 89599650 protected main. .gitlab/ci/browser.yml runs local core/flight/world matrix against exact `production_build` artifact; manual deployed jobs enforce `CI_COMMIT_SHA` via release.json, and remain NOT VERIFIED until run. scripts/ci/runBrowserSmoke.sh prepares physical fixture exports, starts loopback server, preserves original smoke exit status, generates triage and video index. Artifacts expire after 30 days; each path includes target/suite. GitHub issue publishing and notification scripts are historical only, not executed by GitLab CI. GitLab coordination issue #1 and case work items #2–12 seeded from exact-SHA triage. .gitlab/ci/handoff.yml and tests/browser/gitlab_handoff.py emit local work keys; scheduled connector publishes deduplicated issues and notes. First automated handoff run pending; read actual job logs and evidence. Historical text below is provenance, not an operational instruction. No player thresholds or required cases changed.

---

# 10-99 automated deployed browser smoke testing

The existing engineering/smoke-remediation branch triggers a separate GitHub Actions workflow on pushes. No alternate branch, Cloudflare token or game modification is required. The workflow installs pinned Playwright and its Chromium, runs on Ubuntu 24.04 for compatibility with the pinned browser and uses SwiftShader software WebGL, waits up to ten minutes for the exact commit in the public /release.json, then drives the actual deployed application via visible UI. A new push cancels superseded runs.

Results are in the Actions workflow summary, SMOKE_CASE log records, and a seven-day artifact containing JSON, screenshots, video and a Playwright trace. A required unavailable measurement is NOT VERIFIED and makes the workflow unsuccessful; a test failure is not silently counted as a pass. The workflow does not block an already-published Cloudflare release; the existing engineering build gates still operate independently. Manual dispatch is supported by the workflow definition, but GitHub may require the workflow to exist on the default branch before exposing its Run workflow button.

Coverage: deployed commit, software WebGL, startup, cold Swing Bridge spawn, live diagnostics and local mesh verifier, observable walking/sprinting/jumping, camera switching, Atlas search, named benchmark visits, North Front Street and offshore coordinate attempts, free-flight, network and exception observation, explicit WebGL-disabled recovery. The live HUD rounds positions to four decimal places; spawn checks use a 12 m approximate tolerance for the cold Swing Bridge test and 25 m for other locations and cannot prove centimetre accuracy. The in-game verifier is observed rather than replaced. The test captures diagnostic observations at locations, not proof of surveyed geography or all road/barrier/ceiling collisions. Offshore spawn may legitimately use a dry fallback; that outcome is evidence, not confirmed swimming. Hardware performance and exact dimensions remain outside coverage. No direct runtime code injection or production bundle rewriting is used.

For a local run with Python 3.12:
```sh
python -m pip install -r tests/browser/requirements.txt
python -m playwright install --with-deps chromium
python tests/browser/run_smoke.py
```
Set SMOKE_EXPECTED_COMMIT to enforce a specific deployed commit locally.

## 2026-11-27 follow-up
The title/HUD/developer panels are opacity-animated. Tests now check the actual playing state and drawer classes, not bounding-box visibility. Exact read-only HUD telemetry provides metre-scale spawn/motion observations without game control injection. The local build path produced title, WebGL and disabled-WebGL recovery evidence; public endpoint 403 remains unresolved. The current changes require fresh browser execution.


## Continuous repair loop (2026-11-28)
For every engineering SHA, retain exact release identity and independent local/deployed smoke. Existing Playwright recording, screenshots, trace, logs and HUD telemetry are retained for 30 days. evidence.py saves a pre-case checkpoint; smoke_triage.py emits triage.json and a SMOKE_TRIAGE log line after ordinary failure or success. Missing report, wrong release and interrupted required coverage are BLOCKED. Cancellation/runner loss can still prevent artifact upload; inspect actual jobs and never infer evidence. The triage is advisory, not a replacement for the required smoke exit status. Unit tests in test_smoke_triage.py run on each triage step. Repair agent reads actual CI and triage, reproduces, adds regression, commits a bounded fix and retests; it must not push unchanged code, bypass Cloudflare access controls or weaken tests. Owner acceptance remains separate. See canonical continuous-repair-loop.md.


## 2026-11-28 independent suites and defect queue (v0.1.15-alpha)
Each push creates local/deployed × core/flight/world jobs, no fail-fast. Same SHA/suite manifests gate missing cases. Atlas uses exact source/inspector coordinates and real pointer clicks; timeout is 60 s to accommodate observed 22.58 s maximum software frame, not a hardware performance acceptance threshold. Flight isolated from Atlas state. World routes exported from existing production-footprint flat fixture geometry tests; actual browser tests require sidewalk-road-sidewalk and doorway entry/exit using ordinary crouch/WASD with observed heading and no intermediate teleport. No route is NOT VERIFIED. Paint appearance, wall negative live route, stairs and elevator remain open; geometry negative controls retained. video_evidence.py writes contact sheets and index (not visual approval); report case times are relative to run start, not video time. Repair queue files exact-SHA FAIL scenarios as deduplicated open issues, leaves environmental blockers in triage, never closes defects automatically. Job token has issues write only in queue job. Repo issues permission and first execution pending. Artifact retrieval demonstrated for historical run 46115154302 artifact 15251572455: WebM 624.12 s, 960×600, trace and 25 PNGs; sampled frames and trace confirm actual UI, 26 PASS/5 FAIL. New exact-SHA evidence pending.


## Continuous handoff
The final repair-handoff job always runs after suite and repair-queue jobs unless the workflow is cancelled. It emits handoff.json and posts a run/attempt-keyed comment to one durable engineering coordination issue. Missing artifacts stay blocked; successful smoke never accepts incomplete world scope. The repair automation polls handoff and original CI/recording evidence. GitHub issue events are not a configured direct ChatGPT invocation; event connector discovery unavailable, direct wake not verified. See canonical continuous-repair-loop.md and reality-acceptance.json. No secret or unauthenticated webhook configured.


## Separate startup action and physical destination gates (v0.1.18-alpha)
Run 46119580237: all six 30 s Enter World click cases FAIL, even though local world artifact 15253610442 screenshot shows actual player at Swing Bridge v0.1.17-alpha. Distinguish input responsiveness from physical arrival: 04b_startup_input_latency is independently required and retains the 30 s pointer click limit; 04_cold_swing_bridge_spawn separately requires actual playing mode, hidden title, exact engine telemetry player mode and within 1 m target. No duplicate click or synthetic player movement. If action fails but destination genuinely arrives, continue core/flight/world cases to gather evidence; the suite still fails the input gate. Missing/late spawn stays FAIL; required coverage never relaxed. New exact-SHA tests pending.

### Candidate cold startup phase evidence
For v0.1.37 issue #13, SPAWN_PREPARATION_PHASE records distinguish reserve/load, synchronous construction start/end, deadline/unavailable/exception and supersession. tests/browser/spawn_diagnostics.py allowlists enum and integer fields; evidence.py prints at most 64 SMOKE_SPAWN_PHASE records per job, never raw arbitrary console strings. Private full report artifacts remain unchanged. Tests/test_spawn_diagnostics.py (under tests/browser) runs before smoke; no input, playing-state or gameplay acceptance deadline changes. Phase timings indicate where preparation spends time, not proof of player entry or a complete profiler.
