# R187 — static map and runtime ownership delta

[Regenerated static map](generated-file-map.md): 963 authored files, 3661 direct edges, TS5.8.3 AST parser, exact blob dc7487a8bf9a6df9b12371435c5363cc82d745b9. All 77 changed rows against R184 transferred, exact local hash verified, no authored paths removed. Dynamic/native semantic and governed LOC audits separate. [R185 delta](r185-dependency-delta.md) and [R186 delta](r186-dependency-delta.md) preserved.

| File / symbol | Depends on | Consumers |
|---|---|---|
| [terrainCacheCleanup.ts](../../../../src/planet/terrainCacheCleanup.ts) / completeTerrainCleanup | ECMAScript iterable/AggregateError | [terrainQuadtree.ts](../../../../src/planet/terrainQuadtree.ts) clearTileCache/dispose |
| terrainQuadtree.ts | R185/R186 dependencies plus cleanup helper | earthSceneScript.ts, sceneDiagnostics.ts, sceneTerrainWarmup.ts, sceneWorldPresentation.ts and tests in map |
| [terrain-cache-cleanup.ts](../../../../tests/terrain-cache-cleanup.ts) | terrainQuadtree, terrainTile, GeospatialPipeline, FloatingOrigin, wgs84, types, three, node:assert/strict | [validateGeometry.mjs](../../../../scripts/validateGeometry.mjs) |
| validateGeometry.mjs | prior suites + full cleanup regression | package.json test:geometry/validate/hosted build |
| [releaseVersion.ts](../../../../src/releaseVersion.ts) | no imports | chunkResidencyPlan.ts, hudController.ts, release validators |

Runtime: snapshot owners → detach maps/queues/stats → block clear-time reentry → remove scene meshes → retire every old logical lease despite callback faults → propagate errors → release clear guard. dispose also attempts material retirement. L1/L2 unchanged. [Audit](r187-release-audit.md) · [Evidence](r187-validation-evidence.txt) · [Dependency delta](r187-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r187.txt) · [Raw validation](r187-raw-validation.txt).
