# R183 — Scoped dependency map

| Module | Direct dependency | Consumer / public surface |
| --- | --- | --- |
| [terrainGridTopology.ts](../../../../src/planet/terrainGridTopology.ts) | None | terrainTile.ts, terrain-grid-topology.ts; writeTerrainGridIndices |
| [terrainTile.ts](../../../../src/planet/terrainTile.ts) | new terrainGridTopology.ts; existing geospatialPipeline.ts, legacyTerrainSupport.ts, wgs84.ts, source membership policies, Three.js | terrainQuadtree.ts, terrainBufferStorage.ts, actual mesh tests; buildTerrainTile unchanged |
| [terrain-grid-topology.ts](../../../../tests/terrain-grid-topology.ts) | node:assert/strict, terrainGridTopology.ts | validateGeometry.mjs child process |
| [terrain-grid-topology-mesh.ts](../../../../tests/terrain-grid-topology-mesh.ts) | node:assert/strict, terrainTile.ts, terrainBufferStorage.ts, geospatialPipeline.ts, wgs84.ts, types.ts type | validateGeometry.mjs child process |
| [validateGeometry.mjs](../../../../scripts/validateGeometry.mjs) | existing runner registry, R182 climate test retained; two new R183 suite names | npm test:geometry / Cloudflare build |

Normal array temporary wet flags are overwritten before publication; no new buffer ownership. Center sampler is physical only and uses existing source membership invalidation. No full AST regeneration; this scoped delta supersedes affected rows; runtime and semantic relationships not inferred beyond inspected code. [Audit](r183-terrain-topology-audit.md) · [R182 delta](r182-dependency-delta.md).
