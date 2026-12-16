# R237 · Canal terrain integration and dry bank continuity

[Hub](../README.md) · [Roadmap](physical-world-roadmap.md) · [Quality](quality-register.md) · [Operations](operations.md) · [Next steps](continuation-state.md) · [Register](milestone-1-master-repair-register-r237.txt) · [Results](r237-validation-evidence.txt) · [Release](../../../../CHANGELOG.md) · [Owner issue](https://github.com/vibecodetech/10-99/issues/35)

## Baseline and decisions

Engineering parent [R234](https://github.com/vibecodetech/10-99/commit/1da9c3c8eeb00e91702bf6a9b7eda8bc8fd369d4), 0.1.162-alpha. Last observed successful Cloudflare build 6cd50055-c743-4980-bec6-98cd8475c11a. One active hourly Belize monitor, six paused automations. Retain the [R158 migrated hub](r158-knowledge-migration-audit.md) enforced by [knowledge validation](../../../../scripts/validateKnowledgePaths.mjs). Historical staged records describe their own dates. This checkpoint supersedes their publication status.

Read [R222](r222-terrain-audit.md), [R233](r233-audit.md), [R234](r234-audit.md), [R235](r235-audit.md) and [R236](r236-audit.md) with their adjacent maps and tests. R234 removed duplicate cuts. It could still sample an existing trench. R235 assigned constructed elevations to hidden points and separated structural clearance from rail evidence. R236 added finite feature discovery and a provisional dry transition. Verified the cumulative archive manifest and clean preimage checks before applying both rounds. No world files changed.

**D1 · Implemented.** Nearest wall selection switched elevation targets instantly across a dry bisector. A 0.6 m synthetic gap with grades 1 and 3 m produced a 2 m jump across two micrometres. [CanalTerrainGradeField](../../../../src/planet/canalTerrainGrade.ts) now uses a normalized inverse squared distance mean weighted by each compact cubic kernel. The strongest kernel controls total influence, so multiple walls cannot increase the reach. Exact contact uses the lower contacting grade. Masked ownership remains nearest with lower ties. The transition remains 2 m beyond texel tolerance, a design estimate. Duplicate or inconsistent source sections can bias the mean. True intersecting levels need separate topology evidence.

**D2 · Implemented.** The prior [physical corridor test](../../../../tests/physical-corridor-surfaces.ts) expected a generic sidewalk reserve to break a parallel canal wall solely when the rail ID became unknown. This contradicts the structural policy and the [wall regression](../../../../tests/canal-bank-seams.ts). The replacement requires both sides to stay intact at 5.3 m offset, both to break over the full interval at 4 m, a transverse cut, retained drain clearance and absence of invented rails. Physical sidewalk overlap still requires real footprint evidence.

## Runtime map and verification

[Static inventory](generated-file-map.md) · [R235 map](r235-map.md) · [R236 map](r236-map.md) · [Geometry runner](../../../../scripts/validateGeometry.mjs) · [Seam and support test](../../../../tests/bank-transition-overlap.ts)

```mermaid
flowchart TD
  A[Resolved finite channels] --> B[Mask sections]
  B --> C[Published raster and grade field]
  C --> D[Local terrain sampler]
  C --> E[Finite edge refinement]
  D --> E
  E --> F[Float32 terrain mesh]
  F --> G[Rendering]
  F --> H[Local support BVH]
  C --> H
```

[LocalEnvironment](../../../../src/planet/localEnvironment.ts) owns patch lifetime. [Mask](../../../../src/planet/localCanalMask.ts) stages raster and grade together. [Transition](../../../../src/planet/terrainBankTransition.ts) changes only dry exterior samples. [Seating](../../../../src/planet/microTerrainGeometry.ts) still handles infrastructure. [Mesh](../../../../src/planet/terrainBoundaryMesh.ts) uses shared midpoints with a whole-pass subdivision cap. [LocalTerrainSurface](../../../../src/planet/localTerrainSurface.ts) checks discard separately. Queries visit the local 16 m bucket, with a repeat scan for actual bank contacts. No new controls, persistence, network, source elevation changes or runtime dependencies. Invalid geometry throws. Edited code remains below 500 governed lines. The static map cannot prove dynamic event coverage.

## Acceptance still open

Inspect both sides of canal bends, footbridges and road approaches from water level, walking and flight after deployment. Check walls, rail exclusions, grass spikes, wet support rejection, streaming transitions and frame time. A boundary hit does not guarantee a narrow ribbon is sampled. Multiple crossings per edge, chart seams, mixed elevations, surveyed geometry, performance, road gaps, building scale and physical player acceptance remain open. No estimate of milestone completion. Roll back the cumulative engineering change through a reviewed revert if hosted validation regresses. Preserve permanent world data.
## Local evidence

TypeScript, unit suite, 5,382 world records, Vite build and package preflight passed. 253 of 254 registered geometry and source cases passed together in isolated parallel processes. The contradictory test described in D2 then passed separately, including all 94 overpass sections. The focused rerun also passed. Full hosted gate remains distinct. See [raw checks](r237-validation-evidence.txt).

[Local Swing Bridge capture](r237-swing-bridge.png) confirms player spawn and HUD on Chromium SwiftShader. The far bank remains angular and buildings are schematic. Startup input took 0.493 s. Six-chunk construction took 26.66 s with overlapping test load, including 9.69 s topology and 12.84 s mesh assembly. Profile on an isolated runner before attributing this to a release. No FPS claim. First system browser path was missing, so the scratch launcher used a separate Chromium binary with the same smoke assertions. The local manifest names the parent because the candidate was uncommitted during packaging. Check the published commit separately.

At the player coordinate 17.4953764, -88.1869835, the developer verifier reported SIDEWALK, 2.555 m visible and supported elevation rounded, 0.6 mm delta against 5 mm tolerance. The 4 FPS diagnostic and 53.30 s discarded overload are a warning under software rendering. Investigate separately from the geometric pass.
