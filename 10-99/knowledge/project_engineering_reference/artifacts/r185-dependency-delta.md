# R185 — Scoped bidirectional dependency map

Supersedes affected rows of [generated file map](generated-file-map.md), not a full regeneration. No dependency package or L2 asset changes. Exact code edges from the six staged source paths:

| File / symbol | Depends on | Consumed by |
|---|---|---|
| [terrainResidentVictim.ts](../../../../src/planet/terrainResidentVictim.ts) / selectTerrainResidentVictim | [residentVictim.ts](../../../../src/world/streaming/residentVictim.ts) / selectResidentVictim, caller-owned ReadonlyMap and ReadonlySet | [terrainQuadtree.ts](../../../../src/planet/terrainQuadtree.ts), [terrain-resident-victim.ts](../../../../tests/terrain-resident-victim.ts) |
| [terrainQuadtree.ts](../../../../src/planet/terrainQuadtree.ts) / updateStreaming | terrainResidentVictim replaces direct residentVictim import; all other imports retained | earthSceneScript.ts, existing cache/terrain tests, [terrain-cache-coarse-reclamation.ts](../../../../tests/terrain-cache-coarse-reclamation.ts) |
| [residentVictim.ts](../../../../src/world/streaming/residentVictim.ts) | ECMAScript, no module imports; implementation unchanged | chunkRamCache.ts, terrainResidentVictim.ts, existing direct unit tests; no direct quadtree import |
| [terrain-resident-victim.ts](../../../../tests/terrain-resident-victim.ts) | node:assert/strict, terrainResidentVictim.ts | [validateGeometry.mjs](../../../../scripts/validateGeometry.mjs) |
| [terrain-cache-coarse-reclamation.ts](../../../../tests/terrain-cache-coarse-reclamation.ts) | node:assert/strict, three, terrainQuadtree.ts, terrainTile.ts, geospatialPipeline.ts, floatingOrigin.ts, wgs84.ts, types.ts | validateGeometry.mjs |
| [validateGeometry.mjs](../../../../scripts/validateGeometry.mjs) | existing tests + both new tests | package.json test:geometry, npm run validate, hosted build |

Runtime: current frontier protection set → admission if full → detail-first/fallback LRU → accounted detached construction → retire old inactive victim → publish replacement. Retained byte and count capacities unchanged. Full semantic/AST map regeneration NOT RUN. [Audit](r185-cache-admission-audit.md) · [Evidence](r185-validation-evidence.txt) · [Full register](milestone-1-master-repair-register-r185.txt).
