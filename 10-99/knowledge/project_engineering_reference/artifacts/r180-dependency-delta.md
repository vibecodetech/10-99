# R180 dependency delta

- [terrainScreenDetail.ts](../../../../src/planet/terrainScreenDetail.ts) pure policy; no imports. Consumers [terrainQuadtree.ts](../../../../src/planet/terrainQuadtree.ts), [terrain-screen-detail.ts](../../../../tests/terrain-screen-detail.ts), [terrain-coverage.ts](../../../../tests/terrain-coverage.ts). Exports TERRAIN_GRID_PIXEL_TARGET, TERRAIN_GRID_PIXEL_MERGE, terrainProjectionScalePx, terrainGridPitchPx, shouldRefineTerrain.
- [terrainCoverage.ts](../../../../src/planet/terrainCoverage.ts) no longer exports shouldRefineTerrain; existing two consumers redirected. Coverage and budget functions unchanged.
- [terrainTileColor.ts](../../../../src/planet/terrainTileColor.ts) type dependency ../types.ts; consumers [terrainTile.ts](../../../../src/planet/terrainTile.ts), terrain-screen-detail.ts. Exports TerrainColorSample, LinearTerrainColor, terrainTileColor. Does not own physical bed or stage.
- earthSceneScript.ts supplies viewport height callback to terrainQuadtree.ts, which uses existing terrainTile.TILE_GRID_SEGMENTS and camera projection. Removed ecefToGeodetic import from quadtree; remaining WGS84 imports retained.
- terrain-coverage.ts imports new test; existing geometry runner entry retained. Full compiler inventory regeneration NOT RUN; historical inventory retained. [Audit](r180-terrain-audit.md) · [Evidence](r180-validation-evidence.txt).
