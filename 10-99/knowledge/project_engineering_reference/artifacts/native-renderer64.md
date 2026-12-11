# R113 — Native binary64 renderer ADR and validation

**Current checkpoint:** [R142 continuation state](continuation-state.md) controls current status, open gates, source authority and next-task order. Earlier dated evidence is historical; do not treat prior validation as fresh R142 evidence.

## R142 — scoped update

Resident geometry snapshot remains intact on empty replacement rejection. [Audit](r142-release-audit.md) · [Evidence](r142-release-evidence.txt).

## R141 — current scoped update

R64SCN1/2 diagnostic bytes unchanged; authenticated L2 reader uses existing shared spatial admission, physical/render role parity regression preserved. [Audit and tests](r141-asset-admission-audit.md).

## R140 — current scoped update

Shared io64 geometry word transport extracted from R64SCN1/2; exact valid diagnostic bytes and existing roles are preserved, separate experimental R64CHK1 L2 codec uses same scalar operations. [Audit](r140-chunk-audit.md) · [Evidence](r140-chunk-evidence.txt) · [Full register](milestone-1-master-repair-register-r140.txt).

## R114 — current native binary64 migration contract

R114 re-audit: R113 had a real double-miss at an oblique shared triangle edge, reproduced at lunar-distance coordinates. R114 projects endpoints into a shared ray-aligned 2D chart and evaluates signed edges consistently with inclusive boundaries. Eight seam and sixteen interior controls pass across origin, Earth and +/- lunar offsets and both windings; extreme/degenerate predicates still not certified. NARE v3 codec added; no full native scene adapter, GPU acceleration, gameplay or legacy retirement. See native-terrain64.md. Read [native renderer ADR](native-renderer64.md), [precision audit](numeric-precision-audit.md), [terrain storage](native-terrain64.md) and [controlling roadmap](physical-world-roadmap.md). Earlier revision-specific evidence below remains historical; it does not describe a compliant native game.

**Decision:** Owner authorized moving away from WebGL, including a native engine if required. Select a custom C++20 binary64 reference ray renderer and a compute-first native production architecture. Vulkan FP64 compute is the preferred acceleration candidate, not a verified production backend. Status: **Experimental CPU reference implemented; production migration BLOCKED / NOT VERIFIED.** Baseline R109 `493b1867d26970083170f63d0dc2bac8660fd583`, R112 tree `032a6760d9e78b6fa4199fc58bd278a5a0dc9a19`. Preserve the existing browser engine, source and L2 assets until replacement gates pass. No commit authorization this turn.

## Decision and alternatives

| Option | Decision | Reason |
|---|---|---|
| WebGL / Three.js | Legacy only during migration | No native shader binary64, current geometry stores lower-precision values. |
| Standard WebGPU | Rejected as strict-FP64 backend | WGSL concrete runtime float types are f32 and optional f16. |
| Native ordinary graphics pipeline | Not sufficient alone | Optional double shader capability does not imply binary64 interpolation, rasterization, depth or texture sampling. |
| D3D12 compute | Secondary candidate | Optional double shader operations, Windows-specific; end-to-end precision and driver tests required. |
| Vulkan compute | Preferred GPU candidate | Explicit shaderFloat64 feature; compute-first can own numerical intersection, depth, lighting and storage instead of relying on fixed-function rasterization. Need actual device, shaderFloat64 and all required integer/storage features, SPIR-V type/operation inspection, driver execution, performance/feature checks. |
| Native C++20 software | Selected reference and potential fallback | Full control over IEEE binary64 math, geometry, bounds, visibility, depth and RGB. Does not require GPU shader or fixed-function rasterization. Actual gameplay performance not established. |

References: Vulkan physical features https://docs.vulkan.org/refpages/latest/refpages/source/VkPhysicalDeviceFeatures.html ; Vulkan rasterization https://docs.vulkan.org/spec/latest/chapters/primsrast.html ; WGSL https://www.w3.org/TR/WGSL/ ; D3D12 options https://learn.microsoft.com/en-us/windows/win32/api/d3d12/ns-d3d12-d3d12_feature_data_d3d12_options . No platform or hardware alone guarantees the entire pipeline uses binary64. No approved implicit display/pixel/archive integer encoding exception. The reference uses exact byte transport to encode binary64 and exact uint64 fields. OS APIs and byte transport are not physical float arithmetic; literal all-bitwidth compliance remains open, not waived.

## Implemented reference scope and ownership

- `native/renderer64/geometry.hpp`: binary64 vector/triangle/ray/hit contracts, uint64 primitive IDs. Compile-time IEEE binary64 and uint64 assertions.
- `scene.hpp` / `scene.cpp`: immutable triangle BVH, double bounds (one-ULP padding), balanced median split, ray-triangle intersection, near/far, deterministic depth tie policy, invalid input rejects. Not a watertight intersection certificate; not a gameplay collider.
- `render.hpp` / `render.cpp`: pinhole camera, binary64 direction, ray distance, RGB, uint64 pixel ownership. Single-thread, flat-color first-hit surface rendering. No textures, PBR, animation, lighting integration, clouds, shadows, terrain LOD, UI, XR, physics or asset streaming yet.
- `packet.hpp` / `packet.cpp`: lossless little-endian diagnostic scene/frame interchange; bounded frame and triangle counts, malformed input rejection. Does not replace any L1/L2 asset format.
- `main.cpp`: headless native executable, stdin to stdout; no game or filesystem changes. Linux tested only.
- `tests/native/renderer64_test.cpp`: analytic planes at origin, Earth and positive/negative lunar offsets, one millimetre and centimetre discrimination, distant depth, oblique rays, clips, empty scenes, deterministic frame ownership, 256 multi-leaf BVH controls, malformed geometry/camera, CPU frame observations.
- `tests/native/test_renderer64_packet.py`: independent packet bytes and parser, exact uint64 ID above JS safe integer, binary64 RGB/depth, three offset cases, real archived West Canal building source triangle (controlled 2 m ellipsoid height, not reconstructed building or surveyed data), five malformed packet controls.
- `scripts/testRenderer64.py`: reproducible strict C++20 build and both fixtures, optional sanitizer. Compiler warnings are errors; no fast-math, FP contraction off. Compiles temporary executables, no deployment.
- `scripts/auditNumericPrecision.py` and `tests/native/test_precision_inventory.py`: fix native-source scan coverage and malformed NARE metadata validation; legacy v1 saturation remains reportable; strict whole-engine gate still red. Lexical findings include comments and strings; no compiler dataflow proof.
- `scripts/generateKnowledgeMap.mjs`: native authored file inventory and literal includes/reverse includes; Python subprocess, linker edges and public native contracts manually mapped here. No semantic preprocessor or dynamic dependency claim.

### Dependency and consumer map

| Provider | Consumers / contract |
|---|---|
| `geometry.hpp` | `scene.hpp`, transitive scene/render/packet/tests; Vec3, Ray, Triangle, Hit, unit/dot/cross/finite |
| `scene.hpp`, `scene.cpp` | `render.hpp`, `render.cpp`, `main.cpp`, C++ fixture; Scene construction/trace; immutable geometry and BVH |
| `render.hpp`, `render.cpp` | `packet.hpp`, `packet.cpp`, `main.cpp`, C++ fixture; Camera/Frame/render |
| `packet.hpp`, `packet.cpp` | `main.cpp`, independent Python fixture through executable; ScenePacket/readScene/writeFrame |
| `main.cpp` | Python packet test (stdin/stdout contract), external diagnostic caller |
| `renderer64_test.cpp` | `scripts/testRenderer64.py` compile/link and execute |
| `test_renderer64_packet.py` | `scripts/testRenderer64.py` subprocess; original `public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json` read-only witness |
| `auditNumericPrecision.py` | `test_precision_inventory.py` via importlib; engineering audit CLI |
| `generateKnowledgeMap.mjs` | canonical generated-file-map.md and knowledge hub |

### Binary packet version 1

All words are little-endian 8-byte scalars. Input: magic `R64SCN1\n` (8 octets); width, height, triangle count (uint64); camera origin/forward/up (3 binary64 each), vertical FOV radians, near/far metre distances (binary64); each triangle ID (uint64), vertices a/b/c and RGB (12 binary64). Output: `R64FRM1\n`, width/height, row-major pixels (uint64 ID, binary64 ray distance and RGB). ID zero and positive infinity depth represent miss. Caller requires success exit and exact length before consuming output. Bounded input 1,000,000 triangles; width/height each <=4096 and <=4,194,304 pixels. These are diagnostic allocation bounds, not geographical limits. No automatic conversion from old float geometry; no display quantization performed. Native CLI is not yet integrated into the gameplay pipeline.

Reproduce: `python scripts/testRenderer64.py` and `CXX=clang++ python scripts/testRenderer64.py`; sanitizer `python scripts/testRenderer64.py --sanitize`; audit fixture `PYTHONDONTWRITEBYTECODE=1 python tests/native/test_precision_inventory.py`. Standalone build: `g++ -std=c++20 -O3 -fno-fast-math -ffp-contract=off native/renderer64/{scene,render,packet,main}.cpp -o renderer64`; feed a valid packet via stdin. On Windows a binary-mode transport adapter and compiler/device validation are still necessary.

## Acceptance and migration sequence

1. R113 re-audit exact R112, preserve physical corrections and 139 historical requirements/118 aliases. Reference numeric/packet validation; hardware probe; all prior applicable web regression gates. No full-engine certification.
2. Phase 1: versioned L2 binary64 terrain format, original elevation recovery (821 legacy saturated samples cannot be restored by widening); migrate canonical civil geometry and terrain/collision index; eliminate premature rounding, independently measure building/road/property and source accuracy. Keep 5,608 candidate overlaps / 411 centreline witnesses unadjudicated until evidence supports correction.
3. Native CPU adapter: one canonical scene source, native construction and physics contract, compare actual source and native reference geometry, preserve ID and lifecycle; no reconstruction from already narrowed buffers as authoritative. Implement robust shared-edge predicates, ray/BVH error budgets, native camera/origin, lossless data contract, streaming ownership, and source-backed road/building collision parity. Reject mixed lower-precision scene data in strict mode.
4. GPU capability gate: native device enumeration, FP64 arithmetic and required exact integer/storage features; compile compute shader with explicit double types; inspect SPIR-V for prohibited lower-precision physical ops, run independent 1 mm/1 cm, visibility and depth fixtures; compare CPU/GPU output and reproducibility on actual target hardware. No silent lower-precision fallback. If hardware not capable, CPU reference stays usable for diagnostics only unless actual performance meets acceptance; evaluate hardware requirements or alternative compliant compute. No GPU backend implemented in R113.
5. Production renderer: tested double-precision traversal, lighting/materials, textures/atmosphere, LOD, physical collision parity, event/input/window/audio/XR compatibility, timing and memory. Assess actual target platform capability and presentation encoding explicitly. No promise of interactive planetary rendering from microbenchmark. Preserve deployable browser legacy until native feature parity and owner approval of cutover; Cloudflare remains source/data hosting as applicable, native build/distribution and signing are planned, not deployed.
6. Continue owner-approved phases 2–7 in order; achieve real Earth and Moon rendering and physical traversal, measure actual distance/precision/terrain/road and building dimensions. Streaming work only when enabling this roadmap. All historical tests and source records remain valid gates.

## Scope limitations

Reference rays handle binary64 geometry and depth only. No material shading, acceleration GPU kernel, actual frame presentation, live game, desktop package or physical collision integration. Strict gate remains FAIL/BLOCKED because legacy runtime, lower-precision persisted assets and presentation/dependency policy remain. Hardware test cannot prove FP64 on owner hardware. Native compiler/hardware precision is checked locally only. No claim that all 64-bit operations are exact or that binary64 solves source-geography conflicts. See R113 register/evidence for run outputs and status.

### R115 — native terrain integration

Shared Vec3/dot/cross/unit/finite now live in `native/math64/vec3.hpp`; `geometry.hpp` imports it and owns Ray/Triangle/Hit. Native WGS84 projection depends only on the shared math header, not the renderer. `native/terrain64/grid` and `surface` convert validated v3 source nodes with caller-provided explicit ellipsoid-height conversion into Scene-compatible triangles. See [native terrain contract](native-terrain64.md) and `scripts/testTerrain64.py` for actual writer/baker integration and tested renderer visibility. Native physical collision, residency, acceleration, desktop presentation and gameplay still outstanding.

## R116 — shared physical spatial ownership

`native/spatial64/geometry.hpp` owns Ray/Triangle/Hit/SurfaceHit; `native/spatial64/triangleIndex.hpp/.cpp` owns the previous Scene BVH and watertight intersection. `renderer64/scene.hpp` aliases TriangleIndex and `geometry.hpp` re-exports shared types. Former renderer64/scene.cpp removed. No change to compact Hit/frame packet. `traceSurface` requests face normal separately for the static physics64 probe; `trace` does not normalize faces for rendering. Finite cross product with overflowing norm rejected. See [native physical contract](native-physical64.md). Native player/civil/GPU acceptance remains open.

## R119 — inclusive depth boundary consistency

The shared spatial index now preserves exactly equal contributing projected depths without an area-weighted multiply/divide round trip. This repairs inclusive near/far clipping and exact-depth tie handling for the reproduced constant-depth surfaces, without changing the general oblique interpolation or widening the geometry/clip range. See [native physical contract](native-physical64.md) and [R119 register](milestone-1-master-repair-register-r119.txt). Renderer C++ and archived packet tests pass under GCC, Clang and sanitizers; native GPU and deployed rendering remain unverified.


## R120 — canonical projected depth

R120 replaces projected depth evaluation to make identical face permutations and exact-on-edge sloped depth deterministic within the reference build. Original winding, exact constant depth, strict clipping, stable ID policy and prior slope/normal fixes retained. Both new regressions fail R119 and pass R120. Nine native configurations, nine source-only commands, three unit commands and all 5,382 world records pass. Full legacy validation and strict precision still blocked. No commit, deployment or next phase.

The reference renderer uses the same shared numerical owner; six vertex permutations and both scene orders now agree. Sloping shared-edge depth does not depend on the opposite vertex. No guarantee for general oblique coplanar triangulations or exact predicates; diagnostic performance only. See [complete R120 register](milestone-1-master-repair-register-r120.txt).


## R121 — reference camera and dependency recovery

R121 repairs the native reference camera basis: construct the cross product from independently power-of-two-scaled source directions before unit normalization, explicitly reject zero/nonrepresentable directions and a collapsed perspective scale. R120 accepted proportional vectors (1,2,3) and (11,22,33) and a smallest-positive binary64 FOV; both now reject. Six collinear cases, three scaling cases, valid camera and two malformed packet controls pass; existing R120 depth and other native regressions retained. The actual locked package inventory is 199 entries, 105 Linux x64/glibc payloads, 94 incompatible optional entries excluded. Default cache contains none; alternate system cache contains only seven exact payloads across the full lock. Registry DNS/proxy unavailable. New optional locked-payload recovery utility verifies SHA-512 and exact lock identity; synthetic collect and offline npm install pass, real acquisition NOT RUN. Nine native configurations, nine source-only commands, three unit commands, world integrity and release preflight pass. Strict precision and full legacy gates remain blocked; no publication or phase advancement.

[Complete R121 register](milestone-1-master-repair-register-r121.txt).

`native/renderer64/cameraBasis.hpp` depends on `native/math64/vec3.hpp`; direct consumers `render.cpp`, `tests/native/renderer64_test.cpp`; packet tests exercise `main.cpp` -> `render.cpp`. No guarantee of exact predicates for all nearly collinear directions.


## R122 — shared compensated determinants and validation boundary

R122 replaces cancellation-sensitive 2x2 determinants in shared native vector cross products and projected triangle edge weights with symmetric explicit binary64 FMA residual compensation for close finite products. R121 rejected a valid near-parallel camera and a nonzero-area face (exact determinant 2^-54); independently retaining R121 projected weights returned 1 m instead of 2.5 m for an exact dyadic sloped interior fixture. R122 passes positive/negative controls, preserves winding, collinear rejection, exact shared edge, near/far and prior regressions. Not a general exact-predicate or production performance claim. R121 recovery followed a redirected URL before rejection; R122 denies redirects before the second request. Loopback and synthetic offline npm ci pass. All nine native configurations, nine source-only geometry commands, three dependency-free unit commands, 5382 world records and release preflight pass. Full locked web validation remains blocked by unavailable registry/cache; strict precision FAIL. Cloudflare exact R109 preview build a4df85ec-178e-459f-b87b-21162dfd222a succeeded; no R122 cloud build, commit, deployment or next phase. Owner cannot download to PC; use an online file/runner route only, no local collector requirement.

[Complete R122 register](milestone-1-master-repair-register-r122.txt).


## R123 — rendering versus solid participation

`TriangleIndex::trace` and `traceSurface` remain visible-domain queries. New `tracePhysicalSurface` applies explicit solid admission before depth selection; no separate narrowed geometry. Visible-only overlay remains visible; native physical support cannot use it. R64SCN1 scene packet stays byte-compatible and explicitly decodes legacy faces as solid; role-aware persistence/packet version remains unimplemented. Framebuffer output unchanged. Fresh renderer/terrain/support/civil GCC/Clang/nonrecovering ASan/UBSan configurations pass (12/12). No native GPU, transparency, gameplay camera or live browser claim. [Physical contract](native-physical64.md#r123--physical-participation-and-finite-civil-strips).


## R138 — scoped continuation

R64SCN2 header remains 128 bytes; each triangle is uint64 ID, uint64 role (1 solid, 2 visual_only), 12 binary64 values (A/B/C/RGB), 112 bytes total. readScene accepts legacy R64SCN1 (104-byte triangle, implicitly solid); writeScene writes v2 only, checks all roles and size before first byte. R64FRM1 unchanged. The reader rejects bad roles, trailing/truncated records. TriangleIndex/render retain geometry/camera admission. Not L2 storage or a crash-safe file publisher.

[Audit](r138-spatial-role-audit.md) · [Evidence](r138-spatial-role-evidence.txt) · [Full register](milestone-1-master-repair-register-r138.txt).


## R139 — resident geometry and diagnostic frame shape

R64FRM1 writer checks bounded dimensions and exact cardinality before output; valid packet bytes unchanged. New residency fixture invokes real renderer. [Audit](r139-residency-audit.md) · [Evidence](r139-residency-evidence.txt) · [Full register](milestone-1-master-repair-register-r139.txt).


## R162 — staged engineering continuation

R64SCN1 and R64SCN2 scene decoding now grow for complete records instead of the declared count. Largest ordinary allocation for 128-byte malformed header reduced from 112000000 to 48 bytes in controlled fixtures; v1 all-solid and v2 exact role replay retained. All complete native runners GCC/Clang/Clang sanitizers pass; no runtime GPU or actor acceptance.

[Audit](r162-stream-capacity-audit.md) · [Evidence](r162-stream-capacity-evidence.txt) · [Dependency delta](r162-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r162.txt).


## R166 — staged continuation (2026-12-10)

Both scene packet formats now call the shared exact stream-end validator. Integrated scene regression execution remains outstanding.

Evidence: [audit](r166-stream-end-audit.md), [validation](r166-validation-evidence.txt), [dependency delta](r166-dependency-delta.md), [repair register](milestone-1-master-repair-register-r166.txt), [continuation state](continuation-state.md).


## R167 — exception-mask safe admission

Shared clean EOF correction; full optimized native renderer runner PASS, scoped sanitizer PASS. No format/production rendering change. [R167 native stream audit](r167-stream-mask-audit.md) · [Evidence](r167-validation-evidence.txt) · [Dependency delta](r167-dependency-delta.md) · [Handoff](continuation-state.md).
