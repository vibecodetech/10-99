# R186 — Scoped bidirectional dependency update

Supersedes affected rows of [R185 delta](r185-dependency-delta.md) and [file map](generated-file-map.md). No package, L1/L2, version or coordinate changes.

| File / symbol | Depends on | Consumers |
|---|---|---|
| [terrainTilePublication.ts](../../../../src/planet/terrainTilePublication.ts) / publishTerrainReplacement | ECMAScript Map/Set, caller-owned retire contract | [terrainQuadtree.ts](../../../../src/planet/terrainQuadtree.ts), [terrain-tile-publication.ts](../../../../tests/terrain-tile-publication.ts) |
| terrainQuadtree.ts / updateStreaming | prior dependencies plus terrainTilePublication; R185 terrainResidentVictim retained | earthSceneScript.ts, existing terrain tests, [terrain-cache-coarse-reclamation.ts](../../../../tests/terrain-cache-coarse-reclamation.ts) |
| [byteLeasePool.ts](../../../../src/world/streaming/byteLeasePool.ts) | ECMAScript; header-only change | terrainBufferStorage.ts, terrain-buffer-budget.ts, terrain-tile-publication.ts |
| terrain-tile-publication.ts | node:assert/strict, terrainTilePublication.ts, byteLeasePool.ts | [validateGeometry.mjs](../../../../scripts/validateGeometry.mjs) |
| terrain-cache-coarse-reclamation.ts | existing imports plus [terrainBufferStorage.ts](../../../../src/planet/terrainBufferStorage.ts) constant TERRAIN_TILE_BYTES | validateGeometry.mjs |
| validateGeometry.mjs | prior suites plus terrain-tile-publication | package.json test:geometry, npm run validate, hosted build |

Ownership flow: select inactive victim → accounted detached build → delete old cache entry → publish and protect new owner → transfer mesh if same ID → retire obsolete owner, release in finally → propagate error if thrown. Full AST/semantic regeneration NOT RUN. [Audit](r186-terrain-publication-audit.md) · [Evidence](r186-validation-evidence.txt) · [Register](milestone-1-master-repair-register-r186.txt).
