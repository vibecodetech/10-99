# 10-99 continuous reality-first development and smoke repair loop

**Current checkpoint:** [R142 continuation state](continuation-state.md) controls current status, open gates, source authority and next-task order. Earlier dated evidence is historical; do not treat prior validation as fresh R142 evidence.

## R142 — scoped update

Exact prior candidate audited, defect reproduced/repaired, full local locked application and native validation passed; explicit release authorization and remote receipt gate. [Audit](r142-release-audit.md) · [Evidence](r142-release-evidence.txt).

## R141 — current scoped update

R141 reproduced prior admission gap and repaired at shared L2/L3 boundary; complete previous register preserved. No phase advancement, production publication or owner smoke. [Audit and tests](r141-asset-admission-audit.md).

## R140 — current scoped update

R140 scoped prior-task audit completed; strict precision and original source authorization still fail/block. Prior R139 explicit release did not complete; R140 remains separate and uncommitted. [Audit](r140-chunk-audit.md) · [Evidence](r140-chunk-evidence.txt) · [Full register](milestone-1-master-repair-register-r140.txt).

## R114 — current native binary64 migration contract

Audit exact prior candidate; reproduce and fix defects at the owning boundary; rerun native compiler/sanitizer/packet, strict precision, applicable legacy geometry/unit/world/build and real smoke tests separately. A strict FAIL blocks native compliance; legacy release can only be treated as explicitly noncompliant comparison build. Commit authorization remains separate. No future/background work claim. Read [native renderer ADR](native-renderer64.md), [precision audit](numeric-precision-audit.md), [terrain storage](native-terrain64.md) and [controlling roadmap](physical-world-roadmap.md). Earlier revision-specific evidence below remains historical; it does not describe a compliant native game.

## Historical execution policy — Cloudflare only (2026-11-29; source authority superseded)

Owner directed Cloudflare-only development execution. GitLab project 89599650 remains the private source repository, knowledge and defect tracker, not a CI runner. All future engineering builds, validation and deployment evidence must come from Cloudflare. Branch pushes trigger Workers Previews; protected main remains production, do not promote without applicable acceptance. Never launch, retry or depend on GitLab pipelines, or access GitHub. Historical GitLab CI definitions and evidence remain retained for provenance and possible migration; the engineering branch workflow rejects pipeline creation. Project-wide CI/CD toggle is still enabled at inspection and requires owner UI action (Settings > General > Visibility, project features, permissions > Repository > CI/CD off); the connector cannot edit project settings. No merge or production changes.

Exact prior candidate 1dc57e12f97b198323eb2ecc01438c88e8844bf5 v0.1.40-alpha: Cloudflare build e43dac79-648d-40cf-8568-6b537ec97248 succeeded, 51/51 geometry and release preflight PASS, preview https://cd28e070-10-99.10-99.workers.dev. GitLab pipeline 3128520677 (cd582c97) had eight ci_quota_exceeded jobs, none started. These are infrastructure failures, not source test failures. Cloudflare npm run build:pages retains typecheck, unit, world, geometry, build and release preflight. Migration byte-audit, knowledge generation, browser smoke and handoff migration to Cloudflare remain outstanding; do not claim those gates passed or remove their acceptance requirements. Retain all ten stages and 15 Stage 1 milestones, all defect records, draft MR !1, issue #13/#14; production v0.1.36 unchanged. Cloudflare Browser Run compatibility and costs not verified. No billing changes or credentials. This policy supersedes conflicting historical execution instructions below.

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



## 2026-11-28 exact-SHA v0.1.21 route failure checkpoint
Run 46131198525 attempt 1, SHA 817b1fcd6f8163283929518616a805a89303bf61: engineering/knowledge PASS; deployed identity verified; local core 27/3/0, deployed core 29/1/0, flight 11/0/0 each, world 10/2/0 each, queue eight. Manuel Esquivel and Belmopan cases no longer fail in this run; no global acceptance. Core HUD locator timeouts at Belcan, Princess Margaret Drive and lighthouse; game main-thread/software-renderer versus harness cause unresolved. Hotel entry and door cycle fail both targets near longitude -88.188373 at 1.675 m ASL. Local world artifact 15258695175 report, route fixture, screenshot 27 and video index inspected: player visible at provisional threshold beside facade; outside terrain 1.40 m, last sample 1.675 m; fixture explicitly flat-ground/live-terrain unverified. Nearest Building inspector is not collider identity. Video index NOT VERIFIED (ffprobe unavailable in CI); no video acceptance. New route_failure_evidence.py captures unexpected timeout screenshot, last telemetry, actual live diagnostics and capture errors without replacing original failure; expected closed-door negative control excluded. No geometry/source/acceptance changes. Next identify actual blocking collider and threshold elevation using full-neighborhood DEM/contact probes. All MS02/MS1128/011701 requirements remain OPEN.


## Exact revision 7a63b231 — hotel contact evidence continuation
Run 46135227326 attempt 1: engineering/knowledge PASS; local core 28/2, deployed core 29/1, local flight 10/1, deployed flight 11/0, both world 10/2; exact deployed identity verified. Local world artifact 15259083276 report route_failures: both failures stand on BUILDING_ENTRY, named Ramada by Wyndham Princess provisional entry steps, support 1.6747 m ASL. No structural terrain frontier failure; nearest-building inspector shows unrelated retail 42.6–42.7 m away and cannot identify a blocker. Software frame maximum 35.75 s local, 47.91 s deployed. Belcan HUD timeouts and local flight click timeout remain performance/harness/game unresolved; hotel shared construction/contact candidate, exact collider unproven. New bounded historical contact evidence records actual resolving chunk, kind, building ID/name or generic barrier, position, foot and collider vertical interval, exposed in developer diagnostics and existing route failure checkpoint. It is historical and may be stale; barriers lack source IDs. No geometry, acceptance or release version change. Next inspect exact-SHA route checkpoint and implement shared repair with full-neighborhood DEM regression. All owner MS1128/MS02/011701 and reality requirements OPEN.


## 2026-11-28 — graded masonry sill contact repair (unreleased)
Exact b11255f6 run 46139925247: engineering/knowledge PASS; core 30/0 both, local flight 10/1, deployed flight 11/0, world 10/2 both; deployed identity verified. Local world artifact 15261643065 checkpoints report building_wall barrier chunk bz_r90_c58, foot 1.672 m, base 1.662 m, top 1.812 m. This matches the 150 mm below-floor sill emitted by buildingInteriorShell.ts; historical contact does not prove exclusive obstruction. Capsule clearance 0.14 m falls about 3 mm short on a ~0.143 m final tread. Bound near-tangent tolerance to 5 mm for building_wall barriers <=151 mm; lower sill and closed leaf remain blocking. tests/building-openings.ts adds positive/negative controls. No source/terrain changes. New CI, full-neighborhood DEM traversal and owner acceptance pending; all MS1128/MS02/011701 and global requirements OPEN. Local flight click timeout unresolved.
\n\n### 2026-11-28 — storey planning prerequisite\nBUILD-02 prerequisite: explicit evidence-constrained storey elevation validator added; no runtime floors, stairs or traversal yet. Baseline 5fdbeaf: core 29/1 local, 28/2 deployed; world 12/0 and flight 11/0 both. HUD timeouts unresolved.\n

## v0.1.22-alpha — oldest-first Issue #1 repair
Owner requires all open GitHub defect issues in oldest-created order, # number tie-breaker; #9 coordination stays open. Oldest issue #1 BUILD-02 physical upper floors. Latest 7e750c4 run 46154810885 completed engineering/knowledge PASS, deployed core 30/0, local core 29/1, world 12/0 both, flight 11/0 both. Issue #26 local Princess Margaret Drive HUD timeout evidence artifact 15267108729; no relaxation. Implement actual shared two-level slab/stair/window/overhead collision and truthful constructed count, strictly source/evidence-gated; legacy city pack has no explicit level provenance, hotel remains excluded. Exact-SHA engineering/browser and real building activation pending. Keep all owner findings and issue #1 OPEN; next resolve source part/level evidence, actual foundations and validate physical stairs in actual player mode, then next oldest actionable defect (or documented blocker/prerequisite). Do not claim 11/11, broad world acceptance or repaired #26.

## v0.1.23 — owner MS03
Oldest issue #1. New owner recording 091647 v0.1.22 shows actual entry, duplicate ground exterior facade, unfinished rooms/upper floors, generic site and road transitions. Preserve prior active CI f5467234, engineering/knowledge PASS. Exact archived compound differentiated into provisional lower podium and supported upper masses, shared bounded dry foundation gap skirt. All MS03 and earlier owner acceptance OPEN. Next exact CI/deployment and actual neighborhood inspection, real source parts, terrain/foundation, rooms/upper circulation, road/site. No closure on geometry pass.

### v0.1.24-alpha — bounded Issue #1 iteration
Baseline b9ca70aa6f8980861eb45afb3b0e68ae65197621 engineering and knowledge CI PASS (46159553089, 46159553104). Isolated hotel max terrain penetration .742708 m. Implemented conditional grade correction via existing physical approach and single-shell ceiling collision. Tests added; local full validation NOT RUN; CI and deployment pending. Actual compound grade and all MS03 visual/room/elevator acceptance remain OPEN. Preserve source and owner smoke requirements.

### v0.1.25-alpha — owner MS04
Baseline c2bbecb engineering/knowledge CI PASS (46159831787, 46159831830); browser in progress at inspection. Multi-storey stack and concave roof closure implementation, tests/knowledge/release updated. Full local validation BLOCKED by network/dependencies; remote CI pending. Actual legacy activation, hotel compound, interior grade, roof profile, room layout and elevators remain OPEN.

### v0.1.26-alpha — architectural integrity iteration
Baseline 6ec5b066 engineering CI PASS 46161225018 and knowledge PASS 46161225039; browser in progress. Owner requires real connected architecture throughout every building. Implemented bounded physical room divider, ground slab thickness, wall-ring roof connection and suppression of nonfunctional generic facade openings/steps in streamed chunk path. Local validation NOT RUN, CI/deployment/owner pending. Unresolved envelopes, real hotel plans, all-building coverage, grade, furniture, elevators, actual roof profiles and other fallback rendering paths remain OPEN.

### v0.1.27-alpha — broad engineering audit
Baseline a83777af CI 46161740837 FAIL: TS2304 dirX/dirZ, unit/geometry skipped, world integrity PASS 5,382 records, build PASS. Knowledge map PASS 46161740914; browser 46161740854 active at inspection. Repaired nameplate tangent, building overlap broad phase, positive sidewalk cuts and fallback update order. New tests and docs; local validation NOT RUN, new CI/deployment/owner acceptance pending. No issue closure.

### v0.1.28-alpha — architectural references
Baseline 361b390 engineering PASS 46162218247, knowledge PASS 46162218226; browser 46162218238 in progress. Owner references reviewed and indexed; bounded ridge roof implementation, source tag priority and wall infill. Local full validation NOT RUN; new CI/deployment/owner pending. Architecture interior, ground grade, complex roof, roads, L2 persistent assembly and realism acceptance remain OPEN.

### v0.1.29-alpha — MS05
Baseline 2e806b1 engineering PASS 46162706141, knowledge PASS 46162706108; browser 46162706133 active. Video reviewed, corridor research recorded. Parallel canal clearance and concave stair fit repaired in source; local tests NOT RUN, new CI/deployment/owner pending. School fence, raised pedestrian table, actual Queen/roundabout road width, hotel/complete interiors remain OPEN.

### v0.1.30-alpha — MS06 unified construction
Baseline 8f980be engineering PASS 46164246962, knowledge PASS 46164246966; browser 46164246983 FAIL (local core startup input timeout; local flight teleport timeout; deployed core/world/flight and local world PASS). Owner recording v0.1.29 uneven architecture. Shared construction policy, ordinary corrected frontage eligibility and low-rise height allocation implemented; compound hotel still unresolved. New CI/local full tests/deployment not verified. Performance and unified roads/fallback migration open.

### v0.1.31-alpha — modular world domain audit
Baseline e3f5047 engineering PASS 46166256074, knowledge PASS 46166256090, browser 46166256190 active. Shared evidence-backed bank protection and shared metal rail emission; release identity in runtime signatures. No new real-world evidence import, global coverage or L2 migration. Local NOT RUN, remote CI/deployment/owner pending. Generic bridges, road contracts, legacy fallback and other domains remain open.

### v0.1.32-alpha — engineering audit and transport repair
Baseline d8f13cc engineering FAIL 46166639512 (TS2339 legacy evidence optional fields, unit/geometry skipped; world integrity PASS 5382 records, production build PASS), knowledge PASS 46166639481; browser 46166639484 active. Typed fallback fixed; unified road/bridge width and parallel bank-specific cuts. Local validation NOT RUN; new CI/deployment/owner pending. No issue closure.

### v0.1.33-alpha — construction sampling and validity
Baseline bd3bbde engineering PASS 46166968690 (43/43 geometry suites; 5382 records), knowledge PASS 46166968801; browser 46166968706 active. Audit found repeated elevation samples, centre-only signature gaps and unchanged-ID source replacement bypass. Exact memo, actual dependency traces and replacement reconciliation implemented; local full validation NOT RUN; new CI, deployment and benchmark pending. No issue closure.

## GitLab handoff cutover — 2026-11-28

Canonical GitLab project 89599650, protected main, no GitHub access. Exact tested v0.1.33-alpha revision `648454ab7c3bd232c76ca4b62a6e100e3d2970d3`, [pipeline 3127328348](https://gitlab.com/10-99-group/10-99/-/pipelines/3127328348): migration byte parity 418/418, engineering (44/44 geometry), production and knowledge PASS. Local core 22 PASS/8 FAIL; flight 10/1; world 9/2 observed case records. All 11 failures have exact verified release identity in triage and are tracked in [coordination issue #1](https://gitlab.com/10-99-group/10-99/-/work_items/1) and work items #2–12. Deployed suites NOT RUN; case timeout does not prove geometry or performance root cause. Review original artifacts where accessible; no owner closure.

GitLab handoff job .gitlab/ci/handoff.yml and tests/browser/gitlab_handoff.py generate local suite work keys and open reality requirements, retaining independent deployed status. test_gitlab_handoff.py exercises stale/missing/contradictory evidence and stable keys. Scheduled repair task uses GitLab connector for issue creation/deduplication and run notes (stable marker 10-99-smoke:target:suite:case and 10-99-pipeline:id), reads exact-SHA logs before repairs; no CI API credentials or legacy publisher invoked. First automated handoff execution pending. No automatic closure; existing recording and world backlog remain open.

Cloudflare account and Worker read access verified. Creation of private GitLab repository connection returned Cloudflare error 8000008; owner must authorize GitLab in Cloudflare. Existing production Worker unchanged. Infrastructure-only change; keep v0.1.33-alpha. 

## Owner-approved execution order (2026-11-28)
Keep all 118 original recording requirements, later recording follow-ups, all ten reality-acceptance requirements, code quality and all open GitLab defects in scope; no scope removal or silent postponement. Work in bounded verified increments in dependency order: (1) WGS84/local dimension and independent measurements, (2) runtime profiling, collision and residency, (3) universal L2 persistent construction, (4) terrain/roads/drainage, (5) complete inhabitable architecture/rooms/stairs/elevators, (6) individual Belize City locations, (7) planetary rendering and flight, (8) character/vehicles, (9) visual/environmental realism, (10) persistent backend/living world. Maintain tests, dependency mapping, headers/comments and deployment evidence throughout. A dependency or unavailable real-world evidence is a recorded blocker, not permission to drop the requirement. First v0.1.34 metric slice: detailed construction/contact metric corrected; existing tests preserved, new regression registered, exact CI/deployed validation pending. Next inspect actual pipeline failures and profile stalls; continue metric consumers and evidence-based source reconciliation rather than claiming whole world accepted. No owner acceptance without evidence.

### v0.1.35 stage 1 continuation
Owner requested continued stage 1 work while incomplete. Baseline f0aa2303214ad7b9c3196148ccf8dc3fae931954 engineering 45/45 PASS; local browser failures nine; Cloudflare successful, public release and deployed smoke not yet verified. Next slice removes fixed-angle character spawn/slope approximations and truck ranking approximations; extracts spawn policy and registers 46th geometry suite. All remaining scope retained. Next examine exact CI and deploy evidence, migrate terrain/hydrology and legacy chart consumers through validated increments, then address unresolved datum and source evidence; no global stage closure.

### Stage 1 v0.1.36 terrain slice
Owner requests continued dimensional work. Baseline 9edbf444ed051b9afbc447c1ff050ff33a596c9b engineering 46/46 PASS and production Cloudflare success; all local suites failed, exact handoff 10 failed cases, deployed smoke NOT RUN. Physical local terrain chart and shared mesh/mask/foliage coordinate mapping corrected; 47th geometry suite registered. Stage 1 stays open, terrain milestone not yet accepted: DEM provenance/datum and visual/physical support remain. Next verify CI/deployment then hydrology and legacy settlement metrics, and continue all global dimensional acceptance scope. No source-map relocation or permanent deletion.

### Stage 1 v0.1.37 hydrology slice
v0.1.36 baseline 01661844ff4c6bcd1c0f06455bcd06f8f3cc5e6f engineering 47/47 geometry PASS; terrain DEM/datum/support acceptance still open. Hydrology fixed degree scales and fixed candidate window replaced with physical local metric and sparse search. 48th geometry suite registered; no source width/bed changes. Work isolated on engineering/smoke-remediation while main browser validation runs; inspect exact branch CI and merge readiness before integrating, avoid conflicting repair commits, preserve main deployment. Legacy settlement metric next after this slice; all 15 milestones and global requirements remain open where not validated. No GitHub access.

### v0.1.37 candidate repair — issue #13
Exact candidate f4ddac11ae43cf2335802bcca0eff2afc8a6aa29: engineering 48/48, production, knowledge PASS in branch and MR; core/flight cold startup FAIL in both, world reached actual player coordinates but failed later. World max frame 111395.5 ms (branch), 109162.3 ms (MR); v0.1.36 core 60080.9 ms. Distinct software-rendered jobs with concurrency; not causal benchmark. Root cause NOT VERIFIED; repeated title-state timeout is not universal spawn failure. All browser jobs terminal before candidate edit, handoff pending, no cancellation. Remove repeated hydrology candidate union allocations with bounded immutable envelope cache invalidated on ingestion; skip empty frame setup and reuse distance scratch. Preserve all source precedence and physical distance math. Add typed spawn-phase trace bridge and parser tests, no deadline changes. Existing candidate version retained (not deployed); exact new SHA distinguishes iteration. Keep MR !1 draft and production main 0166184 until comparison and startup gate satisfied. Legacy scaling remains next after safe integration. No new stage milestone closed.

### v0.1.38 — independent dimensional slice during quota block
User requests next commit. Main 0166184 unchanged; candidate 7fdba89ff10d0d90167c9e8851e7f0c40b665c8e and separate MR !2 d9882a5 both quota-blocked. Existing engineering branch used, no production merge or new divergent branch, no retry of known blocked jobs. Local physical settlement ground/occupancy corrected and 49th geometry fixture registered. Canonical 15-milestone checklist stage-1-dimensional-milestones.md (6/15 scoped PASS). Hydrology/startup #13 remains integration blocker, no root cause acceptance. Repair automation observed disabled; do not reactivate without user direction. Full CI, knowledge regeneration, browser and deployment NOT RUN; no scope removal.

### Cloudflare preview fallback (2026-11-29)
Owner saved preview builds; API confirmed enabled and both pinned build variables, npm run build:pages, npx wrangler preview, main production unchanged. No existing preview at check; this documentation-only engineering branch push requests automatic preview for v0.1.38. Exact new SHA and resulting preview build must be verified. GitLab CI quota remains blocked; Cloudflare engineering build is independent, not equivalent to browser/knowledge/handoff acceptance. Preserve issue #13 and draft MR !1; no production build trigger, no billing changes, no reactivation of repair timer until appropriate. See docs/cloudflare-pages.md.

### First native preview result (2026-11-29)
Build 7b79c1b4-7396-49ed-954c-f3dfa7f63a1d exact SHA 4b9b4b7362e567efec09b49069730df06f756c9f: build command SUCCESS, 49/49 geometry PASS, Vite compilation and release preflight PASS (156 files, 104 world files). Preview deployment FAIL because Wrangler 4.169.1 requires a `previews` block. Added empty `previews` block to wrangler.jsonc; top-level assets/production configuration unchanged, per https://developers.cloudflare.com/workers/previews/configuration/#wrangler-configuration-file . New automatic preview validation pending; no gameplay version change. Startup issue #13, full browser validation, GitLab-specific gates and full Stage 1 acceptance remain open. Production deployment eef07c70-2185-4fec-9a19-d49bdce40d0f preserved.

### MS1129 candidate v0.1.39
Owner requests coordinated video defect repair. v0.1.38 Cloudflare preview 9338004e-8216-4cc0-a87f-365735706b75 exact 8593150 49/49 geometry PASS and preview deploy SUCCESS; production main 0166184 unchanged, GitLab CI quota blocked. Three recordings sampled and MS1129-01..10 registered, no scope deletion. Confirmed national DEM cache refresh corrected in candidate. 50th geometry suite registered, preview validation pending. Inland sea-level water contracts, issue #13 and video performance/terrain/collision/architecture/flight remain open. Keep draft MR !1; no production promotion. Repair timer still disabled; no automatic schedule change.

### 2026-11-29 owner recording response
MS1129 register added with 10 defect groups from 127 sampled frames of three recordings. Cloudflare exact v0.1.39 cd582c978f0addb2fabdb88fecdfe6f3b3e69338 deployed preview, 50/50 geometry PASS. v0.1.40 height/atlas optimization candidate registered 51st regression. Issue #13 and owner acceptance remain open; production main unchanged, no scheduler change. Do not mark complete based on compilation or scoped fixtures.


## R127 — enforced orientation execution contract

R127 reproduces an exact-sign contract violation under a non-nearest FP mode: R126 yields +1 instead of zero for two identical represented points under FE_TOWARDZERO. New `std::fegetround()` guard rejects all unsupported modes before orientation arithmetic and leaves caller mode unchanged. New regression fails R126, passes R127; all 15 native configurations PASS, 407,304 rational oracle checks with zero mismatches, 3 rounding-mode controls per orientation configuration. Source-only 9 geometry + 3 units, world 5382/5382, release consistency, precision negative controls and synthetic recovery PASS. Strict precision FAIL; full locked R127 web/strict test/browser/GPU/actor gates NOT RUN. No geometry, assets, dependencies, version or deployment changes. Exact R122 GitHub/Cloudflare baseline verified. [Current handoff](continuation-state.md).

[Complete R127 register](milestone-1-master-repair-register-r127.txt).


## R131 — retained evidence replay and release audit

R131 prior release exact audit and reproduced numeric evidence defect repaired; strict precision and raw-file gates remain open. No phase advancement; use canonical continuation state for next-task order.


## R132 — shared native road metadata admission

R132 reproduces five additional metadata inconsistencies and repairs the common producer contract; retained exact replay and rehashed catalogue tests pass. Prior-task gate remains open for sanitizer completion, source access, strict precision and physical acceptance. No phase advancement. [Audit](r132-road-semantics-audit.md).


## R133 — canonical source admission and preservation

R133 reproduces R132 accepting rehashed NDJSON with conflicting duplicate bridge keys. Replace all schema-1 catalogue read boundaries with fatal UTF-8/canonical JSON and LF row admission; manifest, membership, overview/search and NDJSON all validated. Synthetic PBF round trips and malformed controls PASS; 634 retained roads and 97-pack census replay exactly. New 20-record source registry: 5 repository bytes verified, 15 blocked, no invented backup links. Fresh 21/21 native configurations, 407,304 orientation checks, 10 source-only geometry fixtures, manifest recovery, 14 Python audit methods, world 5,382/5,382 and release PASS. Strict precision FAIL; original-source bytes BLOCKED, locked app/browser/GPU/actor/owner NOT RUN. No permanent world/runtime/dependency/release changes or phase advancement.

[Audit](r133-catalogue-audit.md) · [Source registry and owner recovery policy](source-registry.md) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r133.txt).

## R134 — current source identity continuation

Both prior failures reproduced; scoped regressions pass. Strict precision and source recovery are still open; no formal phase advancement.

[Audit](r134-source-identity-audit.md) · [Current handoff](continuation-state.md) · [Complete register](milestone-1-master-repair-register-r134.txt).


## R135 — spatial source membership

Reproduce wrong-cell assignment; verify both producer and full/selected readers. Preserve prior source and raw-access gates. See [audit and contracts](r135-spatial-membership-audit.md), [evidence](r135-spatial-membership-evidence.txt), [current handoff](continuation-state.md).


## R136 — represented native terrain axes

R136 reproduced both defects against the recovered prior code before replacing the numerical lookup and rerunning all native configurations. Prior source admission tests passed. Do not claim national terrain accuracy from controlled fixture results.

[Audit](r136-terrain-axis-audit.md) · [Evidence](r136-terrain-axis-evidence.txt) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r136.txt).


## R137 — scoped continuation

R136 archive and exact tree verified, actual negative controls failed before repair and passed after repair. No phase advancement, owner smoke or commit. [Audit](r137-terrain-rounding-audit.md) · [Evidence](r137-terrain-rounding-evidence.txt) · [Complete register](milestone-1-master-repair-register-r137.txt).


## R138 — scoped continuation

R138 reproduced failing R137 spatial admission before repair, validated all native configurations and replayed geographical evidence. Next prioritize real source recovery and connected construction after auditing R138. No candidate commit absent authorization.

[Audit](r138-spatial-role-audit.md) · [Evidence](r138-spatial-role-evidence.txt) · [Full register](milestone-1-master-repair-register-r138.txt).


## R139 — resident geometry and diagnostic frame shape

Fresh R138 regression and new frame-shape defect reproduced and fixed; next audit R139 transaction and its bounded ownership, then qualified construction. [Audit](r139-residency-audit.md) · [Evidence](r139-residency-evidence.txt) · [Full register](milestone-1-master-repair-register-r139.txt).
