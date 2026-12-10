# src/geospatial — source inventory and bidirectional static relationship candidates

[Master hub](../../README.md) · [Inventory index](../source-inventory.md) · [Governance](../governance.md)

Snapshot: [14d2871](https://github.com/vibecodetech/10-99/commit/14d287150e1a1f831e7986be0b46c70c928c9fed). Source read via GitHub and blob SHA matched against tracked tree. Lexical TS/JS candidates, not compiler-resolved edges; comments/strings may cause false positives and alias/dynamic imports may be missed. Python/CSS inventoried only. Physical lines include comments/blanks. Exports are detected named declaration candidates, not complete member or re-export inventory. A blank cell is not proof of absence.

## src/geospatial/americasAtlas.ts

- Source: [src/geospatial/americasAtlas.ts](../../../../../src/geospatial/americasAtlas.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/geospatial/americasAtlas.ts); blob SHA `bd7c1cf1be7568268efec6e6a8a5d0c190ca4f42`.
- Physical lines: 1801; coverage: lexical TS/JS.
- Direct local import candidates: [src/geodesy/wgs84.ts](../../../../../src/geodesy/wgs84.ts); [src/types.ts](../../../../../src/types.ts); [src/geospatial/worldVectorData.ts](../../../../../src/geospatial/worldVectorData.ts).
- Reverse import candidates: [src/constants.ts](../../../../../src/constants.ts); [src/dev/verificationSuite.ts](../../../../../src/dev/verificationSuite.ts); [src/planet/earthSceneScript.ts](../../../../../src/planet/earthSceneScript.ts); [src/planet/earthTextureBaker.ts](../../../../../src/planet/earthTextureBaker.ts); [src/planet/settlementBuilder.ts](../../../../../src/planet/settlementBuilder.ts); [src/ui/mapVectorOverlay.ts](../../../../../src/ui/mapVectorOverlay.ts); [src/world/narcoSearchIndex.ts](../../../../../src/world/narcoSearchIndex.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `const BELIZE_CITY_STREETS`; `const BELIZE_CITY_LANDMARKS`; `const AMERICAS_ATLAS`; `const ALL_LOCATION_PRESETS`; `interface CityLightAnchor`; `function getGlobalCityLightAnchors`; `function findNearestSettlement`; `function getSettlementsInRadius`; `function getDeterministicStreetGridForSettlement`; `function resolveLocationContext`.

## src/geospatial/biomeClassifier.ts

- Source: [src/geospatial/biomeClassifier.ts](../../../../../src/geospatial/biomeClassifier.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/geospatial/biomeClassifier.ts); blob SHA `736538f94d76c853a6a96c2f2164458671db144b`.
- Physical lines: 312; coverage: lexical TS/JS.
- Direct local import candidates: [src/types.ts](../../../../../src/types.ts); [src/geospatial/noise.ts](../../../../../src/geospatial/noise.ts).
- Reverse import candidates: [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `interface BiomeResult`; `function classifyBiome`.

## src/geospatial/continentData.ts

- Source: [src/geospatial/continentData.ts](../../../../../src/geospatial/continentData.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/geospatial/continentData.ts); blob SHA `ae1ee90c6c446b23327180d258bcbe61be18c3dc`.
- Physical lines: 391; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/ui/minimapView.ts](../../../../../src/ui/minimapView.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `interface GeoPolygon`; `interface ReliefFeature`; `const LAND_POLYGONS`; `const RELIEF_FEATURES`; `function evaluateLandMask`.

## src/geospatial/geospatialPipeline.ts

- Source: [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/geospatial/geospatialPipeline.ts); blob SHA `83f0dd676d33b0d33fb3144c0fca5f98ba86aac6`.
- Physical lines: 357; coverage: lexical TS/JS.
- Direct local import candidates: [src/constants.ts](../../../../../src/constants.ts); [src/types.ts](../../../../../src/types.ts); [src/world/narcoElevationGrid.ts](../../../../../src/world/narcoElevationGrid.ts); [src/world/narcoHydrology.ts](../../../../../src/world/narcoHydrology.ts); [src/world/narcoWorldRepo.ts](../../../../../src/world/narcoWorldRepo.ts); [src/geospatial/biomeClassifier.ts](../../../../../src/geospatial/biomeClassifier.ts); [src/geospatial/continentData.ts](../../../../../src/geospatial/continentData.ts); [src/geospatial/noise.ts](../../../../../src/geospatial/noise.ts).
- Reverse import candidates: [src/character/characterController.ts](../../../../../src/character/characterController.ts); [src/dev/verificationSuite.ts](../../../../../src/dev/verificationSuite.ts); [src/planet/biomeFoliageLayer.ts](../../../../../src/planet/biomeFoliageLayer.ts); [src/planet/chunkBuildingBuilder.ts](../../../../../src/planet/chunkBuildingBuilder.ts); [src/planet/chunkCorridorTopology.ts](../../../../../src/planet/chunkCorridorTopology.ts); [src/planet/chunkLandmarkBuilder.ts](../../../../../src/planet/chunkLandmarkBuilder.ts); [src/planet/chunkResidencyPlan.ts](../../../../../src/planet/chunkResidencyPlan.ts); [src/planet/chunkRoadBuilder.ts](../../../../../src/planet/chunkRoadBuilder.ts); [src/planet/chunkUrbanPropsBuilder.ts](../../../../../src/planet/chunkUrbanPropsBuilder.ts); [src/planet/earthSceneScript.ts](../../../../../src/planet/earthSceneScript.ts); [src/planet/earthTextureBaker.ts](../../../../../src/planet/earthTextureBaker.ts); [src/planet/localEnvironment.ts](../../../../../src/planet/localEnvironment.ts); [src/planet/narcoChunk3dManager.ts](../../../../../src/planet/narcoChunk3dManager.ts); [src/planet/settlementBuilder.ts](../../../../../src/planet/settlementBuilder.ts); [src/planet/terrainQuadtree.ts](../../../../../src/planet/terrainQuadtree.ts); [src/planet/terrainTile.ts](../../../../../src/planet/terrainTile.ts); [src/ui/fullMapInspector.ts](../../../../../src/ui/fullMapInspector.ts); [src/ui/fullMapView.ts](../../../../../src/ui/fullMapView.ts); [src/ui/hudController.ts](../../../../../src/ui/hudController.ts); [src/ui/internalMapRenderer.ts](../../../../../src/ui/internalMapRenderer.ts); [src/ui/minimapView.ts](../../../../../src/ui/minimapView.ts); [tests/bridge-parity.ts](../../../../../tests/bridge-parity.ts); [tests/north-front-traversal.ts](../../../../../tests/north-front-traversal.ts); [tests/road-geometry-ownership.ts](../../../../../tests/road-geometry-ownership.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `class GeospatialPipeline`.

## src/geospatial/mercatorMath.ts

- Source: [src/geospatial/mercatorMath.ts](../../../../../src/geospatial/mercatorMath.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/geospatial/mercatorMath.ts); blob SHA `d753547b61b27a4947bfdc92c20c2223bb6af3f3`.
- Physical lines: 64; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: [src/ui/fullMapView.ts](../../../../../src/ui/fullMapView.ts); [src/ui/internalMapRenderer.ts](../../../../../src/ui/internalMapRenderer.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `type MapLayerStyle`; `function clampMercatorLat`; `function normalizeLon`; `function latLonToWorldPixel`; `function worldPixelToLatLon`; `function metersPerPixelAtLat`.

## src/geospatial/noise.ts

- Source: [src/geospatial/noise.ts](../../../../../src/geospatial/noise.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/geospatial/noise.ts); blob SHA `748eedbacd7a3fcd80cb00f2872007838cf47873`.
- Physical lines: 159; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: [src/geospatial/biomeClassifier.ts](../../../../../src/geospatial/biomeClassifier.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/planet/biomeFoliageLayer.ts](../../../../../src/planet/biomeFoliageLayer.ts); [src/planet/biomeGeometryFactory.ts](../../../../../src/planet/biomeGeometryFactory.ts); [src/planet/chunkBuildingBuilder.ts](../../../../../src/planet/chunkBuildingBuilder.ts); [src/planet/chunkUrbanPropsBuilder.ts](../../../../../src/planet/chunkUrbanPropsBuilder.ts); [src/planet/earthTextureBaker.ts](../../../../../src/planet/earthTextureBaker.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `function noise3D`; `function fbm3D`; `function ridged3D`; `function hash2D`; `function smoothstep`.

## src/geospatial/worldVectorData.ts

- Source: [src/geospatial/worldVectorData.ts](../../../../../src/geospatial/worldVectorData.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/geospatial/worldVectorData.ts); blob SHA `fcd47e5f1815b81e7a0f1bd2c0228da9f39553fe`.
- Physical lines: 1299; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: [src/geospatial/americasAtlas.ts](../../../../../src/geospatial/americasAtlas.ts); [src/ui/mapVectorOverlay.ts](../../../../../src/ui/mapVectorOverlay.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `type HighwayTier`; `interface HighwayCorridor`; `interface WaterwayFeature`; `interface BorderPolyline`; `interface InfrastructurePoi`; `interface NearestHighwayMatch`; `const WORLD_HIGHWAYS`; `const WORLD_RIVERS`; `const WORLD_BORDERS`; `const INFRASTRUCTURE_POIS`; `function findNearestHighway`.

