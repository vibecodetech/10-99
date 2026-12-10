# R116–R118 — Shared native binary64 geometry and static support

## R157 — borrowed and moved residency inputs

Shared read-only preflight precedes geometry ownership copying or transfer. Rejected borrowed 4096-chunk request 4098 ordinary allocations to 1; moved rejection remains 1. Borrowed input unchanged; rvalue faces may be consumed after preflight. Existing shared BVH and rollback retained. Scoped GCC/Clang/sanitizer PASS, full caller/native integration pending. [Audit](r157-residency-input-audit.md) · [Evidence](r157-residency-input-evidence.txt) · [Dependency delta](r157-dependency-delta.md).

## R156 — native residency capacity admission

Reject impossible operation cardinalities and aggregate face/chunk budgets before allocating the candidate membership map or shared face owners; old immutable leases and real visible/solid hit identity retained. Exact baseline rejected batch 12,291 ordinary allocations; repaired 1. GCC/Clang/ASan/UBSan scoped PASS; full native runner, browser integration, total memory and physical acceptance open. [Audit](r156-residency-capacity-audit.md) · [Evidence](r156-residency-capacity-evidence.txt) · [Dependency delta](r156-dependency-delta.md). No permanent asset changes.

**Current authority:** [Continuation state](continuation-state.md); dated records are historical.

## R142 — scoped update

Shared residency transaction rejects empty replacements without changing physical support. [Audit](r142-release-audit.md) · [Evidence](r142-release-evidence.txt).

## R141 — current scoped update

Controlled solid surface mutation from 4 m to 3 m reproduced and rejected by mandatory exact-byte identity; archived-derived eight-face civil fixture preserves support and role through authenticated reload. No surveyed dimensions or live gameplay claims. [Audit and tests](r141-asset-admission-audit.md).

## R140 — current scoped update

R140 preserves controlled native civil geometry through L2/R64CHK1 and L3 residency; actual Craig Street fixture output (eight faces, derived edges and heights) round-trips without altering render/support. Not surveyed road reconstruction or deployed contacts. [Audit](r140-chunk-audit.md) · [Evidence](r140-chunk-evidence.txt) · [Full register](milestone-1-master-repair-register-r140.txt).

**Status:** Experimental, implemented and locally validated as a reference, not player collision or a compliant native game. Phase 1 remains active. R113–R115 native renderer and terrain contracts remain intact; the legacy browser remains a separate noncompliant comparison. [Native renderer](native-renderer64.md) · [Terrain](native-terrain64.md) · [Roadmap](physical-world-roadmap.md).

## Ownership and dependency map

| File | Responsibility / consumer |
|---|---|
| `native/math64/vec3.hpp` | shared binary64 vector operations; consumed by geodesy and spatial geometry |
| `native/spatial64/geometry.hpp` | canonical Ray/Triangle/Hit/SurfaceHit; no state; imported by shared index, terrain and renderer compatibility header |
| `native/spatial64/triangleIndex.hpp/.cpp` | sole immutable BVH and watertight reference ray intersection owner; binary64 coordinates, bounds, depth; exact uint64 primitive identity; original winding normal on demand |
| `native/renderer64/geometry.hpp` and `scene.hpp` | compatibility imports/Scene alias; no second triangle index; former `scene.cpp` removed |
| `native/renderer64/render.cpp` | camera rays through shared index `trace`; compact original Hit/frame ABI retained, packet format unchanged |
| `native/terrain64/surface.hpp/.cpp` | NARE v3 source nodes + explicit datum transform to canonical ECEF triangles; no renderer dependency |
| `native/physics64/support.hpp/.cpp` | bounded nearest point support probe via `traceSurface`; no actor state, residency or collider publication |
| `tests/native/support64_test.cpp` and `scripts/testSupport64.py` | actual frame vs support identity/depth, plane, slope, underside, tie, miss and invalid controls; GCC/Clang/nonrecovering ASan/UBSan |
| `tests/native/terrain64_test.cpp` and `scripts/testTerrain64.py` | same physical probe on actual writer and synthetic baker terrain; no L1 mutations |

```mermaid
flowchart TD
  G[NARE v3 + explicit datum] --> T[Native ECEF terrain triangles]
  C[Future canonical civil geometry] -. planned .-> T
  T --> B[Shared immutable TriangleIndex]
  B --> R[Native renderer trace]
  B --> P[Native bounded physical traceSurface]
  P -. planned .-> A[Actor sweep and contact solver]
```

The earlier renderer-owned BVH is now a shared spatial module; there is one implementation, not two independently rounded geometry representations. Triangle contains RGB for the existing reference renderer compatibility contract, but no physics decision depends on RGB. Native physical callers must supply the admitted solid faces only; transparent/visual-only material admission, per-feature metadata, feature/primitive identity mapping and dynamic actor collision are not implemented. `trace` returns the existing compact Hit; `traceSurface` additionally returns an original-winding normalized face normal, computed only for a physical query. This avoids inflating every framebuffer pixel. Ray clipping and depth tie semantics are unchanged; a finite cross product with nonfinite norm is rejected at index construction. R115 accepted the independently reproduced extreme invalid triangle. IEEE binary64 is not exact arithmetic for arbitrary scale; no universal robust predicate guarantee.

## Physical support API and failure contract

`physics64::probe(index, origin, up, max_drop_m, min_up_dot)` requires finite Cartesian metre origin, unit up, positive finite max drop, `0 < min_up_dot <= 1`. Caller supplies body-relative up (not assumed global Z). Trace nearest admitted face in direction `-up`; report `missing` on no hit, `blocked` when winding normal dot up is below threshold, otherwise `supported`. R117 replaced the raw cosine with an angle comparison; R118 supersedes that comparison because angles near ninety degrees can round to the same binary64 value. Require `dot(normal, up) > 0` and `norm(cross(normal, up)) * min_up_dot <= dot(normal, up) * sqrt((1-min_up_dot)*(1+min_up_dot))`. This homogeneous inequality preserves both strict zero-slope and near-perpendicular classification without inverse trigonometric rounding. Shared vector normalization scales subnormal inputs before calculating their length. Ordinary vector normalization and the frame packet are unchanged. No epsilon relaxation, and no guarantee of exact predicates at every numerical boundary. Preserve exact hit primitive ID, ray distance, reconstructed point and geometric normal. Do not search below a blocked face. Invalid inputs throw. At exact depth ties the existing lowest ID wins, which is deterministic but not a multi-contact seam solver. Point probes do not detect lateral walls, actor extents, overhang clearance, swept collisions, friction, moving bodies, penetration recovery or continuous physics; a hit is not permission to move an actor. Unit normal/dot thresholds are caller policy, not verified gameplay limits. No claim of native physical support for the legacy browser build.

## Validation and next gate

Four translated frames (0, Earth radius, +/- lunar distance), 1 mm raised surface, one-pixel actual renderer output and physical probe use identical hit identity/depth; independent analytic plane distance and slope, clipping/outside misses, back-facing nearest surface, stable edge tie, five invalid queries and one invalid geometry control. Same support query tested on 3x3 JavaScript-written NARE v3 and both complete synthetic baker grids. All source geometry is synthetic or historical, not independent survey. Original 821 saturated samples, 5,608 candidate overlaps and 411 centreline conflicts remain open. Next: canonical binary64 road/building/bridge/sidewalk geometry and feature admission, physical material/topology, actor capsule sweeps/contacts and transactional residency; no conversion from already narrowed render buffers. Actual native GPU/desktop/gameplay acceptance remains blocked.

## R117 targeted audit

Fresh GCC, Clang and nonrecovering ASan/UBSan support suites passed, including exact parallel and slightly tilted normals at four Earth/Moon offsets and a subnormal vector. The original R116 test was reproduced failing before repair. Renderer C++ fixtures passed; complete packet test blocked by missing archived world pack. Native terrain executable compiled, integration fixtures not available. Full candidate replay and repository-wide mapping require exact R109 base archive. See [R117 register](milestone-1-master-repair-register-r117.txt). No new feature or phase admission.

## R118 full-source re-audit

Exact R109 and R116 tree identities and the full R117 replay verified. R117 near-perpendicular threshold false acceptance reproduced (cosine 1e-18, threshold 1e-17); the direct cross/dot comparison blocks it and retains equality and greater-cosine controls. All nine native compiler/sanitizer configurations pass, including archived West Canal packet and both synthetic baker grids. All nine dependency-free registered source regressions, release consistency and 5382 world records pass. Locked npm acquisition failed; web application, remaining geometry, DOM and deployment gates not rerun. Strict precision remains failed. See [R118 register](milestone-1-master-repair-register-r118.txt).

## R119 — shared inclusive ray-depth boundary repair

The shared `native/spatial64/triangleIndex.cpp` depth reconstruction originally multiplied constant vertex depth by triangle-area weights and divided by their sum. A 1 mm plane at the exact permitted probe distance could round one ULP beyond the far bound; coincident coplanar triangles with different area could also acquire different depths and violate the stable ID policy. R119 returns the represented depth directly when all nonzero barycentric contributors have exactly equal finite depth (also covers constant-depth edges/vertices). Otherwise the existing oblique interpolation, ray-aligned edge functions, winding, BVH and strict clipping remain unchanged. No epsilon, geographic override or broad exact-predicate guarantee. Renderer and physical support both consume this owner; no changes to R118 slope threshold or R117 normalization. `tests/native/renderer64_test.cpp` validates 20 translated plane cases and 40 adjacent representable out-of-range controls; `tests/native/support64_test.cpp` independently reproduces max-drop false miss and validates four translated frames. Both expanded tests fail on R118 and pass with R119; fresh GCC/Clang/nonrecovering ASan/UBSan matrix passes all nine configurations. Archived West Canal triangle and actual writer/terrain integration remain green. The native reference still is not a production actor collision system. See [R119 register](milestone-1-master-repair-register-r119.txt).


## R120 — canonical projected depth

R120 replaces projected depth evaluation to make identical face permutations and exact-on-edge sloped depth deterministic within the reference build. Original winding, exact constant depth, strict clipping, stable ID policy and prior slope/normal fixes retained. Both new regressions fail R119 and pass R120. Nine native configurations, nine source-only commands, three unit commands and all 5,382 world records pass. Full legacy validation and strict precision still blocked. No commit, deployment or next phase.

The new header `native/spatial64/projectedTriangleDepth.hpp` owns ray-chart edge/depth math and is called by `triangleIndex.cpp`. Physical normals remain based on the original source winding. Shared-edge support is tested independently and at the inclusive maximum drop; no actor sweeps are implemented. See [complete R120 register](milestone-1-master-repair-register-r120.txt).


## R122 — shared compensated determinants and validation boundary

R122 replaces cancellation-sensitive 2x2 determinants in shared native vector cross products and projected triangle edge weights with symmetric explicit binary64 FMA residual compensation for close finite products. R121 rejected a valid near-parallel camera and a nonzero-area face (exact determinant 2^-54); independently retaining R121 projected weights returned 1 m instead of 2.5 m for an exact dyadic sloped interior fixture. R122 passes positive/negative controls, preserves winding, collinear rejection, exact shared edge, near/far and prior regressions. Not a general exact-predicate or production performance claim. R121 recovery followed a redirected URL before rejection; R122 denies redirects before the second request. Loopback and synthetic offline npm ci pass. All nine native configurations, nine source-only geometry commands, three dependency-free unit commands, 5382 world records and release preflight pass. Full locked web validation remains blocked by unavailable registry/cache; strict precision FAIL. Cloudflare exact R109 preview build a4df85ec-178e-459f-b87b-21162dfd222a succeeded; no R122 cloud build, commit, deployment or next phase. Owner cannot download to PC; use an online file/runner route only, no local collector requirement.

[Complete R122 register](milestone-1-master-repair-register-r122.txt).


## R123 — physical participation and finite civil strips

R123 verifies the exact published R122 tree `9190b624b60c09d2d908a85970e20522e4f2dddf` at GitHub SHA `57d5cabdccf89a516f74733121d1928305e3bc59`, v0.1.129-alpha. Cloudflare engineering build `2d7bd07d-37c4-4f03-af16-1e73f580b1ad` succeeded at 2026-12-07T23:16:53.610Z: pinned Node 22.23.5, 105 locked dependencies, application typecheck, 12 unit commands, 209/209 geometry, 5382/5382 world records, production build and preview release checks. Owner-supplied manifest matches the actual build log. Hosted evidence applies to R122 only. R123 reproduces the absent physical participation contract: a visible nonsolid overlay is classified as supporting geometry in the unclassified R122 index. Explicit solid/visual-only roles now filter before physical ray depth/ties; render visibility and genuine solid blockers remain. One immutable triangle/BVH owner; terrain bed explicitly solid; R64SCN1 render packet remains solid-only legacy transport. Native finite civil strip constructor accepts explicit WGS84 boundary stations, ellipsoid heights, required role, source feature key and SHA-256 provenance, primitive ID range and caller edge/triangle budget. No inferred width, global footprint reconciliation or persistent civil asset claims. Archived Craig Street width fixture (7 m, not independently surveyed), five global dateline controls, exact shared seams, outside rejection and 12 invalid controls pass. Fresh 12/12 native compiler/sanitizer configurations, 9/9 source-only geometry, 3/3 dependency-free unit, world integrity, release identity, precision controls and synthetic recovery pass. R123 whole-engine precision FAIL; local complete web validation unavailable, native actor/GPU and owner acceptance open. R123 uncommitted; no permanent assets, version/lock or deployment changes.

`native/spatial64/geometry.hpp` defines `SurfaceRole::solid` and `SurfaceRole::visual_only`. `TriangleIndex` validates role and ID at construction. `trace` and `traceSurface` preserve visible ray results; `tracePhysicalSurface` filters visual-only faces before intersection/depth ownership, never by color or feature name. `physics64::probe` uses the solid domain. Nearest solid underside/steep face still blocks, visual-only depth cannot clip a farther solid, and a visible-only scene has no support. Terrain bed is explicitly solid; immersion, fluid volume, buoyancy and actor movement remain separate future policies. No extra duplicated collision mesh or framebuffer layout change; per-triangle in-memory role increases storage. Legacy aggregate and R64SCN1 render packet default solid for compatibility only; no persistent role-aware packet exists. New civil input requires explicit role. Do not classify every water or building asset automatically.

`native/civil64/surfaceStrip.hpp/.cpp`: WGS84 degree boundary stations with explicitly ellipsoidal heights (caller transforms datum) -> shared ECEF triangles. Input left/right stations in forward order, nonempty feature key and syntactically valid SHA-256 source digest, explicit role and RGB, first nonzero uint64 primitive ID, triangle and chord-edge budgets. Each boundary projects exactly once per strip, a fixed diagonal retains shared node bits, local face normals must be outward against each vertex geodetic up, and invalid/degenerate/reversed cells fail before return. All edges incl. diagonal must lie within caller's supplied budget; no snapping, geometry inflation or implicit height/width. `Strip` retains provenance separately; consumers must retain that mapping when inserting its triangles into a shared index. The builder does not verify the source bytes itself, solve global self-intersection/cross-feature overlaps, derive lane widths/offsets, certify slope/clearance or sag, allocate global IDs, persist or publish geometry. An explicit strip is not a road network or native gameplay.

```mermaid
flowchart TD
  S[Admitted geodetic left/right stations and ellipsoid heights] --> C[Native civil64 buildStrip]
  C --> G[One canonical ECEF triangle list and source identity]
  T[Native terrain64 solid bed] --> B[Shared TriangleIndex]
  G --> B
  B --> V[Visible trace: all faces]
  B --> P[Solid trace: explicit solid only]
  P --> Q[Static point support]
  Q -. not implemented .-> A[Actor sweeps and fluid/contact solver]
```

Archived fixture `public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json`, chunk `bz_r89_c58`, Craig Street `w_25977202`, width 7 m, source pack SHA256 `ce96e8391be8a408e0dacc3144e36d17b04986179097b75ff8f30cf3a357e637`. Python independently derives explicit test boundaries from the stored width and two centerline nodes, inserts a midpoint and assigns controlled 2 m ellipsoid heights. Not actual measured boundary positions/grade. Six canonical nodes compare to independent WGS84 oracle (<1e-8 m), actual cross-section chord lengths 7.0000012575931772, 7.0000022045942281, 7.0000031512908931 m. Visible-only overlay +0.025 m: actual one-pixel visible depth 1.9749999999302938 m; solid point depth 1.9999999998911677 m. Same strip contracts tested at five antimeridian latitude fixtures, exact independently constructed seam, outside both visible/solid footprints and 12 invalid admission controls. Native reference only; no road or paint asset rebaked.

[Complete R123 register](milestone-1-master-repair-register-r123.txt) · `scripts/testCivil64.py` and `tests/native/civil64_test.cpp` (native compile/link dependencies manually documented; static map does not infer Python subprocess/link edges).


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

### R128 code and data ownership map

| Owner | Dependency / consumer | Contract |
|---|---|---|
| `native/civil64/corridor.hpp/.cpp` | `stripConstruction.hpp`, `surfaceStrip.hpp`, `stripFootprint.hpp`; `tests/native/corridor64_test.cpp` | Explicit station-major boundary grid and band policy; emits band-major canonical faces and provenance/ID ranges; no source inference |
| `native/civil64/stripConstruction.hpp` | implemented by `surfaceStrip.cpp`; consumed by `corridor.cpp` and `surfaceStrip.cpp` only | Internal local draft, never a published surface; returned chart up is from original geodetic station |
| `native/civil64/stripFootprint.hpp/.cpp` | `math64/orientation2d.hpp`; `surfaceStrip.cpp`, `corridor.cpp`, civil/corridor tests | `validateGridFootprint`: exact actual shared ECEF connectivity, one bounded chart/perimeter; `validateStripFootprint` uses one band |
| `native/spatial64/triangleIndex.hpp/.cpp` and `native/physics64/support.hpp/.cpp` | corridor fixture constructs shared index from returned triangles | Visible and solid query domains, retain primitive-to-band range externally |
| `scripts/testCorridor64.py` | archived `pack_r8_c5.json`, C++ compiler, `corridor.cpp`, `surfaceStrip.cpp`, `stripFootprint.cpp`, `geodesy64/wgs84.cpp`, `spatial64/triangleIndex.cpp`, `physics64/support.cpp`, `tests/native/corridor64_test.cpp` | Temporary independent fixture, no permanent assets; manual subprocess/link edge (not inferred by lexical map) |

No persisted corridor schema, runtime producer or live actor consumer exists. A caller-supplied triangle and chart budget bounds this local construction, not production throughput. Exact orientation is for represented chart coordinates. Independent corridor groups still require separate feature ownership and grade admission.


## R129 — anchored corridor source evidence

The source qualification and native admission implementation is specified in [R129 source readiness and admission contract](corridor-source-readiness.md) · [Complete R129 register](milestone-1-master-repair-register-r129.txt) · [Current handoff](continuation-state.md).

R129 independently recovers R128 tree `6d7ee348b9c998c0fdb373fbf022f594c6b3bf17`, verifies 103 archive and 956 frozen checksums, and reruns the prior GCC corridor/civil suites successfully. No new defect reproduced in that scoped R128 audit. Add `native/civil64/corridorEvidence.hpp/.cpp`: explicit station anchors with separate horizontal and ellipsoid-height evidence, one ECEF chord width claim and tolerance per band, retained evidence basis/key/digest, bounded interpolation between anchors and per-band chord closure before invoking `buildCorridor`. Unknown or inconsistent evidence rejects; no inferred widths, lane counts, datum, survey certification or automatic widening. Anchored coordinates are unchanged; derived vertices retain original anchor indices and fraction. Longitude interpolation uses the shortest branch in a bounded <=1 degree chart, not an exact geodesic. Controlled archived-derived 2+2 fixture: 18 anchors, six derived lane boundaries, 21 width claims, 28 triangles, max chord error 1.3672045717783021e-9 m and vertex oracle error 1.3678800314664841e-9 m, 14 visible/12 solid/2 visual-only probes, 14 negative controls, all-explicit and dateline controls. These are numerical fixture errors, not real survey errors. New generic read-only `scripts/narco/auditCorridorSourceReadiness.py` census: 97 Belize legacy JSON packs, 47,342 road occurrences, 38,283 unique exact-record IDs, zero multiple full-record variants; none carries the checked width provenance, lane count, sidewalk tag or third coordinate field. Both R128 archived boulevard records lack these fields. This does not characterize original OSM or earlier reconciled source archives. Prior R128 controlled lane/height assumptions remain controlled only. All 21 native GCC/Clang/nonrecovering ASan+UBSan configurations across seven suites PASS, 407,304 orientation checks, 9 source-only geometry, 3 units, 5,382 world records, release consistency, precision inventory controls, synthetic npm recovery and two census test methods PASS. Strict precision FAIL; full locked web/typecheck/build, browser/GPU/actor acceptance NOT RUN. No assets, dependencies, version, branch or deployment changes. No formal phase advancement. The next task is to acquire/reconcile raw source-backed horizontal boundary/width and vertical evidence with explicit metric/uncertainty, then feed qualified stations into this adapter. Cross-corridor/ring/junction/grade ownership, persistent roles and actors remain open. No claim of production reconstruction or gameplay repair.


## R130 — retained native source recovery

R130 fixes source-audit input admission, recovers exact historical catalogue manifest bytes, and inventories 634 retained native road IDs. Full original PBF/catalogue access remains blocked; no surveyed corridor or live gameplay claim. See [R130 source recovery](retained-corridor-evidence.md) for source identity, manual dependencies, fresh tests and closure gates.


## R131 — retained evidence replay and release audit

R131 source-admission repair does not change native C++ physical construction or its role-aware interfaces. Fresh seven-suite GCC/Clang/sanitizer matrix passed; source boundary and datum qualification still blocked.


## R132 — shared native road metadata admission

R132 changes only offline metadata producer/admission; C++ sources and physical contracts unchanged. Fresh GCC/Clang optimized matrix 14/14; sanitizer batch timed out without completed result. Prior R131 sanitizer successes remain historical only. [R132 audit](r132-road-semantics-audit.md).


## R133 — canonical source admission and preservation

R133 reproduces R132 accepting rehashed NDJSON with conflicting duplicate bridge keys. Replace all schema-1 catalogue read boundaries with fatal UTF-8/canonical JSON and LF row admission; manifest, membership, overview/search and NDJSON all validated. Synthetic PBF round trips and malformed controls PASS; 634 retained roads and 97-pack census replay exactly. New 20-record source registry: 5 repository bytes verified, 15 blocked, no invented backup links. Fresh 21/21 native configurations, 407,304 orientation checks, 10 source-only geometry fixtures, manifest recovery, 14 Python audit methods, world 5,382/5,382 and release PASS. Strict precision FAIL; original-source bytes BLOCKED, locked app/browser/GPU/actor/owner NOT RUN. No permanent world/runtime/dependency/release changes or phase advancement.

[Audit](r133-catalogue-audit.md) · [Source registry and owner recovery policy](source-registry.md) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r133.txt).

## R134 — current source identity continuation

Seven native suites × three configurations pass; no native module changed, no source-qualified physical station or runtime actor added.

[Audit](r134-source-identity-audit.md) · [Current handoff](continuation-state.md) · [Complete register](milestone-1-master-repair-register-r134.txt).


## R135 — spatial source membership

No native physical implementation changed; source coverage admission is not a native corridor geometry qualification. See [audit and contracts](r135-spatial-membership-audit.md), [evidence](r135-spatial-membership-evidence.txt), [current handoff](continuation-state.md).


## R136 — represented native terrain axes

Terrain source lookup and emitted node coordinates use one represented axis definition. The existing renderer/physical point-support parity tests pass; this does not implement actor sweeps or change the physical triangle interpolation contract.

[Audit](r136-terrain-axis-audit.md) · [Evidence](r136-terrain-axis-evidence.txt) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r136.txt).


## R137 — scoped continuation

Terrain and geodesy admission now enforce FE_TONEAREST; shared civil and terrain callers use checked projection. Native triangle participation and support algorithms are unchanged. No new actor or GPU acceptance. [Audit](r137-terrain-rounding-audit.md) · [Evidence](r137-terrain-rounding-evidence.txt) · [Complete register](milestone-1-master-repair-register-r137.txt).


## R138 — scoped continuation

TriangleIndex construction and traceImpl now reject non-nearest rounding with shared math64::requireNearestRounding; render entry enforces before camera arithmetic. probe inherits the guarded physical trace. R64SCN2 round-trip retains explicit solid/visual_only role and native identity. Controlled overlay depth 2 m / support depth 4 m at four coordinate frames. No actor or world collision publication.

[Audit](r138-spatial-role-audit.md) · [Evidence](r138-spatial-role-evidence.txt) · [Full register](milestone-1-master-repair-register-r138.txt).


## R139 — resident geometry and diagnostic frame shape

Shared render/support geometry now admits staged native chunk replacements through one immutable L3 index; no actor contact implementation. [Audit](r139-residency-audit.md) · [Evidence](r139-residency-evidence.txt) · [Full register](milestone-1-master-repair-register-r139.txt).
