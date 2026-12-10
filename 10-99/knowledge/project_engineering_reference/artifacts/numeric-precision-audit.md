# R112 — Mandatory binary64 precision audit and migration gate

**Current checkpoint:** [R142 continuation state](continuation-state.md) controls current status, open gates, source authority and next-task order. Earlier dated evidence is historical; do not treat prior validation as fresh R142 evidence.

## R142 — scoped update

Strict precision still FAIL; no lower precision exemptions. [Audit](r142-release-audit.md) · [Evidence](r142-release-evidence.txt).

## R141 — current scoped update

R141 SHA256 uses unsigned integer byte operations, not spatial narrowing; R64CHK1 binary64 unchanged. Strict whole-engine inventory remains FAIL (26 runtime candidates, 821 saturated legacy samples). [Audit and tests](r141-asset-admission-audit.md).

## R140 — current scoped update

R140 role-aware L2 native format preserves binary64 bits and uint64 identities. Strict inventory still fails (26 runtime candidate files, 262144 legacy samples, 821 saturated), not a global FP64 compliance claim. [Audit](r140-chunk-audit.md) · [Evidence](r140-chunk-evidence.txt) · [Full register](milestone-1-master-repair-register-r140.txt).

## R116 — current scope

R116 retains strict FAIL/BLOCKED. Shared native spatial64 triangle index and physics64 static support use binary64 geometry/depth/normals; original frame packet is unchanged. No narrowing or re-promoting legacy civil buffers; actual native civil source and actor collision migration remain open. [Native physical contract](native-physical64.md).

## R115 — current native terrain integration

Native terrain v3 storage/reader/mesh reference path now preserves binary64 samples and positions with no lower-precision numerical conversion; strict native read rejects original v1 files. Existing browser data and all lower-precision runtime boundaries remain noncompliant, not approved exceptions. Strict whole-engine gate remains FAIL/BLOCKED; no blanket compliance or new physical source accuracy is claimed.

## R114 — current native binary64 migration contract

R114 audit recognizes NARE v3 with independent uint64 dimension and binary64 extent/sample/extrema decoding, rejects malformed v3 payloads, and retains legacy saturation evidence. New construction writer rejects non-Float64 input. Existing physical assets and lower-precision runtime/GPU remain unchanged; strict audit FAIL/BLOCKED. No claim of original source recovery or full compliance. Read [native renderer ADR](native-renderer64.md), [precision audit](numeric-precision-audit.md), [terrain storage](native-terrain64.md) and [controlling roadmap](physical-world-roadmap.md). Earlier revision-specific evidence below remains historical; it does not describe a compliant native game.

Owner direction, 2026-12-07: “make 64-bit mandatory for everything. No 32bit.” Applies across the seven-phase physical-world roadmap, beginning now in Phase 1. **Current compliance: FAIL / BLOCKED.** No lower-precision exception approved. No renderer migration, dependency replacement or world-data regeneration is claimed. R111 candidate `a3074bcbe7a657b41f7f2fb37c28a1304966b114` on R109 committed `493b1867d26970083170f63d0dc2bac8660fd583`, v0.1.128-alpha. R112 retains cumulative uncommitted R110/R111 work.

## Mandatory policy

All authoritative physical scalars, vectors, matrices, time, velocity, distances, terrain, geometry, transforms, collision and simulation use IEEE 754 binary64 or higher precision. Persist constructed physical values without binary32/half or artificial quantization. No implicit or explicit lower-precision narrowing along a physical path; no two independent competing representations of authoritative geometry. Reject nonfinite and out-of-contract values. Audit third-party libraries, GPU, serialization, import/export, browser and eventual backend/networking; all lower-bit numerical dependencies are compliance blockers, not silently approved exceptions. A literal no-32-bit rule also impacts integral indices, encoded images, masks, protocols and raw source formats. These are inventoried separately because exact integer representation is not floating-point error. Immutable L1 source bytes must still be preserved as received; do not fabricate missing precision or modify historical evidence. The unresolved policy scope for nonphysical integral encodings and raw archives is an explicit architecture decision, not assumed permission. For literal native binary64 throughout rendering, browser WebGL and standard WebGPU cannot satisfy the requirement; owner approval of a replacement rendering/runtime platform is required before architectural migration. Do not advertise present builds as fully compliant. Strict precision gate must pass before claiming compliance; it is deliberately red now and is not silently substituted for the existing regression gate. No further release under a full-compliance label until semantic and rendering gates pass.

## Reproducible evidence and scope

`python scripts/auditNumericPrecision.py --output <directory>` enumerates matching paths, source lines and category in `precision-sites.csv` and inspects real elevation assets. `--strict` returns nonzero on current violations; absent lexical matches it still refuses certification pending semantic/vendor/render checks. This is a lexical inventory including comments/strings, not a compiler dataflow proof; source, scripts and tests scanned, excludes vendor/generated binary contents other than decoded NARE assets. `node --import tsx tests/numeric-precision-audit.ts` is a diagnostic witness, not a normal acceptance test that locks known bad behavior. R111 905 frozen inputs checked before edits; eight targeted baseline suites completed, application typecheck passed. R111's archived 207-suite result remains historical; not re-run in R112. No browser/GPU test or renderer capability hardware test. Source paths and dependency versions inspected directly.

## Findings and remediation priorities

| ID | Status / risk | Exact source boundary | Required repair |
|---|---|---|---|
| FP64-01 | Existing CPU binary64; scoped witnesses pass | `types.ts`, `geodesy/wgs84.ts`, `geodesy/floatingOrigin.ts`, `dev/freeFlightController.ts` | Retain single authoritative global position, validate finite values and repeated reference-frame transitions; CPU Vector3 is Number, not intrinsically binary32. |
| FP64-02 | Critical platform blocker | `planet/earthSceneScript.ts`, `planet/xrSessionBridge.ts`; Three.js 0.186.1 `src/renderers/webgl/WebGLAttributes.js` accepts Float32Array, lacks Float64Array case | Evaluate native graphics/compute renderer with verified f64 execution or software f64 renderer; preserve gameplay and XR requirements; no blind replacement of Float32Array in GPU upload. Standard WebGPU WGSL has no concrete f64 shader type. |
| FP64-03 | Physical geometry narrowing confirmed | `planet/medianPolygonMesh.ts`, `dividerAreaLayerMesh.ts`, `civilCrossingProjection.ts`, `civilPhysicalMesh.ts`, `civilGroundAssemblyCodec.ts` | Replace deliberate Math.fround paths together with render/support contracts, preserve finite valid surfaces, regression-test no phantom support or lost topology. Civil decoder witness x=123.45678900036887 m becomes 123.456787109375 m (1.891 micrometre error in this one chart; not proof of large building encroachment). |
| FP64-04 | Physical collision dependency confirmed | `planet/localTerrainSurface.ts` uses resident Float32 positions/grid and `three-mesh-bvh` 0.9.18; vendor `src/core/build/buildTree.js` and `splitUtils.js` store Float32 bounds | Replace narrow BVH/triangle storage with validated f64 physical index. Check raycasts, masks, boundary/seam topology, high altitude, repeated origin moves. Existing custom collision arithmetic uses JS numbers; not every collider certified. |
| FP64-05 | Terrain storage loss confirmed | `world/narcoElevationGrid.ts`, `scripts/narco/elevationBaker.mjs`, `elevationBinaryCodec.mjs` | New versioned f64 native terrain schema with f64 bounds, scale, extrema and payload; recover original source and rebuild, not cast saturated values. Two actual NARE v1 assets contain 262,144 int16 nodes and float32 bounds; 821 national samples at -32768, header minimum -3791.98974609375 m vs decoded minimum -3276.800048828125 m. Header/payload discrepancy ~515.19 m. Exact true values at each sample unknown. |
| FP64-06 | Research format narrowing | `world/maskedTerrainLayout.ts`, `geoidNativeLayout.ts`, `scripts/narco/importMaskedRegionalElevation.py`, `importGlobalGeoid.py`, research range readers | Preserve raw original formats L1; decode to f64 and create new normalized L2 f64 assets with provenance and quantization/error evidence, version all validators/range readers. Cannot recreate lost source precision. |
| FP64-07 | Micro-terrain and staged physical inputs | `planet/microTerrainGrid.ts`, `microTerrainMeshTransaction.ts`, `playerTerrainPatchDemand.ts`, `nativeTerrainPatch.ts` | Move canonical local grid and positions to f64; native candidate output/vertical reference already f64 but demand snapshot/grid remains f32. Replace whole transaction and BVH together; independent mesh/physics parity. |
| FP64-08 | Mesh and instance narrowing | `planet/terrainTile.ts`, `terrainBufferStorage.ts`, `chunkGeometryUtils.ts`, `settlementBuilder.ts`, `buildingDoorBatch.ts`, `foliageInstanceTransaction.ts`, `biomeGeometryFactory.ts`, `buildingNameSigns.ts`, `chunkDebugOverlayBuilder.ts`; Three InstancedMesh uses f32 matrix/color | Replace vertex/instance/shader contract, update byte budgets and resource ledger; preserve spatial identities and topology. Relative f32 local geometry is still noncompliant under literal rule. |
| FP64-09 | Environment rendering | `planet/oceanSystem.ts`, `earthTextureBaker.ts`, `atmosphereSystem.ts`, `atmosphereShaders.ts`, `terrainMaterial.ts` | f64 atmospheric, volumetric weather, water, Earth and lunar render path with validated depth, precision and performance. Existing texture fields, star buffers, shader scalars use lower precision. |
| FP64-10 | Source coordinate rounding review | `scripts/narco/belizeOsmExtractor.mjs` preserves detailed node coords; round6 used for chunk bounds, POIs, centres; `deriveAlbertFrontage.mjs` toFixed(9) | Review physical consumer of each rounded field; preserve source positions, avoid rounding metadata used as physical identity. Do not claim all archived road/building coordinates were rounded. |
| FP64-11 | Third-party physics capability and usage | package @dimforge/rapier3d-simd-compat 0.19.3 exposes Float32Array vertex/heightfield APIs; no direct authored src import found in scoped grep | Audit transitive SDK and runtime use before selecting double-precision physics; no claim Rapier currently owns player physics. |
| FP64-12 | Persistence/networking/identity | L1/L2 archive, JSON source packs, binary indexes, texture encodings, future backend/network protocol | Verify round-trip binary64 physical data, integer IDs exact (Number safe-integer limit, BigInt where required), preserve checksums/schema/version. No blanket integer/bitwise ban disguised as float fix. Literal encoded-format policy still unresolved. |
| FP64-13 | Celestial engine not implemented | `atmosphereSystem.ts` camera-relative Moon; `freeFlightController.ts` Earth-centred positions | Inertial and body-fixed binary64 reference frames, real Moon independent position, real separation, terrain and gravity. Require f64 renderer and actual end-to-end flight evidence. |

## Acceptance and execution sequence

1. Phase 1: complete semantic tracing of audited paths and identify exact physical precision defects; finish existing road/land/building source reconciliation. Preserve all 5,608 candidate conflicts and 411 centreline witnesses. Float64 does not fix incorrect source coordinates, overlapping geometry or bad road width.
2. Resolve platform decision (native f64 graphics hardware/API vs software f64); verify support using actual shader/compute capability and frame-time tests; no automatic renderer swap. Strict no-32bit everywhere includes third-party and display/encoding scope; resolve explicitly. No assumption a native desktop renderer automatically runs all graphics stages in f64.
3. Migrate versioned L2 data and authoritative construction geometry/collision, including f64 BVH, tests and source recovery. No cast-only remediation of saturation. Verify independent coordinates and dimensions, all previous regression gates, precision audit, performance and rollback. Preserve original archives and mark unsupported formats.
4. Migrate renderer and integrations, then continue approved phases 2–7 with mandatory precision gates at each. Demonstrate 1 mm local movement at Earth and lunar distances, repeated rebases, correct mesh/collision agreement, source fidelity, real Earth/Moon angular geometry and actual traversal; define explicit error budgets for numerical and source errors separately. Binary64 alone does not guarantee physical accuracy. Measure peak CPU/GPU resources; no performance promise.

## Public platform references

- ECMAScript Number binary64: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Numbers_and_strings
- WebGL 2 specification: https://registry.khronos.org/webgl/specs/latest/2.0/
- OpenGL ES shader highp binary32: https://registry.khronos.org/OpenGL/specs/es/3.2/GLSL_ES_Specification_3.20.html
- WGSL latest reviewed draft 2026-11-28: https://www.w3.org/TR/2026/CRD-WGSL-20261128/

## Progress and gates

Policy adopted in uncommitted documentation. Audit inventory and witnesses implemented; migration not implemented. Strict compliance FAIL, no new formal acceptance; historical 8/139 partial (5.76%), 0/139 formal. ETA unavailable. No release, deployment or owner smoke requested. Preserve all 139 requirements and 118 aliases. Full register R112 appends R111 verbatim.

## R113 audit repair and native platform selection

Native C/C++ source now included in lexical inventory; literal native float declarations are detected and malformed NARE header dimensions, geographic bounds, finite metadata and v2 extrema are rejected. New tests preserve v1 saturation reporting. See [native renderer ADR](native-renderer64.md); owner authorized platform replacement. Actual runtime FP64 certification remains blocked; no GPU support claimed, no legacy data widened.


## R122 — shared compensated determinants and validation boundary

R122 replaces cancellation-sensitive 2x2 determinants in shared native vector cross products and projected triangle edge weights with symmetric explicit binary64 FMA residual compensation for close finite products. R121 rejected a valid near-parallel camera and a nonzero-area face (exact determinant 2^-54); independently retaining R121 projected weights returned 1 m instead of 2.5 m for an exact dyadic sloped interior fixture. R122 passes positive/negative controls, preserves winding, collinear rejection, exact shared edge, near/far and prior regressions. Not a general exact-predicate or production performance claim. R121 recovery followed a redirected URL before rejection; R122 denies redirects before the second request. Loopback and synthetic offline npm ci pass. All nine native configurations, nine source-only geometry commands, three dependency-free unit commands, 5382 world records and release preflight pass. Full locked web validation remains blocked by unavailable registry/cache; strict precision FAIL. Cloudflare exact R109 preview build a4df85ec-178e-459f-b87b-21162dfd222a succeeded; no R122 cloud build, commit, deployment or next phase. Owner cannot download to PC; use an online file/runner route only, no local collector requirement.

[Complete R122 register](milestone-1-master-repair-register-r122.txt).


## R126 — bounded exact-sign civil topology predicate (uncommitted)

R126 independently reconstructs R125 tree `9ef5df1df1563b89bea6d7feaf901af940e566f9`; R125 footprint validation rejects a valid thin planar strip as boundary backtracking because coordinate subtraction rounds away a 2^-55 m separation before the compensated determinant. Replace all strip orientation tests with `native/math64/orientation2d.hpp`: a conservative separated-determinant filter, then error-free two-sum and FMA product expansions of the six original-coordinate products for uncertain signs. Fixed 12-double stack storage; represented chart coordinates zero or absolute value in [2^-200, 2^200], IEEE round-to-nearest, no fast-math/reassociation/contraction. Out-of-domain values explicitly reject. Exact sign is for the represented chart, not unrounded WGS84/projection coordinates, and not a general 3D intersection predicate. No geometry, epsilon, datum, IDs, or physical-role changes. Actual R125 regression exits nonzero with `civil footprint boundary backtracks`; repaired thin-strip control passes, as do the prior 24 negative civil controls, Craig Street controlled fixture and five dateline cases. Independent Python Fraction oracle (test only) evaluates 22,628 represented triples: 9,530 negative, 3,569 collinear, 9,529 positive; C++ tests all six permutations (135,768 checks/configuration) and four domain-rejection controls. Fresh GCC, Clang and nonrecovering ASan/UBSan 15/15 across renderer, terrain, support, civil and orientation. Nine source-only geometry commands, three unit commands, 5,382 persistent world records, release version, precision controls and synthetic locked npm recovery pass. Strict precision FAIL; full R126 web/strict test/browser/GPU/actor validation NOT RUN. Published R122 commit and successful Cloudflare build verified unchanged. No production performance or live gameplay acceptance claim. No new release commit, permanent asset, dependency or release change. No phase advancement.

[Complete R126 register](milestone-1-master-repair-register-r126.txt).


## R127 — enforced orientation execution contract

R127 reproduces an exact-sign contract violation under a non-nearest FP mode: R126 yields +1 instead of zero for two identical represented points under FE_TOWARDZERO. New `std::fegetround()` guard rejects all unsupported modes before orientation arithmetic and leaves caller mode unchanged. New regression fails R126, passes R127; all 15 native configurations PASS, 407,304 rational oracle checks with zero mismatches, 3 rounding-mode controls per orientation configuration. Source-only 9 geometry + 3 units, world 5382/5382, release consistency, precision negative controls and synthetic recovery PASS. Strict precision FAIL; full locked R127 web/strict test/browser/GPU/actor gates NOT RUN. No geometry, assets, dependencies, version or deployment changes. Exact R122 GitHub/Cloudflare baseline verified. [Current handoff](continuation-state.md).

[Complete R127 register](milestone-1-master-repair-register-r127.txt).


## R136 — represented native terrain axes

R136 fresh strict audit FAIL: 26 runtime review candidates, 262144 legacy samples, 821 saturated. Native represented-grid defect repaired without altering legacy or browser precision.

[Audit](r136-terrain-axis-audit.md) · [Evidence](r136-terrain-axis-evidence.txt) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r136.txt).


## R137 — scoped continuation

New guard closes the reproduced R136 unsupported-rounding admission in terrain/geodesy. Strict audit still FAIL: 26 lexical runtime candidates and 262,144 legacy samples, 821 saturated. No new precision exception. [Audit](r137-terrain-rounding-audit.md) · [Evidence](r137-terrain-rounding-evidence.txt) · [Complete register](milestone-1-master-repair-register-r137.txt).


## R138 — scoped continuation

R138 spatial/renderer rounding admissions fixed, binary64 packet scalars and uint64 roles explicit. Strict inventory remains FAIL: 26 runtime candidates, 262,144 legacy samples, 821 saturated. No full FP-environment, hardware or application certificate.

[Audit](r138-spatial-role-audit.md) · [Evidence](r138-spatial-role-evidence.txt) · [Full register](milestone-1-master-repair-register-r138.txt).


## R139 — resident geometry and diagnostic frame shape

Strict gate remains FAIL; R139 role-aware residency keeps binary64 native triangles and uint64 IDs without narrowing. [Audit](r139-residency-audit.md) · [Evidence](r139-residency-evidence.txt) · [Full register](milestone-1-master-repair-register-r139.txt).
