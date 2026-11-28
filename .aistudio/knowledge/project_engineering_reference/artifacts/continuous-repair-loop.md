# 10-99 continuous reality-first development and smoke repair loop

Status: workflow/triage implemented pending CI; automated coding and visual acceptance not verified.
[Operations](operations.md) · [Validation](validation.md) · [World reconstruction](world-reconstruction.md) · [Recording defects](recording-audit-register.md) · [Browser harness](../../../../docs/browser-smoke.md)

## Scope and sequence

All Earth, not only Belize. Preserve L1, construct persistent L2, stream L3. Each iteration resolves latest branch SHA, reads backlog and knowledge, inspects exact-SHA engineering and browser outcomes, triages evidence and selects one coherent repair or implementation slice. If required CI still running, do not supersede it unless explicitly justified. Reproduce failure using actual logs or evidence; distinguish product, harness, deployment, source-data and runner defects. Add positive and negative regression fixtures. Implement modular repair, maintain headers/comments/maps/knowledge, verify baseline lease, commit, rerun exact-SHA workflows, inspect results. Repeat on evidence-backed failure; no blind retry, arbitrary scaling, test weakening, or invented progress. On unavailable evidence, record BLOCKED and seek owner evidence or perform an independent local test. Stop/escalate destructive or major architectural changes, access restrictions, repeated same root cause without new evidence. Do not deploy by bypassing hosting controls.

## Ordered backlog (not completion claims)

| ID | Scope | Acceptance |
|---|---|---|
| LOOP-01 | Resolve existing regression and browser blockers | Exact-SHA type/unit/world/geometry/build and separate local/deployed smoke |
| WORLD-01 | Planet-wide at-grade intersections, sidewalks, paint and drainage | Correct ownership, mesh/support parity, road/footway/bridge negative fixtures, cross-chunk continuity |
| WORLD-02 | Source reconciliation and real-size architectural envelopes | Independent measured dimensions and evidence grades; no global scale multiplier |
| BUILD-01 | General interior architecture and traversable thresholds | Real openings, walls/floors/ceilings, terrain approach, positive/negative player probes |
| BUILD-02 | Multi-floor slabs, stairs/landings, elevation-aware collision | Ordinary keyboard ascent/descent, no phantom support or fall-through |
| BUILD-03 | Rooms, corridors, interactive doors, windows and access | Interior route connectivity, state transitions, collision parity |
| BUILD-04 | Functional elevators and vertical circulation | Cabin/shaft/doors/floor selection, interlocks, movement and recovery |
| BUILD-05 | Permanent L2 architecture and interior streaming | Stable IDs, provenance, versioning, eviction cannot delete assets, bounded GPU/RAM |
| BUILD-06 | Individual facade/interior materials, furnishings, utilities | Reference evidence, building-specific dimensions, reproducible owner comparison |
| PERF-01 | Actual hardware and software browser stability | Record renderer, frame times, memory, streaming, cold/warm sessions |
| ACCEPT-01 | Owner visual and physical acceptance of each scoped feature | Actual recording and reproducible coordinates; no generic proxy accepted as final |

Backlog is open; prioritize new failures over advancing dependent features. Existing recording register remains canonical for earlier defects; link new findings rather than duplicating them. Generic procedural fixtures do not establish actual property accuracy.

## Evidence and acceptance

.github/workflows/browser-smoke.yml triggers on each engineering push; run_smoke.py drives actual UI with player and developer cases; evidence.py writes checkpoints, screenshots, trace, video and JSON; smoke_triage.py summarizes failures and missing evidence. Use job logs and artifact IDs; identify exact SHA and run attempt, URL, version, renderer, route and coordinates, expected versus actual, video timestamps if accessible. Preserve original artifacts, no fabricated observations. CI is not a visual oracle. Public 403 is BLOCKED, not proof of game failure or authorization to evade access. A local PASS does not prove deployment.

Accept only actual successful required gates, exact deployed identity, and owner gameplay/visual approval where applicable. No unbounded self-triggered retry. At most one coherent commit per scheduled repair iteration; subsequent commits trigger fresh CI, next iteration inspects results. When no actionable defect or safe next slice exists, record no change. A task may be blocked by connector permissions, execution runtime or unavailable evidence. The hourly report remains separate and must accurately state current observed status.


## v0.1.15-alpha execution slice
Implemented pending validation: [suite contract](../../../../tests/browser/smoke_suites.py), [route scenarios](../../../../tests/browser/world_route_smoke.py), [video index](../../../../tests/browser/video_evidence.py), [issue bridge](../../../../tests/browser/publish_smoke_issues.py), [workflow](../../../../.github/workflows/browser-smoke.yml). Six isolated environment/suite jobs; older running workflow uses separate concurrency group. Evidence retrieval verified for historical v0.1.13-alpha run 46115154302 (artifact 15251572455): 624.12 s actual video, screenshots, trace, 26 PASS and 5 FAIL. Four Atlas spawn click failures and one flight initial teleport click timeout, max observed frame 22582.3 ms; one sampled Atlas frame has unexpected Sibun River card. Root cause not proven; exact UI selection checks and bounded timeouts added, not forced clicks. Public 403 error 1010 can arise from urllib client identification; documented supported correction added, fresh verification required. Source/geometry fixture exports are not actual survey or live terrain; strict actual player support tests added, stairs/elevator still planned. Issue queue is not an autonomous coding agent; it produces reproducible case tasks and retains open status. Repair automation reads current suite evidence and issues, implements bounded fixes, new push reruns same suites. No auto-close or claim of full acceptance.


## Owner clarification and event handoff (2026-11-28)
The [reality acceptance register](reality-acceptance.json) is normative open scope, not a completion denominator. Owner reports only Princess Hotel accessible, empty ground hall, fake upper levels, no stairs or elevators; this is owner evidence, corroborated by the known single-hall/solid-upper implementation, not an exhaustive audit of every building. Every building worldwide must eventually be inhabitable and individually match evidence; do not label any generic shell or facade-only storey accepted. Research actual annex/tower geometry, plans, room use, finishes, stairs, elevator locations and service systems where obtainable; distinguish measured, inferred and unknown. Publicly inaccessible or unverified actual interiors remain explicitly provisional. Do not invent exact floor plan or elevator positions. Existing BUILD-01–06 remain open; a green doorway test proves only doorway traversal, not complete building.

GitHub [browser-smoke.yml](../../../../.github/workflows/browser-smoke.yml) now schedules repair-handoff after six suites and repair-queue, regardless of ordinary failures. [repair_handoff.py](../../../../tests/browser/repair_handoff.py) creates a six-slot exact-run handoff JSON with missing/invalid evidence explicit, open reality requirements, and a stable issue with idempotent run/attempt comments. [test_repair_handoff.py](../../../../tests/browser/test_repair_handoff.py) covers missing and stale evidence and green smoke not closing reality requirements. Artifact upload precedes issue notification. Cancellation/runner loss may prevent handoff; scheduled agent must inspect run state independently. GitHub issue/comment event is durable and visible to subscribed users, but no authenticated inbound ChatGPT event endpoint is configured or verified; direct event wake BLOCKED. Existing hourly repair automation polls GitHub and consumes unprocessed handoffs, checks exact current SHA, avoids overlap, advances one coherent change; commits trigger next tests immediately. If all smoke passes, advance open reality requirements rather than idle. No unchanged-code retries, false closure, new duplicate timer, or claimed nonstop assistant execution. Direct wake requires a supported authorized inbound event integration; do not invent webhook URL or misuse API tokens.


## Owner issue #1 repair slice, v0.1.16-alpha
Read [recording register](recording-audit-register.md), [reconstruction evidence](world-reconstruction.md) and [issue #1](https://github.com/vibecodetech/10-99/issues/1). First bounded implementation corrects proven bad fallback coast, adds source ownership/real DEM probes and conservative floor grade correction. Inspect COAST_BUILDING and COAST_BUILDING_DEM logs and exact current local/deployed recordings. Do not close any owner item on automated doorway success. Next investigate terrain/foundation and parent-part source tags, actual tower/annex division, generic accessible stepped approaches, physical slabs/rooms/stairs/elevators, actual waterway widths and site details. Retain separate outstanding Atlas spawn and developer drawer responsiveness defects. No changed raw data, no broad scale or fill. All reality acceptance requirements remain open.


## v0.1.18-alpha continuation priority
Exact v0.1.17 91c06b57 engineering/knowledge PASS, all six browser startup click cases FAIL even after exact deployment publication; local world artifact 15253610442 screenshot confirms actual spawned player, trace timeout. Repair batch current pose and destination lease/async preparation; retain 30 s required latency and separate strict actual spawn; no weakened suite. Next check exact v0.1.18 engineering, knowledge, all browser jobs and repair-handoff, public release SHA and observed startup/frame timings, door cycle and real hotel floor support. Continue prior owner issue #1 MS02/MS1128 and all global acceptance requirements. Do not conflate delivery, runtime and owner acceptance. No completed world claim or direct agent callback.


## v0.1.19 continuation
v0.1.18 completed run 46120234356 verified deployed identity and two flight suites PASS, four core/world suites FAIL. Local core artifact 15253913319 actual trace shows three explicit destination infrastructure load failures; next investigate per-ID admission, pending, cooldown and deadline rather than asserting unexplained spawn failure. Both hotel entry and door cycle stop outside, require actual full-neighborhood DEM/contact probes. v0.1.19 corrects independently identified shared roof support/concave fan and inspector WGS84 source extents; no survey, no full architecture or owner acceptance. Owner global mandate and 011701 recording findings in reality-acceptance.json and recording-audit-register.md. Recheck exact SHA CI/deployment/recordings and advance one safe repair. Preserve all unresolved issues.


## v0.1.20 continuation
v0.1.19 f8b126e0 engineering/knowledge PASS; smoke 46122312010 failed, deployed exact identity PASS. Queue recorded 10 failures: Manuel Esquivel/Belmopan both cores, local lighthouse, local flight drawer, hotel doorway and cycle both worlds. Offshore local core now PASS; do not treat earlier failure as current. Destination gate had a concrete latency defect: Promise.all waited for every load even after a required load returned false. Fail fast and emit SPAWN_PREPARATION_FAILURE with failedId/pendingIds/deadline; test failed plus hung load, no late construction. Next inspect exact-SHA diagnostics, chunk cache admission/cooldown/network and actual hotel threshold. No source edits, no weakened smoke, all owner findings remain OPEN.


## v0.1.21 deferred verified chunk mirror
v0.1.20 exact SHA 4161fd4a, run 46125938663 attempt 1: engineering/knowledge PASS, deployed identity verified; core local 25/4/1, deployed 28/2/0; flight 11/0/0 each; world 10/2/0 each; queue 10 issues. Local core trace artifact 15256296206: deadline pending bz_r82_c42, bz_r78_c28/c29, bz_r90_c60. Pack HTTP 200 in 17–34 ms; exact stalled internal stage not established. Hotel threshold/cycle still fail in both worlds. Optional IndexedDB write was awaited before verified RAM publication; v0.1.21 defers serialization and mirror write behind a task boundary, checks generation before starting, logs mirror failure without rejecting RAM. This removes a proven critical-path dependency, not proof of deadline root cause. No source or acceptance changes; exact-SHA smoke pending.

