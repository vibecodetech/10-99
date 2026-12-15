# R224 — release recording, marine handoff and physical reconstruction

[Hub](../README.md) · [R223 release](r223-release-audit.md) · [R222 terrain](r222-terrain-audit.md) · [R221 doors](r221-door-audit.md) · [Roadmap](physical-world-roadmap.md) · [Historical register](milestone-1-master-repair-register-r223.txt) · [R224 register](milestone-1-master-repair-register-r224.txt)

## Baseline and evidence

15 December 2026 America/Belize, uncommitted round 1/2. Exact GitHub branch head b3c577d97e2c0bf1cc617e37e771cc9ddcb1bc2e, v0.1.156-alpha. Cloudflare build 1d89fdf3-4dca-4956-8814-c7c4d3254bef success, exact matching commit; Worker version 3ed7f567-9bd0-47e2-948b-38c2f5c79647, 100%, deployed at 00:56:14 Belize time. Separate GitHub push workflow lookup returned no runs; no independent job-level result. Historical R222 CPU shoreline error is not a visual acceptance result.

Recording: Screen Recording 2026-12-15 010127.mp4; 192711341 bytes; SHA-256 c71e070040b88299eac0aaf1ec6614cfda19de56b5194299ec6791c23f19f6eb. 193.366633 s, 1918x964, 30 fps. 48 representative frames reviewed at approximately four-second intervals, plus selected full-resolution frames. Version HUD matches release. Full original remains in the supplied conversation; selected evidence in this staging bundle only, not GitHub yet.

| ID | Observation | Evidence / acceptance |
|---|---|---|
| R224-V1 | Dark distant ocean and lighter local disc separated by distinct curved boundary, repeated throughout flight. | [89 s](r224-evidence/frame089.jpg). Match lighting, material, fog and tangent footprint at local/coarse handoff. Check day/night, underwater, patch retirement, real canal mouths and no dry land flooding. |
| R224-V2 | Angular/segmented banks and constructed waterfront edges. | [1 s](r224-evidence/frame001.jpg). Compare against mapped coast, bank geometry and independent measurements; no synthetic flattening. |
| R224-V3 | Repetitive generic facades, roofs, institutional building massing and glazing. | [187 s](r224-evidence/frame187.jpg). Identify individual source footprint/height/roof, review architectural imagery and measure. No invented survey dimensions. |
| R224-V4 | Large interior shell with repetitive windows; partitions, room topology, stair access and function not demonstrated. | [166 s](r224-evidence/frame166.jpg), HUD flight at 17.5060 N, 88.1878 W, 2.56 m ASL. Obtain actual architectural evidence; walk/door/collision tests with flight disabled. |
| R224-V5 | Simplified road/sidewalk/path and surrounding vegetation; junction/dimension fidelity remains unverified. | Aerial frames approximately 24–112 s and 144–152 s. Verify road surface classes, lane continuity and walkable support with local probes. |

Flight is not evidence of failed gravity or solid wall collision. No FPS or millisecond inference from a video. Preserve R222-P1 and R222-V1, 139 historical requirements and 118 aliases; 8 partial, zero formally accepted remains historical, not a new measurement.

## Confirmed source findings and candidate decision

1. [oceanSystem.ts](../../../../src/planet/oceanSystem.ts) emits a radial disc using indices a,c,b and b,c,d in east/up/south coordinates. Both nondegenerate faces point down; ring-zero first face collapses. Legacy shader flips normals on back-facing fragments. [oceanPatchTopology.ts](../../../../src/planet/oceanPatchTopology.ts) reverses winding and omits the collapsed face. Independent CPU test covers production dimensions and three alternate grids.
2. [terrainMaterial.ts](../../../../src/planet/terrainMaterial.ts) excludes the local footprint using projected tangent distance; ocean uses spherical 3D distance and an exclusive comparison. Patch candidate uses actual geodetic up and complementary >= cutoff; retains finite canal mask. Tile hemisphere gate remains unchanged; local disc is bounded.
3. Near disc uses a transparent custom reflection, camera-radius-based palette and waves, whereas distant tiles use [terrainTileColor.ts](../../../../src/planet/terrainTileColor.ts) marine linear RGB (.018,.075,.15), MeshStandardMaterial, roughness .88, metalness .04. This is a confirmed incompatible appearance contract, not evidence that every observed pixel is caused by it. [oceanPatchMaterial.ts](../../../../src/planet/oceanPatchMaterial.ts) proposes sharing the existing palette and scene PBR lighting for clipped mapped above-water surfaces. Keep the open-ocean and submerged shader (with corrected winding/clip). This deliberately substitutes calm curved sea for clipped mapped procedural waves; restore physically supported waves with consistent distant presentation before final visual acceptance. Coarse normals, grain, bathymetry and geometry LOD may still differ. No change to hydrology, source data, collision, or persisted architecture packets. Existing geographic eligibility remains; algorithm is shared, not new Belize coordinate special cases. No new dependency.

## Dependency delta (proposed, actual generated inventory pending)

- oceanSystem.ts imports oceanPatchTopology.ts and oceanPatchMaterial.ts; its existing consumers earthSceneScript.ts and sceneWorldPresentation.ts remain. sceneWorldPresentation already forwards cutout.up from LocalEnvironment.
- oceanPatchMaterial.ts imports three and terrainTileColor.ts; owns a disposable material, borrows uniforms and channel texture; consumer oceanSystem.ts; [hook test](../../../../tests/ocean-patch-material.ts).
- oceanPatchTopology.ts imports nothing; consumer oceanSystem.ts; [CPU test](../../../../tests/ocean-patch-topology.ts).
- terrainTileColor.ts adds MARINE_SURFACE export without altering values; consumers terrainTile.ts, oceanPatchMaterial.ts, terrain-screen-detail.ts and new hook test.
- package.json test:unit appends both tests. No version or lockfile dependency change. Regenerate static map and metadata after exact integration; audit affected headers and test links.

## Validation and blockers

[CPU evidence](r224-evidence/topology.txt): 15,890 valid upward nondegenerate triangles, five rejected dimensions, two independent baseline reproductions. Python staging tool syntax PASS. 16 unique ocean source anchors and 2 palette source anchors checked via GitHub connector. Native Git checkout failed DNS in isolated sandbox; full source tree and dependencies were not recovered. No application typecheck, actual material hook, full geometry/world integrity, production build, browser, GPU, performance or owner acceptance run for R224. Candidate not applied to an actual checkout; apply tool verifies exact R223 HEAD and original Git blob bytes before editing. Full map generation and KB publication pending. No push or release change.

R225: reconstruct exact baseline, apply guarded edits, execute pinned validation, exercise real shader with above-water/underwater, mask, dusk and cross-boundary fixtures, reconcile geometry or abandon unsafe candidate; assess building interior source and road/canal evidence. R226: only after prior defects are validated, cumulative commit and all three changelogs; verify CI/Worker identity. No production promotion or new external geographical acquisitions.


R225 superseding candidate: [audit](r225-ocean-audit.md), [map](r225-map.md), [validation](r225-validation-evidence.txt). Original R224 audit remains historical.
