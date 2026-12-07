# R116–R118 — Shared native binary64 geometry and static support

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
