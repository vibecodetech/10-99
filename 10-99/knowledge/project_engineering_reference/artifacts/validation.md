# R178 — current engineering increment

R177 hosted exact build 219/219 geometry PASS. R178 exact-source 40/40 flight and 23/23 camera policy PASS; 317/317 independent source classification parity. Added hosted archive/packed runtime/actor/frustum and shader checks; full hosted and browser unverified.

[Audit](r178-orbit-audit.md) · [Evidence](r178-validation-evidence.txt) · [Dependency delta](r178-dependency-delta.md) · [Current handoff](continuation-state.md).

## Prior record

# R177 — Current playable flight and release handoff

R177 owner-authorized early release v0.1.140-alpha on exact R176 staged tree 0d176e0183fd8b2a086fe70ea72159bd70735779, parent R175 1a7ea06f1ab757c84dfc8030711aed3a3601f2c0. R176 recovery checksums 11/11 and scoped fixtures 62/62 PASS fresh. R177 actual policy baseline 18/40 failures, repaired 40/40 PASS. Shared playable-character local clearance above highest bed, physical support or water stage; original horizontal 12/24 and vertical 5 m/s through 15 m clearance, then .5 per second gain (1 with Shift) capped at 6000/12000 m/s per horizontal magnitude and vertical component. Fixed-step damping, stale speed limiting, lateral reset on flight exit. 60 Hz flat reference ascent to 100 km clearance: normal 32.8167 s, Shift 19.1167 s, descent to .08766 m in 18.15 s. Not browser timing. Supplemental TS5.8.3 policy-only strict PASS; test typecheck blocked by local missing Node type declarations. Added real held-key character fixture and R176 registry transaction controls to geometry runner; full pinned application, integration, build and browser NOT RUN locally. R175 hosted exact 218/218 geometry and 5382 world records PASS. Full R177 hosted gate retained, no deployment claimed at preparation. Library executable recovery denied and direct Git DNS blocked. No dependency/L2 changes. Strict precision remains historical FAIL/BLOCKED; source registry 5/20; milestone 8/139 partial, 0/139 formal; 118 aliases. Owner early commit resets cadence, R178–R181 four uncommitted rounds, R182 next scheduled commit if no earlier owner instruction. Verify hosted exact build, actual actor and registry integration before proceeding. No ETA or owner acceptance.

[R177 audit](r177-player-flight-audit.md) · [Evidence](r177-validation-evidence.txt) · [Dependency delta](r177-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r177.txt).

# R176 — current scoped evidence

R176 first uncommitted round (1/4) after R175 published v0.1.139-alpha at 1a7ea06f1ab757c84dfc8030711aed3a3601f2c0, tree 643796cec8dc5b00c9e10249b52be6986f30b16d, 1435 blobs (377 KB). R175 hosted exact build 4f7dbf02-c7b6-483d-984a-8f5755e228e2 success 2026-12-11T16:06:07.911Z; 218/218 geometry, 5382 world records, exact manifest preflight and Worker b8a158e6-31f3-4d90-a03a-802c7610892b at 100%. Direct served release and owner acceptance NOT VERIFIED. R176 exact admission and query guards recovered and Git blob verified, original budget fixture verified. Shared building ring-envelope defect reproduced 12/21 failures; repair 21/21 PASS, existing 41 budget checks PASS using Node22.16.0 --experimental-strip-types. All four edges and exact/conservative/eaves controls at three nonpolar charts. No geometry scaling or source changes; no dependency/version/changelog/branch/deploy change. Full pinned app typecheck, geometry, transaction integration, native and build NOT RUN for R176: R175 recovery archive located in Library but raw-byte materialization denied; direct git DNS blocked. Historical strict precision FAIL/BLOCKED, registry last 5/20, 8/139 partial, 0/139 formal, 118 aliases. No milestone advancement or ETA. Next: recover full exact candidate, verify actual registry transaction and geometry including existing producers, resolve failures before further repair. R177–R179 remaining uncommitted rounds, R180 cumulative commit and all changelogs conditional on validation.

[R176 audit](r176-ring-envelope-audit.md) · [Validation evidence](r176-validation-evidence.txt) · [Dependency delta](r176-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r176.txt) · [Static map](generated-file-map.md) · [R175 audit](r175-release-audit.md).

# Test, defect and acceptance specification

## R150 — v0.1.133-alpha cumulative engineering release candidate

Five staged rounds completed; final release gate now binds specialized ledgers. Fresh full application PASS 211/211 geometry, 5382 world records; title component/HUD fixtures PASS; strict binary64 FAIL; actual hosted/owner acceptance separate. [Audit](r150-release-audit.md) · [Evidence](r150-validation-evidence.txt) · [Raw logs](r150-validation-raw.zip) · [Full register](milestone-1-master-repair-register-r150.txt) · [Dependency delta](r150-dependency-delta.md). No physical geometry changes.


## R149 — staged update

R149 independently reproduces whole-file and symlink admission defects; corrected focused archive and inherited catalogue/PBF tests pass. Full npm run validate exit 0 (211/211 geometry/source cases, 5382 world records, units/typecheck/build), seven native GCC entries and 15 Python tests PASS. Built-title navigation BLOCKED; strict precision FAIL. No owner acceptance.

[R149 audit](r149-source-archive-audit.md) · [Validation evidence](r149-validation-evidence.txt) · [Raw logs](r149-validation-raw.zip) · [Full register](milestone-1-master-repair-register-r149.txt) · [Affected dependency map](r149-dependency-delta.md) · [Static map](generated-file-map.md).

**Current checkpoint:** R150 cumulative engineering release candidate; publication receipt separate. [Continuation state](continuation-state.md) controls status; prior evidence remains historical.

## R147 — staged update

Fresh full application suite, synthetic PBF integration and three actual builder rejection controls pass. Strict precision remains failed. Do not credit live visual acceptance.

[Audit](r147-catalogue-pin-audit.md) · [Evidence](r147-validation-evidence.txt) · [Raw validation archive](r147-validation-raw.zip) · [Raw source-screening archive](r147-source-screening-raw.zip) · [Full register](milestone-1-master-repair-register-r147.txt) · [Dependency delta](r147-dependency-delta.md) · [Static map](generated-file-map.md).

## R146 — staged update

R146 (uncommitted 2/5): exact R142 tree 63c57f620a4fc3d80005c5c4de13f44df3357b15 and exact R145 tree afb22b16c4d12c030949e118a0b09bfe5c639ab4 recovered. Published R144 eb672707cdfa2aefc30fe6224df9a17bf7758a4f v0.1.132-alpha, Cloudflare build 1fbc11e5-dad1-4fcc-b1ff-d081df1c889b SUCCESS 2026-12-08T23:11:44.395Z; served SHA and live browser unverified. R145 source/test closure full npm validate PASS with consistent R142 release metadata; actual R145 PBF mutation fixture PASS. Reproduced manifest FIFO block (2s deadline); shared descriptor-bound bootstrap and matching canonical exclusive writer enforce 1 MiB schema-1 UTF-8 metadata budget. R146 canonical/identity/descriptor/manifest controls and actual PBF integration PASS; release identity, typecheck, unit, 5382 world records, production build, 210/210 geometry PASS, 15 Python tests PASS where stated. 105 locked Linux x64 payloads verified, offline npm ci PASS, Node 22.16.0 vs pinned 22.23.5. Static map 879 files regenerated using available TypeScript 5.8.3 vs prior 5.9.3; semantic/runtime/native linking not proven. Strict precision FAIL/BLOCKED (26 runtime candidates, 262144 legacy samples, 821 saturated); original PBF raw access denied, original catalogue/DEM unresolved. Native matrix historical, not rerun; actual actor/GPU/browser/owner acceptance unverified. No source geography, permanent asset, package or release version changes. Read-only hourly monitor restored, other six paused. No branch write; R147 next 3/5, R150 cumulative commit only after validation. Historical 139 requirements and 118 aliases preserved; 8 partial/139 (5.76%), 0 formally accepted; ETA unavailable.

[Audit](r146-manifest-admission-audit.md) · [Evidence](r146-validation-evidence.txt) · [Full register](milestone-1-master-repair-register-r146.txt) · [Dependency delta](r146-dependency-delta.md) · [Static map](generated-file-map.md).

## R145 — staged update

Fresh canonical and identity tests PASS, new 13 rejection/6 exact-byte/2 post-close substitution/40 cancellation controls PASS, four local module syntax checks PASS. PBF integration fixture modified but NOT RUN; full native/application/hosted gates open.

[R145 audit](r145-file-admission-audit.md) · [Evidence](r145-file-admission-evidence.txt) · [Full register](milestone-1-master-repair-register-r145.txt) · [Affected dependency delta](r145-dependency-delta.md).

## R144 — scoped update

Fresh R142 baseline fails the mutation regression; R143 repair passes existing canonical suite, 4 negative/2 positive identity controls and 4 syntax checks. Complete local application/native/PBF tests NOT RUN. Five version surfaces agree by field check; actual full release gate and hosted acceptance pending.

[Audit](r144-commit-audit.md) · [Evidence](r144-validation-evidence.txt) · [Full register](milestone-1-master-repair-register-r144.txt) · [Affected dependency delta](r144-dependency-delta.md).

## R142 — scoped update

Full recovered offline locked application validation PASS (210/210 geometry, typecheck, unit, world and build); all 21 native configurations PASS. Pinned hosted validation and runtime/owner remain separate. [Audit](r142-release-audit.md) · [Evidence](r142-release-evidence.txt).

## R141 — current scoped update

R141 final affected renderer/civil reruns PASS all three configurations; 21/21 complete native matrix across unchanged and final affected suites, 4,452 chunk negative cases (96 new), 789 digest comparisons, 15 Python methods, 14 JS and 5,382 world PASS. Strict precision FAIL; application/GPU/browser/actor NOT RUN. [Audit and tests](r141-asset-admission-audit.md).

## R140 — current scoped update

Fresh 21 native configurations, 4,356 L2 negative controls, three controlled Craig Street L2/L3 integration passes, 15 Python methods, 14 JS suites, 5,382 world records PASS. Strict precision FAIL; locked app/browser/GPU/actor/owner NOT RUN. [Audit](r140-chunk-audit.md) · [Evidence](r140-chunk-evidence.txt) · [Full register](milestone-1-master-repair-register-r140.txt).

## R116 — current scope

R116 adds registered `asset-batch-publication.mjs` and strengthens actual `elevation-baker-staging.mjs` with non-file destination negative control. Separate `python scripts/testSupport64.py` (GCC/Clang/--sanitize) checks actual native one-pixel frame vs support, plane/slope/underside/miss and exact identity; native terrain tests now exercise same physical probes on three controlled patches. No live physical acceptance or strict compliance claim. [Native physical contract](native-physical64.md).

## R115 — current native terrain integration

R115 registers `tests/elevation-baker-staging.mjs` in the legacy geometry runner; its R114 negative control overwrote the prior national elevation before raster failure, repaired control preserves all four previous outputs. `python scripts/testTerrain64.py` (GCC, `CXX=clang++`, `--sanitize`) exercises actual writer/baker data, malformed packets, explicit datum and patch budgets, independent WGS84 oracle, native Scene hits and shared vertices. `python scripts/testRenderer64.py` remains an independent native regression. No native GPU or live physics acceptance; strict precision audit remains red. See R115 complete register and evidence.

## R114 — current native binary64 migration contract

Separate native C++ reference validation (GCC/Clang, ASan/UBSan, independent packet tests, shared-edge and Earth/Moon depths) from legacy web release gates, actual Vulkan FP64 device validation, native gameplay and full owner acceptance. NARE v3 independent malformed and round-trip tests preserve legacy controls. Strict audit remains intentionally failing; do not weaken release tests or declare global compliance. Read [native renderer ADR](native-renderer64.md), [precision audit](numeric-precision-audit.md), [terrain storage](native-terrain64.md) and [controlling roadmap](physical-world-roadmap.md). Earlier revision-specific evidence below remains historical; it does not describe a compliant native game.

[Knowledge hub](../README.md) · [Source inventory](source-inventory.md) · [Governance](governance.md)

Source baseline: [14d2871](https://github.com/vibecodetech/10-99/commit/14d287150e1a1f831e7986be0b46c70c928c9fed). Requirements are normative; implementation and verification are separate.

## Evidence and command matrix
| Gate | Command or source | Meaning |
|---|---|---|
| Dependencies | npm ci --no-audit --no-fund | Locked dependency graph installed |
| Static | npm run lint | Type check; not gameplay proof |
| Unit | npm run test:unit | Fixed step, building envelope/height, waterway dimension, artifact integrity, surface parity |
| World | npm run test:world | Packaged artifacts; not surveyed accuracy |
| Geometry | npm run test:geometry | Eight configured regression scripts at baseline |
| Production | npm run build | Production bundle compiled |
| Hosting | node scripts/preparePagesRelease.mjs | Release identity and hosting limits |
| Browser | python tests/browser/run_smoke.py | Exact expected commit, actual UI evidence; local and deployed separate |
| Performance | explicit hardware/software run | FPS, frame times, CPU/GPU, memory and streaming, with environment |
| Owner | interactive player and developer recording | Visual and physical acceptance |

Sources: [package.json](../../../../package.json), [scripts/validateGeometry.mjs](../../../../scripts/validateGeometry.mjs), [.github/workflows/validate.yml](../../../../.github/workflows/validate.yml), [.github/workflows/browser-smoke.yml](../../../../.github/workflows/browser-smoke.yml), [docs/browser-smoke.md](../../../../docs/browser-smoke.md). Commands are requirements, not claims of execution.

## Geometry regressions at baseline
| Test | Target |
|---|---|
| [tests/chunk-traversal.ts](../../../../tests/chunk-traversal.ts) | Chunk traversal and support |
| [tests/road-ownership.ts](../../../../tests/road-ownership.ts) | Deterministic road ownership |
| [tests/road-geometry-ownership.ts](../../../../tests/road-geometry-ownership.ts) | Geometry emission ownership |
| [tests/north-front-traversal.ts](../../../../tests/north-front-traversal.ts) | North Front Street boundary |
| [tests/bridge-parity.ts](../../../../tests/bridge-parity.ts) | Independent bridge/support parity and negative control |
| [tests/search-dedup.ts](../../../../tests/search-dedup.ts) | Search identity deduplication |
| [tests/corridor-reconstruction.ts](../../../../tests/corridor-reconstruction.ts) | Corridor construction |
| [tests/physical-corridor-surfaces.ts](../../../../tests/physical-corridor-surfaces.ts) | Physical channel/cover/overpass and monument fixtures |

Check actual assertions and coverage before assigning a defect closure. Add independent mesh raycasting, negative fixture that intentionally moves support, player location and collider identity checks where applicable. No acceptance based solely on self-reported HUD or rounded coordinates. Require exact build, hardware/browser, camera/location, actual measurements, thresholds, raw output and evidence references. For reconstruction acceptance separately record source provenance, visual correspondence and physical behavior.

```mermaid
stateDiagram-v2
  [*] --> Reported
  Reported --> Reproduced
  Reproduced --> RootCause
  RootCause --> Implemented
  Implemented --> AutomatedValidation
  AutomatedValidation --> RootCause: fails
  AutomatedValidation --> DeployedValidation: passes
  DeployedValidation --> RootCause: runtime failure
  DeployedValidation --> OwnerAcceptance: verified
  OwnerAcceptance --> RootCause: rejected
  OwnerAcceptance --> Closed: accepted
```

Blockers can occur at any stage; retain prior evidence and mark current gate BLOCKED/NOT VERIFIED. Do not close based on CI alone.

## Baseline evidence snapshot
- Engineering validation [46091185238](https://github.com/vibecodetech/10-99/actions/runs/46091185238) completed success for 14d287150e1a1f831e7986be0b46c70c928c9fed. Previous monument commit engineering [46090459544](https://github.com/vibecodetech/10-99/actions/runs/46090459544) also success.
- Knowledge map [46091185252](https://github.com/vibecodetech/10-99/actions/runs/46091185252) failed on TypeScript 7's missing ScriptTarget.Latest API (job 140812198379). Tooling correction is separate from runtime; fresh CI required.
- Browser smoke [46091185205](https://github.com/vibecodetech/10-99/actions/runs/46091185205) in progress at initial query; deployed SHA and owner acceptance not verified. Historical public endpoint 403 and superseded smoke runs are not passes.
- Previous defect history: [remediation plan](../../remediation-plan.md), [historical status](../../remediation-status.md), [audit](../../audit_remediation/artifacts/status.md), [reference research](../../belize_city_reference_reconstruction/artifacts/research.md). Preserve evidence and reconcile older descriptions rather than silently rewrite history.

## Smoke matrix
Player: startup/recovery, cold spawn, actual movement, camera, bridge approaches/rails, canal cover, seam/ownership, search, local street accuracy, swimming where appropriate, negative collision probes. Developer: free flight, precise teleport, measure dimensions, mesh/collider overlay, world/data registry, network stats, frame timing, origin shifts, cache flush and restoration. Record local software WebGL separately from deployed and hardware WebGL. Test unavailable => NOT VERIFIED or BLOCKED, not PASS. Review [operations](operations.md) for hourly evidence.

## Subsequent smoke remediation (baseline 2873180)
Local browser job 140815322653: 21 PASS, 4 FAIL, 1 NOT VERIFIED; public job 140815322390 denied release access. See [run](https://github.com/vibecodetech/10-99/actions/runs/46092160397). New geometry regression tests/geodetic-bridge-traversal.ts checks actual WGS84 projected deck, finite barrier contacts and bidirectional centreline movement; browser case 23a exercises actual player on Pallotti. All new results pending exact revision CI. See [Belize research](../../belize_city_reference_reconstruction/artifacts/research.md).
## v0.1.12-alpha engine audit gate

Prior exact revision 44423c37a6b1d9fee62ec1bba36e787a7beacc96: engineering run [46114061392](https://github.com/vibecodetech/10-99/actions/runs/46114061392) PASS 26/26 geometry and production release, urban detail log 208 identities/5 fixture signs/175 trees/4.0596% paint ratio; knowledge run 46114061389 PASS. Public browser smoke job 140883781720: NOT VERIFIED, public endpoint denied access, no bypass. Prior v0.1.10 local smoke 28 PASS / 3 FAIL map spawn click timeout. New tests/chunk-ram-cache.ts registered in test:unit: dedup, current demand, inspection side effect guard, capacity/LRU, retry, stale success/failure, pack flush/invalidation, hidden GPU query, synthetic IndexedDB blocked/abort/versionchange. New exact revision CI pending. No measured FPS improvement, no actual browser IndexedDB or user acceptance yet.


Continuous repair requires exact-SHA local/deployed evidence, [triage](../../../../tests/browser/smoke_triage.py), and [loop acceptance gates](continuous-repair-loop.md). An unresolved failed predecessor must be diagnosed rather than hidden by a new build. A test fixture change must preserve negative and positive physical assertions.

### v0.1.96 owner-video regression gates

Baseline exact 31110811: Cloudflare build 520865c3-a4c2-4c69-a963-5a01df06f639 90/90 PASS, 5382 records, 0 integrity failures; visual defects remain, previous archived owner seam count 0. New suites compact-roundabout-ownership.ts and paired-carriageway-paint.ts registered, target 92 suites total, NOT RUN at commit preparation. Queen Street archived source fixture contains actual closed road plus four actual approach ways, controlled flat grade; independently probes 48 interior pavement points, actual exterior approaches, local grade and median exclusions. Paired paint tests emitted triangles for finite pairing, unrelated and two-way controls; archive must exercise partial intervals. No test weakening or unmeasured site acceptance. Full Cloudflare, deployed browser, actual owner-route physical traversal and performance pending. See recording-audit-register.md and CHANGELOG.md.

### v0.1.97 actual archive regression gate

Baseline v0.1.96 b2d7263c Cloudflare build 4515fc01-56d3-4d12-89d6-65da4a3d7231 PASS 92/92, packaged world 5382 records failures=0. Owner recording nevertheless confirms artificial Therese Felix islands and persistent median/sidewalk defects. New split-roundabout-ownership.ts asserts exact source ring membership, one visible island, one core owner, 72 independent circulating mesh/support probes, incomplete/ambiguous negative controls and stable owner across input order. Registered suite count 93; exact candidate validation NOT RUN at commit preparation. Owner visual acceptance and browser/player runtime NOT VERIFIED. Existing suites retained.

### v0.1.98 owner evidence and regression gate
Baseline fff1a3f2 Cloudflare 93/93 PASS; recorded v0.1.97 visual continuity FAIL, browser Page Unresponsive observed, walking/vehicle performance NOT VERIFIED. New median-continuity-bounds.ts covers two-sided internal 15cm subdivisions, concrete/grass mesh/support, orphan/crossing negatives, exact indexed/brute-force candidate equivalence and recorded archive diagnostic. compact-roundabout-ownership.ts adds ordinary untapered side residual, grade and provenance controls. All newly authored tests NOT RUN at commit preparation; full suite 94 registered. No claim of repair of recorded browser stall or full divider acceptance.

### v0.1.98 first direct GitHub build — validation repair
Cloudflare build 2ca2daa7-1237-4b1a-b8ed-20ca572e998a, provider github, engineering branch, build log package v0.1.98-alpha (commit metadata blank): typecheck and world integrity pass (5382 records, zero failures), geometry 93/94 FAIL. compact-roundabout-ownership.ts line 120 duplicate `ordinary` declaration blocked test transformation, not a measured geometric failure. Existing median-continuity-bounds suite passed 46 independent mesh/support probes and 84 index/brute-force queries (2343 candidates vs 100884 brute-force pairs), recorded boulevard 107 spans, one micro, 106 joined. Rename the road-strip variable only, preserve assertions. Tests excluded from current source-only tsconfig; test transform gate remains mandatory. Replacement exact-SHA build pending. No gameplay change or visual/runtime acceptance claim.

### v0.1.99 validation candidate

Direct GitHub f1fceced v0.1.98 build e5316c34-dbda-43f5-b54f-7ce4c95b331f SUCCESS and deployed. New two suites authored, 96 registered geometry suites, actual execution NOT RUN at commit. Turf before/after height/ray/support parity plus bare-neighbor controls; footprint index 103 inclusive ordered brute-force queries, oversized/inverted/nonfinite controls. Runtime responsiveness and actual owner visual acceptance NOT VERIFIED. No assertion changes to prior suites.


### v0.1.100 candidate validation
Baseline 67ae2f5f91a740b412029a1a334da168c8717262 Cloudflare 23896fe0-fa78-4106-b531-d2bc743e3546: PASS 96/96 geometry suites, world integrity 5,382 chunks; deployed preview https://11c472f8-10-99.10-99.workers.dev. Candidate registers four additional suites (100 total including road semantics). New candidate execution NOT RUN at authoring; automated Cloudflare result must be read from exact SHA. Owner recording is baseline failure evidence; no visual or browser PASS. No GitHub Actions or GitLab CI invoked.


### v0.1.102 replacement validation gate

v0.1.101 exact Cloudflare f3d58f70-03d0-4c25-ad58-7e4ec1ec290e FAIL: observed civil-corridor-integration obsolete old emitter vertex equality, output truncated; full test result unknown. New 102-suite candidate: NOT RUN at commit preparation. Old production emitter deleted, historical checks retained in explicit test-only fixtures; production integration now compares material routing against exact same complete area geometry with bounded hash output. New road-edge suite requires independent full-gap probes along multiple source-way seams and recorded Belcan/Freetown archive coordinates, actual mesh/support parity, physical exclusion and unanchored/grade/identity controls. No owner acceptance, no browser performance claim. Prior v0.1.100 success 9eae5199-3969-434e-8ef2-015575f5f569 retained as last validated deployment until exact new build succeeds.

### v0.1.103 gate

v0.1.102 exact SHA 3782c9cade99ef6ee1179e31b4e47dd28b89b3d5 Cloudflare 766a4e46-7b9c-48a7-a6fa-bd12d22348c7 stopped FAIL (91/102). v0.1.103 adds fixes and regression assertions; NOT RUN at authoring. No deployed or visual acceptance claimed.


### R97 — GOV-005 count-admission validation
Frozen-source `npm run validate` exit 0: 12 unit suites, 198/198 geometry/source suites, 5382 world records zero failures, typecheck and production build PASS. Five affected tests strict typecheck PASS. All 872 input hashes pass after validation. Actual cache flush regression and 280-frame global synthetic terrain route pass; root-only pressure retains six roots and defers 24 builds. These establish count/structural controls, not byte budgets, browser or GPU performance. R96 mixed shore exclusions and real-world acceptance remain open. Complete R97 register and external evidence archive retain results.

### R98 — streaming admission and byte regression coverage
Registered `sector-pack-invalidation.ts` and `terrain-buffer-budget.ts`, expanded `terrain-cache-admission.ts` and `scene-simulation-routing.ts`. Controlled pending retirement, delayed verifier identity, failed and mismatched detached construction, root-only budget and full 280-frame retained-byte observations. Final outcomes and immutable validation-input hashes in R98 register/archive. Browser shader, GPU, measured process memory and live owner acceptance not implied.


### R99 — optional workload isolation regressions
R98 exact committed Cloudflare build 99248a3e-b230-4b36-b76b-d3662e32f4ba passed 200/200 geometry/source suites, release 0.1.125-alpha and 5382 world records; fresh targeted local baseline seven suites pass. R99 expands existing `deferred-chunk-mirror.ts` unit suite and registers `chunk-inspection-demand.ts`. Controlled stalled optional copies, pre-dispatch invalidation, denial/settlement, real archived chunk directory actor pins, remote map admission, destination reservation, read headroom, stale flush, same-view cache pressure and required eviction controls. Initial full validation intentionally interrupted on discovery of map churn; final evidence recorded separately. Browser WebGL2 capability false on local Chromium/SwiftShader; gameplay smoke blocked. No measured browser storage latency, RAM or GPU savings inferred.

R99 final validation: 201/201 registered geometry/source suites, 12 unit commands, 5382 world records zero failures, release/application/build PASS; all 879 frozen runtime inputs verified. Documentation release preflight repeated after changelog update. Browser WebGL2 blocked; exact results in R99 complete register.


### R100 — title destination regression boundary
`tests/title-destination-catalogue.ts` registers native archived source identity/coordinate checks for every admitted record, country isolation, cross-border membership, category coverage, POI/vista examples, diacritics and manual validation. `tests/scene-input-routing.ts` adds focused native title controls and repeat rejection. `tests/browser/title_destination_ui.py` uses actual production UI modules bundled by locked esbuild and the local archived index in Chromium without renderer or HTTP navigation; verifies DOM paging, exact callback coordinates, busy exclusion, country keyboard/pointer, XR callback, empty results, manual errors, failed entry recovery and mobile layout. Local DOM fixture PASS; local HTTP navigation blocked by administrator, no live WebGL game or XR session exercised. `tests/browser/title_destination_fixture.html`/`.ts` are test-only, not production routes. Full game preview acceptance, physical spawn and loading performance remain independent gates.


### R101 — in-world destination selector and travel modal
Verified exact R100 Cloudflare build c433c599-c18f-4a9f-94c3-08593b43ce8e succeeded on c8aba0e82b8333a3cb1981ad86e9138a57cffc28, release 0.1.126-alpha, 202/202 registered regressions, 5,382 world records zero failures, prescribed Node22.23.5. `tests/atlas-travel-gate.ts` registered in geometry runner: duplicate admission, false/rejection recovery and success-only close. `scene-input-routing.ts` adds pending-map mode exclusion. Actual Chromium fixture `atlas_destination_fixture.ts` mounts both production views with archived index and instrumented terrain/travel callbacks; `atlas_destination_ui.py` checks ID isolation, page/search/category/POI, exact target, pending/failed/duplicate/retry, country keyboard, map inspector, legacy street lookup, camera callback, manual validation, Escape and 1762/650/390 CSS px layouts. Existing title DOM suite passes again. This is a real DOM/2D-canvas integration fixture, not actual reconstructed world, WebGL, XR or teleport physics. Strict application and four affected TS test/fixture checks pass. Final validation result in R101 register.

R101 final immutable runtime-input validation: 203/203 registered suites, 12 unit suites, 5382 records zero failures, build and release PASS; 895/895 input checksums verified after run. Preliminary run interrupted for final responsive CSS/test improvements. Browser WebGL2 capability false; live world acceptance not verified.

### R102 — R101 audit and release
Exact R101 tree replay and 895 frozen inputs matched; fresh targeted regressions and typecheck passed. Negative baseline controls reproduce held-M repeat flipping map state and cancellation invoking release twice. Expanded scene input, spawn preparation, atlas gate and managed XR event fixtures cover corrected lifecycle; actual title/atlas Chromium DOM fixtures include pending XR duplicate prevention and retired atlas behavior. Headset, GPU, real actor traversal and all physical source acceptance remain separate. See R102 register for final validation outcomes.


### R103 — destination handoff re-audit (uncommitted)
Reconstructed R102 exact source tree `5050df4cdf38103301a8aa0919b64e4200b12938`; 897/897 archived frozen inputs matched. Negative controls reproduce reentrant release and release-time cancellation on R102 and stale boolean across await on the intermediate R103 candidate. New spawn/flight tests pass; 10/10 fresh targeted suites, 2/2 Chromium DOM suites, application and strict test typecheck, release preflight and 5382/5382 persistent-world integrity records pass. WebGL and WebGL2 capability probe false; no physical gameplay, headset or GPU evidence. Offline dependency archive recovered; 105/105 required lockfile URL/integrity pairs verified, no dependency change. Full validation result recorded in R103 master register; no acceptance credit added.

Full `npm run validate` completed release/typecheck/12 unit suites/5382 persistent-world records, then was deliberately interrupted during geometry suite 45; 44 preceding suites completed with zero recorded failures. 159 suites were not started and one interrupted. Full validation NOT COMPLETE. Independent production build exit 0, existing bundle-size warning. All 897 frozen input hashes rechecked. No background validation retained. Cloudflare R102 exact SHA build 9385b8ac-e9fb-40e0-91e9-be26edfe67bc success at 2026-12-07T16:46:05.180Z; served preview/gameplay not verified.

### R104 — full R103 recovery and fresh final-candidate gates (uncommitted)
R103 archive reconstructed exact tree `665e8a881d604ec88d25385a12edfe808c0c4cff`; 53/53 manifest-listed member hashes (README not listed) and 897/897 frozen validation inputs match. Fresh serial `npm run validate` R103 exit 0, 204/204 geometry and source suites; final inputs rechecked. Negative early-publication fixture failed on R103 and passed on R104. R104 ran every registered geometry/source command in separate processes using a bounded three-worker runner (same commands, not serial `npm run validate`), 204/204 PASS, plus rerun strengthened flight-return test after final test-only edit. Final `npm run test:unit` 12/12 PASS, app and targeted strict tests typecheck PASS, release preflight PASS, 5382/5382 world integrity PASS, production build PASS, Chromium title/atlas DOM 2/2 PASS. All runtime source remained unchanged throughout R104 geometry execution; two tests strengthened, rerun, no original acceptance cases removed. Actual cache-pressure integration PASS. Three fresh Chromium modes returned WebGL/WebGL2 false. Local Node 22.16.0 and static map parser 5.8.3 differ from prescribed 22.23.5/5.9.3. No live physical, headset, GPU or owner acceptance; historical backlog unchanged.


### R105 — fresh baseline and final-candidate gates (uncommitted)
R104 archive 468/468 members and 897/897 input checksums verified; exact baseline tree `b50d37de15120f9a2d739ecb4608ca5ace49d3f6`. Archived R104 geometry evidence 204/204 intact, five fresh targeted baseline suites and application typecheck pass. R105 reproduced eager RAM demand transfer and expired permit/load authorization on R104; attachment-time cancellation was separately reproduced against the intermediate demand-staging candidate before adding the physical publication guard. Each negative control passes after its repair. Final immutable runtime/test source: exact 204 registered geometry/source commands, separate processes and max three workers, all 204/204 PASS; separate release preflight, typecheck, strict targeted tests, 12 unit suites, 5382 world records, production build, and both actual Chromium DOM fixtures PASS. No serial aggregate npm run validate claimed for R105. Final 897/897 frozen input checksums: 887 unchanged and ten intended source/test changes. WebGL/WebGL2 unavailable in default and both SwiftShader modes; no physical, XR headset, GPU or owner acceptance.


### R106 — postcommit retirement and callback ownership validation (uncommitted)
R105 archive 474/474 members, reconstructed tree `04e7ebd20115b4f2f332c7bfe3a706affa40758c`, and 897/897 input checksums verified. Five fresh baseline suites and application typecheck PASS. Two original negative controls reproduce postcommit cancellation and a reentrant readiness flush against R105, then pass on R106. Actual Three.js manager, repository/cache and spawn coordinator test also verifies all geometry disposal attempts and explicit diagnostic error reporting. Strict targeted tests, application typecheck, 12/12 unit suites, 5382/5382 persistent-world records, 204/204 exact registered geometry/source commands (bounded parallel runner), production build and title/atlas Chromium DOM suites PASS. 898/898 final input hashes, including the new module, independently replayed. No serial aggregate validation or physical acceptance claimed. WebGL/WebGL2 unavailable in three Chromium configurations.


### R107 — immutable retirement ownership and failure reporting validation (uncommitted)
R106 archive 468/468 listed member hashes, exact candidate tree `4a8540e4972ce633c09c85074f87c72c1568cc40`, and 898/898 frozen validation inputs pass. Five fresh baseline and repaired targeted suites plus application typechecks pass. Two negative controls reproduce callback-mutated scene traversal and a throwing source failure observer against R106; repaired production fixtures pass. Supplementary CPU test confirms deduplicated sign geometry/material/texture disposal and snapshot-based debug cleanup under removal callbacks. Fresh 204/204 registered geometry/source commands (bounded parallel runner), release preflight, application and strict targeted test typechecking, 12/12 unit suites, 5382/5382 world records, production build and both Chromium DOM suites pass. Final 898/898 frozen inputs, 894 unchanged plus four intended changes; independent cumulative reconstruction. No full serial aggregate command or physical acceptance claimed. Three fresh WebGL/WebGL2 probes unavailable. Native directory extent audit is research only, not measured memory.

### R108 recovery / R109 — release candidate re-audit
R107 archive 473/473, exact index tree d213fe733a0e1647139e4160a84f297a42bc3c13 and 898/898 archived frozen inputs verified. Fresh baseline application typecheck and production chunk replacement fixture PASS. Diagnostic reentrant flush negative control FAIL on R107 then PASS after repair. New independent collector/ledger fixture PASS (236 unique bytes; 252 observed peak), real manager/retirement and telemetry routing PASS. All 205/205 registered geometry/source commands passed in separate bounded parallel processes. Release consistency v0.1.128-alpha, application and strict targeted tests typecheck, 12/12 unit suites, 5382/5382 persistent-world records, production build, and title/atlas actual Chromium DOM 2/2 PASS. 901 frozen inputs verified at re-audit; no runtime edits after starting final geometry commands. 105 locked Linux x64 archives matched lockfile URL/integrity and installed versions; offline direct archive extraction used instead of network npm ci. Local Node 22.16.0 and static parser TS 5.8.3, not pinned 22.23.5/5.9.3. Three fresh WebGL/WebGL2 probes false; real gameplay, headset, GPU performance and visual acceptance NOT VERIFIED. No serial aggregate npm run validate claimed. Cloudflare previous R102 exact SHA successful, served preview DNS blocked. Commit authorized, publication and deployment evidence separate.


## R110 physical source witness
`resident-building-road-context.ts` registered in the existing geometry runner. Baseline FAIL (visible pavement and exact road support under co-resident West Canal building); corrected PASS including same-ID neighbor replacement, owner transfer, removal/readmission, no double building and duplicate-owner rejection. Independent 97-pack source screen reproducible with pyproj 3.7.2 / Shapely 2.1.2; separate full archived one-owner road build confirms witness support 1 -> 0 with stored terrain. Read the R110 full execution register for actual gate outcomes; no surveyed current street dimensions or live gameplay acceptance.

## R111 symmetric physical boundary controls
Verified exact R110 tree and archive/frozen inputs (457/457, 904/904). Fresh R110 West Canal and construction-dependency PASS. Original four-tread negative control FAIL; repaired production fixtures PASS at three latitudes, including neighboring footprint, park instance, milepost, duplicate source rejection, removal/retry, source immutability and unaffected bundle retention. Initial broad-context replacement run killed in cgroup; unchanged test passes after dependency selection repair. Initial strict test typing and archive map invocation corrected. Fresh 207/207 registered commands PASS, bounded parallel; separate release, app/strict typechecks, 12/12 unit suites, 5382/5382 world records, production build PASS. No new DOM, live WebGL, XR or GPU execution claimed. Exact evidence in R111 archive.


## R112 — Mandatory binary64 precision gate

Owner directive: 64-bit mandatory everywhere, no 32-bit exception approved. See [complete precision audit and migration gate](numeric-precision-audit.md). Phase 1 now includes explicit precision tracing and versioned data migration planning. Strict gate FAIL/BLOCKED; renderer replacement and nonphysical encoded-format scope require architectural decision. Preserve R110/R111 repairs and all 139 requirements/118 aliases. No runtime migration or physical acceptance claimed.

### R113 native reference gates

`python scripts/testRenderer64.py` (GCC), `CXX=clang++ python scripts/testRenderer64.py`, `python scripts/testRenderer64.py --sanitize`, `PYTHONDONTWRITEBYTECODE=1 python tests/native/test_precision_inventory.py`. Native build/test scope independent of legacy web release. Hardware, physical gameplay and strict whole-engine gates remain separate. See [native renderer ADR](native-renderer64.md) and R113 complete register for outcomes.

## R118 — exact replay and slope endpoint controls

Full R117 tree `ee8344307e2188120f216b1facf1c5b5382e79eb` verified. Near-perpendicular fixture fails R117 and passes R118. Nine native compiler/sanitizer runs, nine registered source JS commands, release preflight and 5382 persistent world records pass. npm ci offline and online fail; no fresh full geometry, unit, app typecheck, browser or build result. Strict precision remains FAIL/BLOCKED.

## R119 — inclusive clip boundary and cumulative checkpoint

Reconstructed R118 exact tree `aaa0d8d88abf3b93a8227dc1d79ab2ae678cd293`, verified uploaded package and frozen inputs. Both new renderer and support regressions fail before repair; all nine native configurations pass after repair. Nine dependency-free registered source geometry commands, three dependency-free unit commands, precision-inventory negative controls, release preflight and 5382 world records pass. Strict precision audit returns 1 (FAIL/BLOCKED); npm offline/online acquisition fails; no locked app TypeScript/TSX/Vite installed. Full 209-command geometry suite (only nine executed), full 12-command unit suite (only three executed), application/strict typecheck, production build, browser, native GPU and player acceptance not completed. Candidate version 0.1.129-alpha, local commit only; CI/deployment not run for candidate.


## R120 — canonical projected depth

R120 replaces projected depth evaluation to make identical face permutations and exact-on-edge sloped depth deterministic within the reference build. Original winding, exact constant depth, strict clipping, stable ID policy and prior slope/normal fixes retained. Both new regressions fail R119 and pass R120. Nine native configurations, nine source-only commands, three unit commands and all 5,382 world records pass. Full legacy validation and strict precision still blocked. No commit, deployment or next phase.

Fresh native matrix GCC/Clang/nonrecovering ASan/UBSan 9/9 PASS; exact lockfile cache absent and current DNS registry lookup fails. Strict precision FAIL/BLOCKED, remaining legacy geometry/unit/typecheck/build and GPU/player gates not verified. See [complete R120 register](milestone-1-master-repair-register-r120.txt).


## R121 — reference camera and dependency recovery

R121 repairs the native reference camera basis: construct the cross product from independently power-of-two-scaled source directions before unit normalization, explicitly reject zero/nonrepresentable directions and a collapsed perspective scale. R120 accepted proportional vectors (1,2,3) and (11,22,33) and a smallest-positive binary64 FOV; both now reject. Six collinear cases, three scaling cases, valid camera and two malformed packet controls pass; existing R120 depth and other native regressions retained. The actual locked package inventory is 199 entries, 105 Linux x64/glibc payloads, 94 incompatible optional entries excluded. Default cache contains none; alternate system cache contains only seven exact payloads across the full lock. Registry DNS/proxy unavailable. New optional locked-payload recovery utility verifies SHA-512 and exact lock identity; synthetic collect and offline npm install pass, real acquisition NOT RUN. Nine native configurations, nine source-only commands, three unit commands, world integrity and release preflight pass. Strict precision and full legacy gates remain blocked; no publication or phase advancement.

[Complete R121 register](milestone-1-master-repair-register-r121.txt).

Run `python scripts/lockedNpmRecovery.py inventory --lock package-lock.json`; on a connected machine run `collect --lock package-lock.json --archive locked-npm-linux-x64.zip`; on Linux runner run `seed --lock package-lock.json --archive locked-npm-linux-x64.zip --cache /path/to/isolated-cache` then `npm ci --offline --cache /path/to/isolated-cache --no-audit --no-fund` using pinned Node. Check actual install/build exit status; transfer alone proves no application result. `python tests/native/test_locked_npm_recovery.py` is synthetic. The collector needs a hard-link-capable destination filesystem and Python 3.8+. It is not an app dependency or automatic CI modification.


## R122 — shared compensated determinants and validation boundary

R122 replaces cancellation-sensitive 2x2 determinants in shared native vector cross products and projected triangle edge weights with symmetric explicit binary64 FMA residual compensation for close finite products. R121 rejected a valid near-parallel camera and a nonzero-area face (exact determinant 2^-54); independently retaining R121 projected weights returned 1 m instead of 2.5 m for an exact dyadic sloped interior fixture. R122 passes positive/negative controls, preserves winding, collinear rejection, exact shared edge, near/far and prior regressions. Not a general exact-predicate or production performance claim. R121 recovery followed a redirected URL before rejection; R122 denies redirects before the second request. Loopback and synthetic offline npm ci pass. All nine native configurations, nine source-only geometry commands, three dependency-free unit commands, 5382 world records and release preflight pass. Full locked web validation remains blocked by unavailable registry/cache; strict precision FAIL. Cloudflare exact R109 preview build a4df85ec-178e-459f-b87b-21162dfd222a succeeded; no R122 cloud build, commit, deployment or next phase. Owner cannot download to PC; use an online file/runner route only, no local collector requirement.

[Complete R122 register](milestone-1-master-repair-register-r122.txt).


## R123 — published baseline and fresh native re-audit

R123 verifies the exact published R122 tree `9190b624b60c09d2d908a85970e20522e4f2dddf` at GitHub SHA `57d5cabdccf89a516f74733121d1928305e3bc59`, v0.1.129-alpha. Cloudflare engineering build `2d7bd07d-37c4-4f03-af16-1e73f580b1ad` succeeded at 2026-12-07T23:16:53.610Z: pinned Node 22.23.5, 105 locked dependencies, application typecheck, 12 unit commands, 209/209 geometry, 5382/5382 world records, production build and preview release checks. Owner-supplied manifest matches the actual build log. Hosted evidence applies to R122 only. R123 reproduces the absent physical participation contract: a visible nonsolid overlay is classified as supporting geometry in the unclassified R122 index. Explicit solid/visual-only roles now filter before physical ray depth/ties; render visibility and genuine solid blockers remain. One immutable triangle/BVH owner; terrain bed explicitly solid; R64SCN1 render packet remains solid-only legacy transport. Native finite civil strip constructor accepts explicit WGS84 boundary stations, ellipsoid heights, required role, source feature key and SHA-256 provenance, primitive ID range and caller edge/triangle budget. No inferred width, global footprint reconciliation or persistent civil asset claims. Archived Craig Street width fixture (7 m, not independently surveyed), five global dateline controls, exact shared seams, outside rejection and 12 invalid controls pass. Fresh 12/12 native compiler/sanitizer configurations, 9/9 source-only geometry, 3/3 dependency-free unit, world integrity, release identity, precision controls and synthetic recovery pass. R123 whole-engine precision FAIL; local complete web validation unavailable, native actor/GPU and owner acceptance open. R123 uncommitted; no permanent assets, version/lock or deployment changes.

Cloudflare output warns that some minified bundles exceed 500 kB and preview deployment installs unpinned wrangler@4.171.1. Record as operational/performance/reproducibility risks; not repair or acceptance claims. Strict test-only typecheck, DOM/browser player, GPU, XR, native actor contacts, scientific terrain and owner acceptance remain NOT RUN/NOT VERIFIED. Local Node 22.16.0 and lexical map parser 5.8.3 (not prescribed 5.9.3); no substitute for locked app compiler. Source-only tests were actually executed; hosted R122 results not conflated with R123. See [register](milestone-1-master-repair-register-r123.txt).


## R124 — bounded open-strip topology admission

R124 reproduces an R123 open strip whose final cell duplicates its first despite all cells having locally outward winding. New `native/civil64/stripFootprint.hpp/.cpp` validates the emitted open strip in one bounded tangent chart: positive projected face orientation, simple perimeter, adjacent backtrack rejection, deterministic x-sorted edge sweep with explicit comparison budget. `buildStrip` now requires `FootprintLimits` (radius in metres, uint64 max_pairs); no geometry modification or tolerance widening. A nonidentical overlapping revisit, coincident closed ring, radius and work exhaustion reject; valid curved strip, five dateline fixtures, independently generated seam, archived Craig Street controlled dimensions and visual/solid separation pass. GCC/Clang/nonrecovering ASan/UBSan 12/12; 17 invalid civil controls; nine source-only geometry commands, three unit commands, 5382 world records, release identity, precision negative controls and synthetic npm recovery pass. Strict precision FAIL; full R124 web/strict test/browser/native GPU/actor acceptance not run. Published R122 SHA 57d5cabdccf89a516f74733121d1928305e3bc59 and Cloudflare successful build 2d7bd07d-37c4-4f03-af16-1e73f580b1ad verified unchanged. Reference open strips only; closed rings, grade-separated or cross-feature topology and source truth require separate admission; no universal exact-predicate or performance claim. No new commit, permanent asset, dependency or release change.

[Complete R124 register](milestone-1-master-repair-register-r124.txt).


## R125 — actual civil face connectivity admission (uncommitted)

R125 reproduces a public footprint validator contract defect: R124 reused presumed station endpoints without validating all actual supplied faces. A malformed repeated vertex was accepted by the expanded native test. Validate finite, exact 3D equality of both previous station endpoints and both shared diagonal endpoints before projecting each next station; no snapping, tolerance or geometry mutation. Seven new direct malformed-face controls (six independently displaced endpoints, one NaN), valid direct admission, 24 total civil negative controls, prior curved/open, overlap, seam, Craig Street, role and five dateline fixtures pass. Fresh GCC/Clang/nonrecovering ASan/UBSan 12/12; nine source-only geometry commands, three unit commands, 5382 world records, release version, precision negative controls and synthetic npm recovery PASS. Strict precision FAIL; full R125 locked web/strict test/browser/native GPU/actor acceptance NOT RUN. Published R122 SHA 57d5cabdccf89a516f74733121d1928305e3bc59 and Cloudflare build 2d7bd07d-37c4-4f03-af16-1e73f580b1ad success verified unchanged. No new commit, permanent asset, dependency or release change; no phase advancement. Direct connectivity is not a cross-feature topology, grade, source survey or exact-predicate guarantee.

[Complete R125 register](milestone-1-master-repair-register-r125.txt).


## R126 — bounded exact-sign civil topology predicate (uncommitted)

R126 independently reconstructs R125 tree `9ef5df1df1563b89bea6d7feaf901af940e566f9`; R125 footprint validation rejects a valid thin planar strip as boundary backtracking because coordinate subtraction rounds away a 2^-55 m separation before the compensated determinant. Replace all strip orientation tests with `native/math64/orientation2d.hpp`: a conservative separated-determinant filter, then error-free two-sum and FMA product expansions of the six original-coordinate products for uncertain signs. Fixed 12-double stack storage; represented chart coordinates zero or absolute value in [2^-200, 2^200], IEEE round-to-nearest, no fast-math/reassociation/contraction. Out-of-domain values explicitly reject. Exact sign is for the represented chart, not unrounded WGS84/projection coordinates, and not a general 3D intersection predicate. No geometry, epsilon, datum, IDs, or physical-role changes. Actual R125 regression exits nonzero with `civil footprint boundary backtracks`; repaired thin-strip control passes, as do the prior 24 negative civil controls, Craig Street controlled fixture and five dateline cases. Independent Python Fraction oracle (test only) evaluates 22,628 represented triples: 9,530 negative, 3,569 collinear, 9,529 positive; C++ tests all six permutations (135,768 checks/configuration) and four domain-rejection controls. Fresh GCC, Clang and nonrecovering ASan/UBSan 15/15 across renderer, terrain, support, civil and orientation. Nine source-only geometry commands, three unit commands, 5,382 persistent world records, release version, precision controls and synthetic locked npm recovery pass. Strict precision FAIL; full R126 web/strict test/browser/GPU/actor validation NOT RUN. Published R122 commit and successful Cloudflare build verified unchanged. No production performance or live gameplay acceptance claim. No new release commit, permanent asset, dependency or release change. No phase advancement.

[Complete R126 register](milestone-1-master-repair-register-r126.txt).


## R127 — enforced orientation execution contract

R127 reproduces an exact-sign contract violation under a non-nearest FP mode: R126 yields +1 instead of zero for two identical represented points under FE_TOWARDZERO. New `std::fegetround()` guard rejects all unsupported modes before orientation arithmetic and leaves caller mode unchanged. New regression fails R126, passes R127; all 15 native configurations PASS, 407,304 rational oracle checks with zero mismatches, 3 rounding-mode controls per orientation configuration. Source-only 9 geometry + 3 units, world 5382/5382, release consistency, precision negative controls and synthetic recovery PASS. Strict precision FAIL; full locked R127 web/strict test/browser/GPU/actor gates NOT RUN. No geometry, assets, dependencies, version or deployment changes. Exact R122 GitHub/Cloudflare baseline verified. [Current handoff](continuation-state.md).

[Complete R127 register](milestone-1-master-repair-register-r127.txt).


## R128 — bounded shared road corridor admission

R128 audits the exact R127 archive/tree and prior orientation/civil behavior; no new defect reproduced in that tested numerical scope. Within active Phase 1, replace isolated-strip-only admission with shared `validateGridFootprint` for finite explicit road corridors. `buildStrip` delegates to the same single-band path; private `stripConstruction.hpp` draft is only consumed by the single-strip and corridor constructors, and cannot be published before final admission. `corridor.hpp/.cpp` accept station-major WGS84 boundaries with explicit ellipsoid heights, ordered semantic bands, feature/source key and digest, role and bounded total IDs/triangles/edge/radius/sweep policy. Validate actual ECEF cross-band seams, all positive common-chart faces and the complete perimeter including terminal intermediate vertices. Owner divided-road policy requires equal opposing groups of >=2 supplied lanes per side, contiguous lane groups, one distinct median; reject interior sidewalks and missing/invalid lanes rather than widening or inventing source data. Direction ordering is independent of driving side. The archived Central American Boulevard fixture uses records w_375406276 and w_25981989 (both stored width 7 m), interpolated source centrelines and controlled derived 3.5 m lanes, 1.5 m sidewalks, 2 m ellipsoid height and visual-only median role, not surveyed widths/grades or real median classification. All 28 faces/24 vertices compared to independent ECEF oracle; 14 visible probes, 12 solid probes, 2 visual-only physical misses, 12 cross-band seam cells. Measured carriageway widths 7.0000021925–7.0000021960 m, derived median gap 3.3153906652–3.4874530119 m. Independent translated strip is individually admissible but rejected as an inconsistent corridor; 17 negative controls, undivided lane, exact terminal uint64 ID, five synthetic 3+3 dateline fixtures with reverse direction ordering PASS. All 18 GCC/Clang/nonrecovering ASan+UBSan configurations across renderer, terrain, support, civil, orientation and corridor PASS; 407304 orientation checks, 9 source-only geometry, 3 dependency-free unit, 5382 world records, release consistency, precision inventory controls and synthetic recovery PASS. Strict precision FAIL; locked web/typecheck/build, browser, GPU and actor acceptance NOT RUN. This is an experimental reference constructor, not real-world lane reconstruction or live browser repair. No source assets, lockfile, release or deployment changes. Cross-feature topology/closed rings, grade-separated junctions, actual source boundary acquisition, curb walls, traffic, role-aware persistence and actor contact remain open. No formal phase advancement.

[Complete R128 register](milestone-1-master-repair-register-r128.txt) · [Current handoff](continuation-state.md).


## R129 — anchored corridor source evidence

The source qualification and native admission implementation is specified in [R129 source readiness and admission contract](corridor-source-readiness.md) · [Complete R129 register](milestone-1-master-repair-register-r129.txt) · [Current handoff](continuation-state.md).

R129 independently recovers R128 tree `6d7ee348b9c998c0fdb373fbf022f594c6b3bf17`, verifies 103 archive and 956 frozen checksums, and reruns the prior GCC corridor/civil suites successfully. No new defect reproduced in that scoped R128 audit. Add `native/civil64/corridorEvidence.hpp/.cpp`: explicit station anchors with separate horizontal and ellipsoid-height evidence, one ECEF chord width claim and tolerance per band, retained evidence basis/key/digest, bounded interpolation between anchors and per-band chord closure before invoking `buildCorridor`. Unknown or inconsistent evidence rejects; no inferred widths, lane counts, datum, survey certification or automatic widening. Anchored coordinates are unchanged; derived vertices retain original anchor indices and fraction. Longitude interpolation uses the shortest branch in a bounded <=1 degree chart, not an exact geodesic. Controlled archived-derived 2+2 fixture: 18 anchors, six derived lane boundaries, 21 width claims, 28 triangles, max chord error 1.3672045717783021e-9 m and vertex oracle error 1.3678800314664841e-9 m, 14 visible/12 solid/2 visual-only probes, 14 negative controls, all-explicit and dateline controls. These are numerical fixture errors, not real survey errors. New generic read-only `scripts/narco/auditCorridorSourceReadiness.py` census: 97 Belize legacy JSON packs, 47,342 road occurrences, 38,283 unique exact-record IDs, zero multiple full-record variants; none carries the checked width provenance, lane count, sidewalk tag or third coordinate field. Both R128 archived boulevard records lack these fields. This does not characterize original OSM or earlier reconciled source archives. Prior R128 controlled lane/height assumptions remain controlled only. All 21 native GCC/Clang/nonrecovering ASan+UBSan configurations across seven suites PASS, 407,304 orientation checks, 9 source-only geometry, 3 units, 5,382 world records, release consistency, precision inventory controls, synthetic npm recovery and two census test methods PASS. Strict precision FAIL; full locked web/typecheck/build, browser/GPU/actor acceptance NOT RUN. No assets, dependencies, version, branch or deployment changes. No formal phase advancement. The next task is to acquire/reconcile raw source-backed horizontal boundary/width and vertical evidence with explicit metric/uncertainty, then feed qualified stations into this adapter. Cross-corridor/ring/junction/grade ownership, persistent roles and actors remain open. No claim of production reconstruction or gameplay repair.


## R130 — retained native source recovery

R130 recovers exact R129 tree `7e9e7a9bfe4e38d348d8539749c56140db0fab92`, 116 archive and 962 frozen checksums; fresh R129 GCC evidence suite PASS. Reproduce three source-census defects: duplicate JSON chunk key silently erases roads, malformed numeric/geographic coordinates and empty coordinate arrays are accepted. Replace permissive parser/line admission with shared `scripts/narco/sourceEvidenceJson.py`: reject duplicate keys, nonfinite and out-of-range coordinates, booleans/strings, short/degenerate lines, duplicate chunk ownership and local road membership. Preserve exact archived source; corrected full 97-pack census is byte-identical to R129 (47,342 occurrences, 38,283 unique). New `auditRetainedCorridorEvidence.py` audits three retained native extracts and exact source identities: 651 occurrences, 634 unique roads, 17 identical duplicates, 3,168 unique shared source nodes, no conflicting records or node locations, all marked complete. 366 type-estimated widths, 267 lane-derived estimates, one explicit OSM width tag; 267 raw lane tags, two right-side sidewalk tags, one elevation tag, zero fully 3D records. Both R128/R129 boulevard source IDs have raw `lanes=2`, `oneway=yes`, concrete and 7.2m lane-derived estimate, vs legacy 7m unknown provenance. No measured chord, lane boundary, sidewalk/median extent or ellipsoid height established. Recover exact original compact catalogue manifest via `recoverNativeCatalogueManifest.mjs`; 2,524 bytes SHA256 `43fe2de950cf52bfdc24fc4435d0442037ef2a0da8507b2b9e59d130cad254ce`, matches independent historical materialization receipt and retained sidewalk fixture. Pretty copy `542dafa2e3b4e6e48918976933d95dae80b5d2507a03fc4d68a74c508def32ea` preserved. Both original PBF copies and native source catalogue ZIP located in `/10-99` Library folder; two materialization calls covering six files returned no artifacts, authorization error on each. Exact raw PBF bytes and NDJSON table validation remain BLOCKED; no substitution or inferred survey. New tool optionally verifies original PBF bytes if supplied; does not re-extract or certify. Fresh 21 native configurations, 407,304 orientation checks, 9 source-only geometry, 3 prior units, 5,382 world records, release, precision inventory controls and synthetic npm recovery PASS. Eight Python source-audit methods and standalone manifest recovery regression PASS; strict precision FAIL (26 candidates and legacy elevation). No native runtime source, public assets, release, dependencies or remote branch changes. Full locked web/typecheck/build and browser/GPU/actor acceptance NOT RUN. No formal phase advancement. See [retained source recovery](retained-corridor-evidence.md).


## R131 — retained evidence replay and release audit

R131 reproduces R130 accepting a 700 m numeric road width with an unchanged two-lane estimate. The retained audit now invokes a single offline Node batch to replay the original roadSemantics.mjs and roadWidthDefaults.mjs policy for each unique record. Exact represented width, evidence basis/value, lane count and raw highway/aeroway classification must agree. Seven negative width/provenance controls and three positive width-basis controls pass; all 634 unique retained records (651 occurrences) replay unchanged. This is global source admission, not a survey or geometry reconstruction. Three original source files located in Library still fail raw-byte authorization; no replacement extract used. R130 published tree exact, 20/20 outer checksums, 971/971 frozen inputs; exact GitHub SHA and Cloudflare build success 2026-12-08T16:18:23.672Z, owner-provided release manifest matches. Fresh nine Python audit methods, manifest recovery, road semantics, release identity, 5,382 world records, 21 native configurations and 407,304 orientation oracle comparisons pass. Strict precision FAIL; full local locked web build/typecheck and runtime/owner smoke NOT RUN. No physical geometry, permanent world assets, dependency versions or release changes. No formal phase advancement.


## R132 — shared native road metadata admission

R132 audited R131 exact candidate tree `4091150ca00e2036ae50b130ead8cf46dab342dc`, 40 package checksums and 1,153 source checksums; fresh nine prior Python methods PASS. R131 accepted five actual archived-record mutations (direction, bridge, sidewalk side, surface, junction). Replace width-only replay with shared `roadRecordSemantics.mjs` producer/admission used by extraction, catalogue construction, rehashed catalogue validation and retained audit. Required and optional fields, exact width provenance, classification, name/ref, bridge/surface, lane/service/direction/junction/sidewalk attributes now match the producer; no defaulting missing metadata or silent normalization. All five reproduced mutations reject, eleven new retained metadata negative controls and one positive fixture pass, 634 actual unique records/651 occurrences and the 97-pack census replay byte-identically. Synthetic raw/zlib PBF catalogue round trips and rehashed corrupt bridge rejection pass; no original source PBF decode. Fresh ten Python audit methods, source semantics/civil/site/manifest tests, 5,382 world records, release consistency, precision inventory controls, 14/14 optimized GCC/Clang native configurations and 271,536 orientation permutations PASS. Sanitizer matrix interrupted by execution timeout (not verified); strict precision FAIL (26 lexical candidates; 262,144 legacy samples, 821 saturated); full locked application build and actual browser/GPU/actor/owner acceptance NOT RUN. No physical geometry, permanent assets, dependency versions, release or remote changes. Raw PBF and catalogue retrieval again denied. No phase advancement or additional milestone credit.

[Evidence and commands](r132-road-semantics-audit.md).


## R133 — canonical source admission and preservation

R133 reproduces R132 accepting rehashed NDJSON with conflicting duplicate bridge keys. Replace all schema-1 catalogue read boundaries with fatal UTF-8/canonical JSON and LF row admission; manifest, membership, overview/search and NDJSON all validated. Synthetic PBF round trips and malformed controls PASS; 634 retained roads and 97-pack census replay exactly. New 20-record source registry: 5 repository bytes verified, 15 blocked, no invented backup links. Fresh 21/21 native configurations, 407,304 orientation checks, 10 source-only geometry fixtures, manifest recovery, 14 Python audit methods, world 5,382/5,382 and release PASS. Strict precision FAIL; original-source bytes BLOCKED, locked app/browser/GPU/actor/owner NOT RUN. No permanent world/runtime/dependency/release changes or phase advancement.

[Audit](r133-catalogue-audit.md) · [Source registry and owner recovery policy](source-registry.md) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r133.txt).

## R134 — current source identity continuation

Both prior failure controls reproduced; fresh 21 native configurations, 15 Python methods, 10 source-only geometry, four additional dependency-free JS fixtures, world 5382 and release pass. Strict precision FAIL, offline install ENOTCACHED, full app/browser NOT RUN.

[Audit](r134-source-identity-audit.md) · [Current handoff](continuation-state.md) · [Complete register](milestone-1-master-repair-register-r134.txt).


## R135 — spatial source membership

Fresh 21 native configurations, 15 Python methods, source-only geometry and dependency-free fixtures, 5,382 world records; strict precision FAIL. Full app NOT RUN, no owner acceptance. See [audit and contracts](r135-spatial-membership-audit.md), [evidence](r135-spatial-membership-evidence.txt), [current handoff](continuation-state.md).


## R136 — represented native terrain axes

R136 baseline checks, two actual failure reproductions, fresh 21 native configurations, 407304 orientation comparisons, 15 Python methods, 14 dependency-free JS fixtures, release and 5382 world records PASS. Strict precision FAIL; full app, browser and hardware not run.

[Audit](r136-terrain-axis-audit.md) · [Evidence](r136-terrain-axis-evidence.txt) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r136.txt).


## R137 — scoped continuation

16 negative controls per compiler mode (48 total), prior nearest positive terrain tests and all 21 native configurations PASS. 407,304 orientation comparisons, 15 Python methods, 14 dependency-free JS suites and 5,382 world records PASS; strict precision FAIL; browser/GPU/actor NOT RUN. [Audit](r137-terrain-rounding-audit.md) · [Evidence](r137-terrain-rounding-evidence.txt) · [Complete register](milestone-1-master-repair-register-r137.txt).


## R138 — scoped continuation

R138 audited exact R137 tree `031cff43683e6d4c8c2108da6f24d0e856ced1f9` (75 package and 1,182 source checksums PASS). Fresh R137 terrain suite PASS. Reproduced 18 unsupported-rounding admissions across TriangleIndex construction, trace, traceSurface, tracePhysicalSurface, physics64::probe and render under three non-nearest modes; all reject after shared spatial and render-entry guard integration, preserving caller mode. Added role-aware diagnostic R64SCN2 scene serialization: exact binary64 geometry and uint64 IDs/roles, legacy R64SCN1 read remains explicitly all-solid, unknown roles reject before publication; independent octet round-trip and actual visibility 2 m versus solid support 4 m at four coordinate offsets, 28 malformed controls per configuration. All 21 native configurations PASS, 54 new rounding checks, 84 packet negative controls, 407,304 orientation comparisons, 15 Python methods, 14 dependency-free JS fixtures, release and 5,382 world records PASS. Census, retained extracts and source registry byte-identical to R137. Strict precision FAIL: 26 runtime lexical candidates, 262,144 legacy elevation samples, 821 saturated. Original PBF/catalogue raw authorization denied; no original DEM recovery. No permanent assets, browser gameplay, dependency or release changes. Full locked app/typecheck, GPU, actor, browser and owner acceptance NOT RUN. No phase advancement; historical partial 8/139 (5.76%), formal 0/139; ETA unavailable. GitHub R130 SHA unchanged, exact Cloudflare build SUCCESS; seven reporting automations paused. No candidate commit or deployment.

[Audit](r138-spatial-role-audit.md) · [Evidence](r138-spatial-role-evidence.txt) · [Full register](milestone-1-master-repair-register-r138.txt).


## R139 — resident geometry and diagnostic frame shape

All 21 native configurations and scope-specific tests passed; strict precision fails and application/browser gates not run. [Audit](r139-residency-audit.md) · [Evidence](r139-residency-evidence.txt) · [Full register](milestone-1-master-repair-register-r139.txt).


## R162 — staged engineering continuation

R161 exact six optimized GCC native runners pass; R162 exact changed code 18/18 native configurations PASS (six optimized GCC, six optimized Clang, six Clang nonrecovering ASan/UBSan). Exact negative baseline fails; raw log archive retained. Full application locked dependencies unavailable, offline npm ci ENOTCACHED; no local full build/typecheck/browser acceptance.

[Audit](r162-stream-capacity-audit.md) · [Evidence](r162-stream-capacity-evidence.txt) · [Dependency delta](r162-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r162.txt).


## R163–R164 engineering continuation

R164 reran both prior recovery regressions and new portable transfer regression PASS, actual seven exact tarballs restored, incomplete 98-missing assembly rejected, fresh complete GCC renderer exit 0 and 5382 packaged records PASS. R163 scoped tests retained. Whole application NOT RUN, original sources blocked, owner NOT VERIFIED.

[R163 audit](r163-locked-payload-audit.md) · [R164 audit](r164-locked-transfer-audit.md) · [Exact inventory](r163-locked-payload-inventory.json) · [Evidence](r164-validation-evidence.txt) · [Complete register](milestone-1-master-repair-register-r164.txt).


## R165 cumulative engineering checkpoint

R165 fresh three recovery suites and exact lock-version transfer replay PASS; previous R162/R164 native and world evidence retained, not rerun. Independent content-level release consistency PASS. Full local application NOT RUN; hosted exact commit gate separate.

[Release audit](r165-release-audit.md) · [Raw evidence](r165-validation-raw.txt) · [Complete register](milestone-1-master-repair-register-r165.txt).


## R166 — staged continuation (2026-12-10)

R166 scoped helper and terrain checks passed in GCC, Clang and Clang ASan/UBSan (six configurations). Full native runner and candidate application validation not run.

Evidence: [audit](r166-stream-end-audit.md), [validation](r166-validation-evidence.txt), [dependency delta](r166-dependency-delta.md), [repair register](milestone-1-master-repair-register-r166.txt), [continuation state](continuation-state.md).


## R167 — exact scoped integration replay

R166 native integration PASS. R167 optimized GCC 6/6 native runners PASS, scoped Clang ASan/UBSan helper and cross-reader integration PASS. Layered support 270/270, six adjacent browser-source collision suites PASS via Node 22.16.0 type stripping. Combined full pinned application, full geometry, world validation, production build and deployed/owner acceptance NOT RUN/NOT VERIFIED. [Continuity audit](r167-continuity-audit.md) · [Stream audit](r167-stream-mask-audit.md) · [Evidence](r167-validation-evidence.txt) · [Dependency delta](r167-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r167.txt) · [Map](generated-file-map.md)


## R168 — exact re-audit and expanded vertical-support regression

147 archive checksums, 83 native/fixture and 45 browser exact source identities; prior original 270/270 plus six adjacent PASS. Native helper 39/39 and integrated codec regression PASS fresh GCC optimized. Expanded fixture baseline 99/378 failures, corrected 378/378 PASS and six adjacent PASS. Strict supplemental TS5.8.3 closure exit 0 after recovering six exact declaration inputs. Full pinned app/typecheck/geometry/world/build/browser NOT RUN; deployed/owner NOT VERIFIED. Prior six native optimized runners and sanitizer matrix historical only. [R168 audit](r168-vertical-query-audit.md) · [Evidence](r168-validation-evidence.txt) · [Dependency delta](r168-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r168.txt) · [Map](generated-file-map.md).


## R169 — prior exact recovery and public-query regression

153 archive checksums, 83 native and 51 browser input identities matched. Native helper 39/39 and actual decoder integration PASS fresh. New actual collision fixture R168 baseline 705/1247 failures, R169 corrected 1247/1247; seven prior browser fixtures PASS, supplemental strict TS5.8.3 and runner syntax PASS. Four exact source blobs staged. Full pinned application/geometry/world/build and complete native matrix NOT RUN; live and owner acceptance NOT VERIFIED. R165 hosted exact build and active version freshly reverified, not R169 validation. [R169 audit](r169-collision-query-audit.md) · [Evidence](r169-validation-evidence.txt) · [Dependency delta](r169-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r169.txt) · [Map](generated-file-map.md).


## R170 — resumed release validation

R170 resumed fifth-round release v0.1.138-alpha: prior preparation tree eee98fdd41e3a8c14602a9f7880b2825cac18dd6 recovered exactly, with seven version/changelog changes relative to R169 and no source loss. Corrected the interrupted knowledge staging operation using small explicit tree entries. Reverified 179 recovery checksums and 136 source/fixture hashes, independent remote fingerprints, eight fresh browser-source fixtures (1247 admission,378 layered,6 adjacent) and supplemental strict TS5.8.3 PASS. Prior R170 six optimized GCC native runners' retained exit files/logs verified (six exit 0); full native matrix not rerun in this resume. Independent release content parity PASS (139 canonical headings,8 retained notes, version-only lock/package). Older local R153 release preflight files rejected as stale, original Node release preflight and full pinned local application NOT RUN. Hosted validation remains a separate gate. No new geometry or dependency packages. Source registry last 5/20, historical strict precision FAIL/BLOCKED,8/139 partial,0/139 formal,118 aliases. Commit/deployment identity requires external verification; no physical acceptance or ETA.

[Release audit](r170-release-audit.md) · [Evidence](r170-validation-evidence.txt) · [Dependency delta](r170-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r170.txt) · [Map](generated-file-map.md).


## R170 exact hosted and offline dependency evidence

R170 published and hosted validation PASS: v0.1.138-alpha commit 04af9667a2f8cee5f0c270d9426ab41a38d9765e, tree d08683fa65641166db0ac2dc0feef3d4770b8b4c, exact parent db432330bf40459a749b3c907f82c9276944df48. 1404 published blobs, 80 cumulative paths (48 added/32 modified/0 deleted), 0 permanent world asset changes. Cloudflare build 220a3eab-5b7f-4a8a-85e9-2f940aca89bc success at 2026-12-11T12:31:56.315Z; exact release manifest, knowledge path, release preflight, full pinned application typecheck, units, 5382 world records, 213/213 geometry, production build and deploy passed. Active Worker 6d815823-cdd5-42bf-9fa5-79a33af5f8a2 100%; direct served HTTP release.json fetch inaccessible, live actor/browser and owner acceptance NOT VERIFIED. Fresh historical archive recovery verifies 105/105 locked Linux x64 payloads against exact current lock, zero missing, offline npm ci adds 105 packages; scoped actual TS7.0.2 bundler strict and eight pinned tsx fixtures PASS. Supplemental nonproject NodeNext check failed TS2835, no production configuration change. Original geography source registry last 5/20, strict physical precision FAIL/BLOCKED, 8/139 partial,0/139 formal,118 aliases. Deployment tool npx Wrangler 4.173.1 dynamically installed, pinning audit remains open. GitHub push workflow query empty, not CI pass. Hourly task get 404, no mutation or duplicate. New cycle R171 0/4 starts from postpublication evidence tree; no second branch commit or version change. No ETA.

[Published R170 audit](r170-release-audit.md) · [Hosted evidence](r170-hosted-validation-evidence.txt) · [Dependency recovery](r170-dependency-recovery.md) · [Exact payload inventory](r170-locked-payload-inventory.json) · [Publication receipt](r170-publication-receipt.json) · [Full postpublication register](milestone-1-master-repair-register-r170-postpublication.txt).


## R171 — scoped validation

R171 first uncommitted round (1/4). Verified R170 published branch 04af9667a2f8cee5f0c270d9426ab41a38d9765e and exact Cloudflare build 220a3eab-5b7f-4a8a-85e9-2f940aca89bc success, geometry 213/213, release JSON build parity, Worker version 6d815823-cdd5-42bf-9fa5-79a33af5f8a2 at 100%. Recovered seed d2351507775d4abb3e32a05fd3417624c2eca93c (1409 blobs, 12 changed vs release, no deletions), including prior 105/105 dependency recovery evidence; dependency archive not restored locally today. Exact five baseline source Git identities verified; new direct query fixture 483 failures/528 on published source, 528/528 PASS after shared coordinate/interval/altitude/radius admission at direct triangle/analytic top/roof/slab boundaries. All five tested source and fixture remote blob identities match. Existing valid contacts and no-hit controls retained. No dependency, permanent world geometry, version, branch or deployment change. New suite registered in geometry runner; full pinned app/geometry/world/build, adjacent reruns, strict typecheck and live browser/owner NOT RUN/NOT VERIFIED for R171. Static map incrementally updated (911 rows,3582 literal edges); full semantic graph not verified. Strict precision historical FAIL/BLOCKED; source registry last 5/20; 8/139 historical partial,0/139 formal,118 aliases. No phase advancement or ETA. Next R172 recover exact R171 tree from external receipt, re-audit existing direct query consumers and run full applicable validation. R175 cumulative commit/changelog after four validated uncommitted rounds.

[R171 audit](r171-direct-query-audit.md) · [Evidence](r171-validation-evidence.txt) · [Dependency delta](r171-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r171.txt) · [Static map](generated-file-map.md) · [R170 receipt](r170-publication-receipt.json).


## R172 — scoped validation

R172 (2/4) repaired shared analytic surface admission; 252/420 baseline failures to 420/420 PASS. R171 528, R169 1247, R168 378 and six adjacent suites PASS using restored exact tsx; strict scoped TS7.0.2 PASS, exact runner syntax PASS, 105/105 dependency payloads and offline npm ci PASS, 5382 world records PASS. No new world data or dependency version. Full current application/geometry/build/native matrix and gameplay acceptance remain open. R170 deployment unchanged, R175 conditional release. Strict precision historical FAIL/BLOCKED, source registry 5/20, 8/139 partial,0/139 formal.

[R172 audit](r172-analytic-surface-audit.md) · [Evidence](r172-validation-evidence.txt) · [Dependency delta](r172-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r172.txt) · [Static map](generated-file-map.md).


## R173 — scoped validation

R173 (3/4) repairs global detached collision-index admission: 546/555 baseline failures to 555/555 PASS plus 41/41 budget controls. Ten previous exact scoped suites replay PASS, pinned scoped TS7.0.2 PASS. Supplemental mixed archive transaction eight failure/retry scenarios PASS after preserving old chunk diagnostic; full closure not authenticated. World integrity 5382 records PASS in recovered archive. Full candidate application/geometry/build/native/browser/performance remain open. No permanent assets or version changes. R174 integration/ownership/query coverage, R175 cumulative conditional release. Strict precision historical FAIL/BLOCKED, source registry last 5/20, 8/139 partial,0/139 formal.

[R173 audit](r173-index-admission-audit.md) · [Evidence](r173-validation-evidence.txt) · [Dependency delta](r173-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r173.txt) · [Static map](generated-file-map.md).


## R174 — scoped validation and unresolved integration gate

R174 (4/4) repairs prepared collision ownership: 39/51 baseline failures to 51/51 PASS, typed immutable owned snapshots and private authentic index publication. 13 exact scoped suites PASS and strict TS7.0.2 scoped PASS; eight supplemental transaction scenarios and seven further mixed-archive geometry/vehicle suites PASS. Recovered world integrity 5382 records PASS. Mixed-archive project tsc FAIL (five terrain API mismatches; three affected source hashes differ from GitHub). Exact full application/geometry/build/native/browser/performance not accepted. No permanent assets, version, dependency, branch or deployment changes. R175 next: exact reconstruction and full applicable validation before cumulative commit/version/changelog. No unconditional release. Strict precision historical FAIL/BLOCKED, source registry last 5/20, 8/139 partial,0/139 formal.

[R174 audit](r174-prepared-index-audit.md) · [Evidence](r174-validation-evidence.txt) · [Dependency delta](r174-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r174.txt) · [Static map](generated-file-map.md).


## R175 — exact executable integration and release gates

R175 v0.1.139-alpha cumulative release candidate: all 1058 non-KB source/build/native/test/asset files exact against remote, 105/105 pinned payloads and offline npm ci PASS. Restored exact three stale terrain files, full R174 lint/unit/world/build and 218/218 geometry PASS, six optimized native runners and 18 Python tests PASS. Final eight version/changelog files synchronized; release lint/unit/world/build/identity and local package preflight PASS (explicit TS stripping on Node22.16, scratch SHA only). 374 KB blobs retained remotely; 255 metadata links and active path checks pass. Static map regenerated exact 917/3596. Hosted exact checkout and owner acceptance separate. Strict precision fresh FAIL/BLOCKED 26 candidates, 262144 legacy samples and 821 saturations; source registry last 5/20; 8/139 partial,0/139 formal,118 aliases. No permanent assets/dependency versions changed. Local package preflight initially fails plain Node22.16 .ts imports; explicit --experimental-strip-types passes without source changes. Full hosted pinned runtime gate not yet verified. [R175 audit](r175-release-audit.md) · [Evidence](r175-validation-evidence.txt) · [Complete register](milestone-1-master-repair-register-r175.txt) · [Static map](generated-file-map.md).
