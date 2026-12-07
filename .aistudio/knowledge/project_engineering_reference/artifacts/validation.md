# Test, defect and acceptance specification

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
