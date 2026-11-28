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
