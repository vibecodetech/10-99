# R256 source and test map

[Audit](../r256.md) · [Hub](../../README.md) · [Test results](validation.txt)

Static imports and re-exports for the changed source set. Reverse edges include other files present in the scoped checkout. Full repository reverse edges are not verified. Dynamic event paths are in the audit.

## [src/pocket/pocketStudio.ts](../../../../../src/pocket/pocketStudio.ts)

268 governed lines. File: src/pocket/pocketStudio.ts — Pocket Dimension desktop authoring UI.

Imports [src/pocket/assetPanel.ts](../../../../../src/pocket/assetPanel.ts), [src/pocket/generated/recipe.ts](../../../../../src/pocket/generated/recipe.ts), [src/pocket/pocketDatabase.ts](../../../../../src/pocket/pocketDatabase.ts), [src/pocket/pocketFaq.ts](../../../../../src/pocket/pocketFaq.ts), [src/pocket/pocketField.ts](../../../../../src/pocket/pocketField.ts), [src/pocket/pocketModel.ts](../../../../../src/pocket/pocketModel.ts), [src/pocket/pocketViewport.ts](../../../../../src/pocket/pocketViewport.ts), [src/releaseVersion.ts](../../../../../src/releaseVersion.ts)

Consumers [src/index.ts](../../../../../src/index.ts)

## [src/pocket/pocketFaq.ts](../../../../../src/pocket/pocketFaq.ts)

49 governed lines. File: src/pocket/pocketFaq.ts — in-game code-generated asset FAQ.

Imports [src/pocket/generated/recipe.ts](../../../../../src/pocket/generated/recipe.ts), `three`

Consumers [src/pocket/pocketStudio.ts](../../../../../src/pocket/pocketStudio.ts)

## [src/pocket/pocketViewport.ts](../../../../../src/pocket/pocketViewport.ts)

166 governed lines. File: src/pocket/pocketViewport.ts — Three.js isolated real-time creative renderer.

Imports [src/pocket/generated/forestLayout.ts](../../../../../src/pocket/generated/forestLayout.ts), [src/pocket/generated/recipe.ts](../../../../../src/pocket/generated/recipe.ts), [src/pocket/pocketCameraFit.ts](../../../../../src/pocket/pocketCameraFit.ts), [src/pocket/pocketFlight.ts](../../../../../src/pocket/pocketFlight.ts), [src/pocket/pocketModel.ts](../../../../../src/pocket/pocketModel.ts), [src/pocket/pocketObjectScene.ts](../../../../../src/pocket/pocketObjectScene.ts), [src/pocket/pocketPointer.ts](../../../../../src/pocket/pocketPointer.ts), [src/pocket/pocketResourceIndex.ts](../../../../../src/pocket/pocketResourceIndex.ts), [src/pocket/pocketSceneResources.ts](../../../../../src/pocket/pocketSceneResources.ts), [src/pocket/pocketSceneSnapshot.ts](../../../../../src/pocket/pocketSceneSnapshot.ts), `three`, `three/addons/controls/OrbitControls.js`, `three/addons/exporters/GLTFExporter.js`

Consumers [src/pocket/pocketStudio.ts](../../../../../src/pocket/pocketStudio.ts)

## [src/pocket/pocketDatabase.ts](../../../../../src/pocket/pocketDatabase.ts)

55 governed lines. File: src/pocket/pocketDatabase.ts — native transaction boundary for creative persistence.

Imports [src/pocket/pocketModel.ts](../../../../../src/pocket/pocketModel.ts), [src/pocket/pocketStore.ts](../../../../../src/pocket/pocketStore.ts)

Consumers [src/pocket/pocketStudio.ts](../../../../../src/pocket/pocketStudio.ts)

## [src/pocket/pocketModel.ts](../../../../../src/pocket/pocketModel.ts)

87 governed lines. File: src/pocket/pocketModel.ts — versioned, portable creative workspace contract.

Imports [src/pocket/generated/recipe.ts](../../../../../src/pocket/generated/recipe.ts)

Consumers [src/botany/earthSites.ts](../../../../../src/botany/earthSites.ts), [src/pocket/pocketStudio.ts](../../../../../src/pocket/pocketStudio.ts), [src/pocket/pocketSceneSnapshot.ts](../../../../../src/pocket/pocketSceneSnapshot.ts), [src/pocket/pocketResourceIndex.ts](../../../../../src/pocket/pocketResourceIndex.ts), [src/pocket/pocketViewport.ts](../../../../../src/pocket/pocketViewport.ts), [src/pocket/pocketDatabase.ts](../../../../../src/pocket/pocketDatabase.ts), [src/pocket/pocketStore.ts](../../../../../src/pocket/pocketStore.ts), [src/pocket/assetPanel.ts](../../../../../src/pocket/assetPanel.ts), [src/pocket/pocketObjectScene.ts](../../../../../src/pocket/pocketObjectScene.ts), [tests/pocket-resource-index.ts](../../../../../tests/pocket-resource-index.ts), [tests/pocket-botany.ts](../../../../../tests/pocket-botany.ts), [tests/pocket-forest-geometry.ts](../../../../../tests/pocket-forest-geometry.ts), [tests/pocket-dimension.ts](../../../../../tests/pocket-dimension.ts), [tests/pocket-forest.ts](../../../../../tests/pocket-forest.ts), [tests/pocket-scene-snapshot.ts](../../../../../tests/pocket-scene-snapshot.ts)

## [src/pocket/pocketStudio.css](../../../../../src/pocket/pocketStudio.css)

27 governed lines. Owns desktop/responsive layout only; admitted by ../../index.html, styles pocketStudio.ts; depends on

Imports none detected

Consumers see audit for runtime entry

## [src/pocket/assetPanel.ts](../../../../../src/pocket/assetPanel.ts)

66 governed lines. File: src/pocket/assetPanel.ts — individual Pocket assets and Earth destinations.

Imports [src/botany/earthSites.ts](../../../../../src/botany/earthSites.ts), [src/botany/habitat.ts](../../../../../src/botany/habitat.ts), [src/pocket/generated/recipe.ts](../../../../../src/pocket/generated/recipe.ts), [src/pocket/pocketModel.ts](../../../../../src/pocket/pocketModel.ts)

Consumers [src/pocket/pocketStudio.ts](../../../../../src/pocket/pocketStudio.ts), [tests/pocket-botany.ts](../../../../../tests/pocket-botany.ts)

## [src/pocket/generated/forestVegetation.ts](../../../../../src/pocket/generated/forestVegetation.ts)

41 governed lines. File: src/pocket/generated/forestVegetation.ts — tapered spline botanical meshes.

Imports [src/botany/tree.ts](../../../../../src/botany/tree.ts), [src/pocket/generated/forestLayout.ts](../../../../../src/pocket/generated/forestLayout.ts), `three`

Consumers [src/pocket/generated/registry.ts](../../../../../src/pocket/generated/registry.ts)

## [src/pocket/generated/registry.ts](../../../../../src/pocket/generated/registry.ts)

51 governed lines. File: src/pocket/generated/registry.ts — allowlisted native generator dispatch.

Imports [src/botany/habitat.ts](../../../../../src/botany/habitat.ts), [src/botany/tree.ts](../../../../../src/botany/tree.ts), [src/pocket/generated/forestDetails.ts](../../../../../src/pocket/generated/forestDetails.ts), [src/pocket/generated/forestLayout.ts](../../../../../src/pocket/generated/forestLayout.ts), [src/pocket/generated/forestTerrain.ts](../../../../../src/pocket/generated/forestTerrain.ts), [src/pocket/generated/forestVegetation.ts](../../../../../src/pocket/generated/forestVegetation.ts), [src/pocket/generated/recipe.ts](../../../../../src/pocket/generated/recipe.ts), [src/pocket/pocketSceneResources.ts](../../../../../src/pocket/pocketSceneResources.ts), `three`

Consumers [src/pocket/pocketObjectScene.ts](../../../../../src/pocket/pocketObjectScene.ts), [tests/pocket-botany.ts](../../../../../tests/pocket-botany.ts), [tests/pocket-forest-geometry.ts](../../../../../tests/pocket-forest-geometry.ts)

## [src/pocket/generated/recipe.ts](../../../../../src/pocket/generated/recipe.ts)

31 governed lines. File: src/pocket/generated/recipe.ts — reviewed generator catalogue contract.

Imports [src/botany/habitat.ts](../../../../../src/botany/habitat.ts)

Consumers [src/pocket/pocketStudio.ts](../../../../../src/pocket/pocketStudio.ts), [src/pocket/pocketFaq.ts](../../../../../src/pocket/pocketFaq.ts), [src/pocket/pocketViewport.ts](../../../../../src/pocket/pocketViewport.ts), [src/pocket/pocketModel.ts](../../../../../src/pocket/pocketModel.ts), [src/pocket/assetPanel.ts](../../../../../src/pocket/assetPanel.ts), [src/pocket/generated/registry.ts](../../../../../src/pocket/generated/registry.ts), [src/pocket/generated/forestLayout.ts](../../../../../src/pocket/generated/forestLayout.ts), [tests/pocket-forest-geometry.ts](../../../../../tests/pocket-forest-geometry.ts), [tests/pocket-forest.ts](../../../../../tests/pocket-forest.ts)

## [src/pocket/generated/forestDetails.ts](../../../../../src/pocket/generated/forestDetails.ts)

30 governed lines. File: src/pocket/generated/forestDetails.ts — instanced rocks and grass.

Imports [src/pocket/generated/forestLayout.ts](../../../../../src/pocket/generated/forestLayout.ts), `three`

Consumers [src/pocket/generated/registry.ts](../../../../../src/pocket/generated/registry.ts)

## [src/pocket/generated/forestTerrain.ts](../../../../../src/pocket/generated/forestTerrain.ts)

41 governed lines. File: src/pocket/generated/forestTerrain.ts — authored terrain and puddle geometry.

Imports [src/pocket/generated/forestLayout.ts](../../../../../src/pocket/generated/forestLayout.ts), `three`

Consumers [src/pocket/generated/registry.ts](../../../../../src/pocket/generated/registry.ts)

## [src/pocket/generated/forestLayout.ts](../../../../../src/pocket/generated/forestLayout.ts)

54 governed lines. File: src/pocket/generated/forestLayout.ts — deterministic fictional forest spatial plan.

Imports [src/pocket/generated/recipe.ts](../../../../../src/pocket/generated/recipe.ts)

Consumers [src/pocket/pocketViewport.ts](../../../../../src/pocket/pocketViewport.ts), [src/pocket/generated/forestVegetation.ts](../../../../../src/pocket/generated/forestVegetation.ts), [src/pocket/generated/registry.ts](../../../../../src/pocket/generated/registry.ts), [src/pocket/generated/forestDetails.ts](../../../../../src/pocket/generated/forestDetails.ts), [src/pocket/generated/forestTerrain.ts](../../../../../src/pocket/generated/forestTerrain.ts), [tests/pocket-forest-geometry.ts](../../../../../tests/pocket-forest-geometry.ts), [tests/pocket-forest.ts](../../../../../tests/pocket-forest.ts)

## [src/botany/tree.ts](../../../../../src/botany/tree.ts)

86 governed lines. File: src/botany/tree.ts — seeded, connected tree architecture.

Imports [src/botany/habitat.ts](../../../../../src/botany/habitat.ts), [src/botany/plantMesh.ts](../../../../../src/botany/plantMesh.ts), `three`

Consumers [src/planet/biomeFoliageLayer.ts](../../../../../src/planet/biomeFoliageLayer.ts), [src/pocket/generated/forestVegetation.ts](../../../../../src/pocket/generated/forestVegetation.ts), [src/pocket/generated/registry.ts](../../../../../src/pocket/generated/registry.ts)

## [src/botany/habitat.ts](../../../../../src/botany/habitat.ts)

18 governed lines. File: src/botany/habitat.ts — native coastal catalogue and habitat eligibility.

Imports none detected

Consumers [src/botany/tree.ts](../../../../../src/botany/tree.ts), [src/botany/earthSites.ts](../../../../../src/botany/earthSites.ts), [src/botany/plantMesh.ts](../../../../../src/botany/plantMesh.ts), [src/planet/biomeFoliageLayer.ts](../../../../../src/planet/biomeFoliageLayer.ts), [src/pocket/assetPanel.ts](../../../../../src/pocket/assetPanel.ts), [src/pocket/generated/registry.ts](../../../../../src/pocket/generated/registry.ts), [src/pocket/generated/recipe.ts](../../../../../src/pocket/generated/recipe.ts), [tests/pocket-botany.ts](../../../../../tests/pocket-botany.ts)

## [src/botany/earthSites.ts](../../../../../src/botany/earthSites.ts)

45 governed lines. File: src/botany/earthSites.ts — browser-owned Earth planting records.

Imports [src/botany/habitat.ts](../../../../../src/botany/habitat.ts), [src/pocket/pocketModel.ts](../../../../../src/pocket/pocketModel.ts), [src/types.ts](../../../../../src/types.ts), [src/world/legacyTerrainSupport.ts](../../../../../src/world/legacyTerrainSupport.ts)

Consumers [src/planet/plantedAssets.ts](../../../../../src/planet/plantedAssets.ts), [src/pocket/assetPanel.ts](../../../../../src/pocket/assetPanel.ts), [tests/pocket-botany.ts](../../../../../tests/pocket-botany.ts)

## [src/botany/plantMesh.ts](../../../../../src/botany/plantMesh.ts)

138 governed lines. File: src/botany/plantMesh.ts — indexed plant surface builder and twig geometry.

Imports [src/botany/habitat.ts](../../../../../src/botany/habitat.ts), `three`

Consumers [src/botany/tree.ts](../../../../../src/botany/tree.ts), [src/planet/biomeGeometryFactory.ts](../../../../../src/planet/biomeGeometryFactory.ts)

## [src/planet/localEnvironment.ts](../../../../../src/planet/localEnvironment.ts)

401 governed lines. R248 passes resident finite breakline rings to the terrain mesher using the same published mask snapshot.

Imports [src/geodesy/enuQuaternion.ts](../../../../../src/geodesy/enuQuaternion.ts), [src/geodesy/floatingOrigin.ts](../../../../../src/geodesy/floatingOrigin.ts), [src/geodesy/localWgs84Metric.ts](../../../../../src/geodesy/localWgs84Metric.ts), [src/geodesy/wgs84.ts](../../../../../src/geodesy/wgs84.ts), [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts), [src/geospatial/urbanTerrainPolicy.ts](../../../../../src/geospatial/urbanTerrainPolicy.ts), [src/planet/biomeFoliageLayer.ts](../../../../../src/planet/biomeFoliageLayer.ts), [src/planet/biomeGeometryFactory.ts](../../../../../src/planet/biomeGeometryFactory.ts), [src/planet/chunkConstructionProfile.ts](../../../../../src/planet/chunkConstructionProfile.ts), [src/planet/continuousChannelTerrain.ts](../../../../../src/planet/continuousChannelTerrain.ts), [src/planet/localCanalMask.ts](../../../../../src/planet/localCanalMask.ts), [src/planet/localFrameTerrain.ts](../../../../../src/planet/localFrameTerrain.ts), [src/planet/localTerrainFrame.ts](../../../../../src/planet/localTerrainFrame.ts), [src/planet/localTerrainSurface.ts](../../../../../src/planet/localTerrainSurface.ts), [src/planet/microTerrainGeometry.ts](../../../../../src/planet/microTerrainGeometry.ts), [src/planet/microTerrainGrid.ts](../../../../../src/planet/microTerrainGrid.ts), [src/planet/narcoChunk3dManager.ts](../../../../../src/planet/narcoChunk3dManager.ts), [src/planet/plantedAssets.ts](../../../../../src/planet/plantedAssets.ts), [src/planet/playerTerrainPatchReview.ts](../../../../../src/planet/playerTerrainPatchReview.ts), [src/planet/settlementBuilder.ts](../../../../../src/planet/settlementBuilder.ts), [src/planet/terrainBankTransition.ts](../../../../../src/planet/terrainBankTransition.ts), [src/planet/terrainBoundaryMesh.ts](../../../../../src/planet/terrainBoundaryMesh.ts), [src/types.ts](../../../../../src/types.ts), [src/world/cameraTerrainMetrics.ts](../../../../../src/world/cameraTerrainMetrics.ts), [src/world/narcoWorldRepo.ts](../../../../../src/world/narcoWorldRepo.ts), [src/world/terrainReviewSession.ts](../../../../../src/world/terrainReviewSession.ts), `three`

Consumers [tests/local-patch-publication.ts](../../../../../tests/local-patch-publication.ts), [tests/local-frame-terrain.ts](../../../../../tests/local-frame-terrain.ts), [tests/ground-relative-detail.ts](../../../../../tests/ground-relative-detail.ts), [tests/local-terrain-surface.ts](../../../../../tests/local-terrain-surface.ts)

## [src/planet/plantedAssets.ts](../../../../../src/planet/plantedAssets.ts)

34 governed lines. File: src/planet/plantedAssets.ts — local authored Earth overlay.

Imports [src/botany/earthSites.ts](../../../../../src/botany/earthSites.ts), [src/planet/localTerrainFrame.ts](../../../../../src/planet/localTerrainFrame.ts), [src/pocket/pocketObjectScene.ts](../../../../../src/pocket/pocketObjectScene.ts), [src/pocket/pocketSceneResources.ts](../../../../../src/pocket/pocketSceneResources.ts), [src/types.ts](../../../../../src/types.ts), `three`

Consumers [src/planet/localEnvironment.ts](../../../../../src/planet/localEnvironment.ts), [tests/pocket-botany.ts](../../../../../tests/pocket-botany.ts)

## [src/planet/chunkUrbanPropsBuilder.ts](../../../../../src/planet/chunkUrbanPropsBuilder.ts)

366 governed lines. R241 waterwayJunctionOpenings.ts clips coastal structure and support; roadSurfaceTriangles.ts projects retained top; inferred riverBed owned by chunkGpuCandidate.ts. Tests waterway-junction-openings.ts; r241-waterway-junction-audit.md. Candidate.

Imports [src/constants.ts](../../../../../src/constants.ts), [src/geospatial/noise.ts](../../../../../src/geospatial/noise.ts), [src/planet/biomeGeometryFactory.ts](../../../../../src/planet/biomeGeometryFactory.ts), [src/planet/chunkChannelGeometry.ts](../../../../../src/planet/chunkChannelGeometry.ts), [src/planet/chunkCorridorTopology.ts](../../../../../src/planet/chunkCorridorTopology.ts), [src/planet/chunkGeometryUtils.ts](../../../../../src/planet/chunkGeometryUtils.ts), [src/planet/chunkRoadBuilder.ts](../../../../../src/planet/chunkRoadBuilder.ts), [src/planet/constructionElevationMemo.ts](../../../../../src/planet/constructionElevationMemo.ts), [src/planet/corridorPropClearance.ts](../../../../../src/planet/corridorPropClearance.ts), [src/planet/nativeGroundClearance.ts](../../../../../src/planet/nativeGroundClearance.ts), [src/planet/propBuildingClearance.ts](../../../../../src/planet/propBuildingClearance.ts), [src/planet/roadSurfaceTriangles.ts](../../../../../src/planet/roadSurfaceTriangles.ts), [src/planet/waterwayJunctionOpenings.ts](../../../../../src/planet/waterwayJunctionOpenings.ts), [src/planet/worldCollisionSystem.ts](../../../../../src/planet/worldCollisionSystem.ts), [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts), `three`

Consumers [tests/urban-detail-repair.ts](../../../../../tests/urban-detail-repair.ts)

## [src/planet/biomeGeometryFactory.ts](../../../../../src/planet/biomeGeometryFactory.ts)

185 governed lines. 10-99 System B — Biome Vegetation & Ground Detail Geometry Factory

Imports [src/botany/plantMesh.ts](../../../../../src/botany/plantMesh.ts), [src/geospatial/noise.ts](../../../../../src/geospatial/noise.ts), `three`

Consumers [src/planet/chunkUrbanPropsBuilder.ts](../../../../../src/planet/chunkUrbanPropsBuilder.ts), [src/planet/localEnvironment.ts](../../../../../src/planet/localEnvironment.ts), [src/planet/biomeFoliageLayer.ts](../../../../../src/planet/biomeFoliageLayer.ts)

## [src/planet/biomeFoliageLayer.ts](../../../../../src/planet/biomeFoliageLayer.ts)

223 governed lines. 10-99 System B — Biome-Matched Instanced Foliage & Underwater Reef Layer

Imports [src/botany/habitat.ts](../../../../../src/botany/habitat.ts), [src/botany/tree.ts](../../../../../src/botany/tree.ts), [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts), [src/geospatial/noise.ts](../../../../../src/geospatial/noise.ts), [src/planet/biomeGeometryFactory.ts](../../../../../src/planet/biomeGeometryFactory.ts), [src/planet/foliageInstanceTransaction.ts](../../../../../src/planet/foliageInstanceTransaction.ts), [src/planet/localTerrainFrame.ts](../../../../../src/planet/localTerrainFrame.ts), [src/world/legacyTerrainSupport.ts](../../../../../src/world/legacyTerrainSupport.ts), `three`

Consumers [src/planet/localEnvironment.ts](../../../../../src/planet/localEnvironment.ts), [tests/foliage-stage-transaction.ts](../../../../../tests/foliage-stage-transaction.ts)

## [tests/pocket-botany.ts](../../../../../tests/pocket-botany.ts)

61 governed lines. File: tests/pocket-botany.ts — independent seed, habitat, extraction and Earth checks.

Imports `node:assert/strict`, [src/botany/earthSites.ts](../../../../../src/botany/earthSites.ts), [src/botany/habitat.ts](../../../../../src/botany/habitat.ts), [src/planet/localTerrainFrame.ts](../../../../../src/planet/localTerrainFrame.ts), [src/planet/plantedAssets.ts](../../../../../src/planet/plantedAssets.ts), [src/pocket/assetPanel.ts](../../../../../src/pocket/assetPanel.ts), [src/pocket/generated/registry.ts](../../../../../src/pocket/generated/registry.ts), [src/pocket/pocketModel.ts](../../../../../src/pocket/pocketModel.ts), [src/pocket/pocketSceneResources.ts](../../../../../src/pocket/pocketSceneResources.ts), [src/types.ts](../../../../../src/types.ts), `three`

Consumers [test runner](../../../../../package.json)

## [tests/local-frame-terrain.ts](../../../../../tests/local-frame-terrain.ts)

54 governed lines. File: tests/local-frame-terrain.ts — production local frame terrain consistency.

Imports `node:assert/strict`, [src/geodesy/floatingOrigin.ts](../../../../../src/geodesy/floatingOrigin.ts), [src/geodesy/wgs84.ts](../../../../../src/geodesy/wgs84.ts), [src/planet/localEnvironment.ts](../../../../../src/planet/localEnvironment.ts), [src/types.ts](../../../../../src/types.ts), `three`

Consumers [test runner](../../../../../package.json)

## [tests/local-patch-publication.ts](../../../../../tests/local-patch-publication.ts)

104 governed lines. R244 runs the raised wet-bank overlap against production mesh publication.

Imports `node:assert/strict`, [src/geodesy/floatingOrigin.ts](../../../../../src/geodesy/floatingOrigin.ts), [src/planet/chunkCorridorTypes.ts](../../../../../src/planet/chunkCorridorTypes.ts), [src/planet/localCanalMask.ts](../../../../../src/planet/localCanalMask.ts), [src/planet/localEnvironment.ts](../../../../../src/planet/localEnvironment.ts), [src/planet/localTerrainFrame.ts](../../../../../src/planet/localTerrainFrame.ts), [src/planet/microTerrainGrid.ts](../../../../../src/planet/microTerrainGrid.ts), [src/types.ts](../../../../../src/types.ts), `three`

Consumers [test runner](../../../../../package.json)

## [tests/ground-relative-detail.ts](../../../../../tests/ground-relative-detail.ts)

79 governed lines. File: tests/ground-relative-detail.ts — altitude-invariant detail and camera regression.

Imports `node:assert/strict`, [src/dev/freeFlightController.ts](../../../../../src/dev/freeFlightController.ts), [src/geodesy/floatingOrigin.ts](../../../../../src/geodesy/floatingOrigin.ts), [src/geodesy/wgs84.ts](../../../../../src/geodesy/wgs84.ts), [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts), [src/planet/atmosphereSystem.ts](../../../../../src/planet/atmosphereSystem.ts), [src/planet/localEnvironment.ts](../../../../../src/planet/localEnvironment.ts), [src/planet/sceneCameraNear.ts](../../../../../src/planet/sceneCameraNear.ts), [src/planet/terrainMaterial.ts](../../../../../src/planet/terrainMaterial.ts), [src/planet/terrainQuadtree.ts](../../../../../src/planet/terrainQuadtree.ts), [src/types.ts](../../../../../src/types.ts), [src/world/cameraTerrainMetrics.ts](../../../../../src/world/cameraTerrainMetrics.ts), `three`

Consumers [test runner](../../../../../package.json)

## [tests/foliage-stage-transaction.ts](../../../../../tests/foliage-stage-transaction.ts)

61 governed lines. File: tests/foliage-stage-transaction.ts — foliage habitat and CPU publication regression.

Imports `node:assert/strict`, [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts), [src/planet/biomeFoliageLayer.ts](../../../../../src/planet/biomeFoliageLayer.ts), [src/planet/foliageInstanceTransaction.ts](../../../../../src/planet/foliageInstanceTransaction.ts), [src/planet/localTerrainFrame.ts](../../../../../src/planet/localTerrainFrame.ts), [src/types.ts](../../../../../src/types.ts), `three`

Consumers [test runner](../../../../../package.json)
