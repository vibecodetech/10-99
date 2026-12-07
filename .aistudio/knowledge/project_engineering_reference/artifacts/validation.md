# Test, defect and acceptance specification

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
