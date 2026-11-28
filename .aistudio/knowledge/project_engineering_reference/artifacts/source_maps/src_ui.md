# src/ui — source inventory and bidirectional static relationship candidates

[Master hub](../../README.md) · [Inventory index](../source-inventory.md) · [Governance](../governance.md)

Snapshot: [14d2871](https://github.com/vibecodetech/10-99/commit/14d287150e1a1f831e7986be0b46c70c928c9fed). Source read via GitHub and blob SHA matched against tracked tree. Lexical TS/JS candidates, not compiler-resolved edges; comments/strings may cause false positives and alias/dynamic imports may be missed. Python/CSS inventoried only. Physical lines include comments/blanks. Exports are detected named declaration candidates, not complete member or re-export inventory. A blank cell is not proof of absence.

## src/ui/devDiagnosticsTab.ts

- Source: [src/ui/devDiagnosticsTab.ts](../../../../../src/ui/devDiagnosticsTab.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/ui/devDiagnosticsTab.ts); blob SHA `d640537e2163c806843048c7a2e15e7e9a03f691`.
- Physical lines: 345; coverage: lexical TS/JS.
- Direct local import candidates: [src/constants.ts](../../../../../src/constants.ts); [src/planet/chunkBuildingDetails.ts](../../../../../src/planet/chunkBuildingDetails.ts); [src/planet/worldCollisionSystem.ts](../../../../../src/planet/worldCollisionSystem.ts); [src/types.ts](../../../../../src/types.ts).
- Reverse import candidates: [src/ui/devDrawerView.ts](../../../../../src/ui/devDrawerView.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `interface DevDiagnosticsCallbacks`; `class DevDiagnosticsPanel`.

## src/ui/devDrawerView.ts

- Source: [src/ui/devDrawerView.ts](../../../../../src/ui/devDrawerView.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/ui/devDrawerView.ts); blob SHA `b43e88b9d0a138fbdbdf8b24eb0c1b97c2f9f90c`.
- Physical lines: 475; coverage: lexical TS/JS.
- Direct local import candidates: [src/constants.ts](../../../../../src/constants.ts); [src/dev/geodesicMeasure.ts](../../../../../src/dev/geodesicMeasure.ts); [src/types.ts](../../../../../src/types.ts); [src/planet/chunkBuildingDetails.ts](../../../../../src/planet/chunkBuildingDetails.ts); [src/planet/worldCollisionSystem.ts](../../../../../src/planet/worldCollisionSystem.ts); [src/ui/devDiagnosticsTab.ts](../../../../../src/ui/devDiagnosticsTab.ts); [src/ui/worldBuildTab.ts](../../../../../src/ui/worldBuildTab.ts).
- Reverse import candidates: [src/ui/hudController.ts](../../../../../src/ui/hudController.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `interface DevDrawerActions`; `class DevDrawerView`.

## src/ui/fullMapInspector.ts

- Source: [src/ui/fullMapInspector.ts](../../../../../src/ui/fullMapInspector.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/ui/fullMapInspector.ts); blob SHA `d2682a5301c89b5c6960b40d4e3411fd50600029`.
- Physical lines: 232; coverage: lexical TS/JS.
- Direct local import candidates: [src/geodesy/wgs84.ts](../../../../../src/geodesy/wgs84.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/types.ts](../../../../../src/types.ts); [src/world/narcoWorldRepo.ts](../../../../../src/world/narcoWorldRepo.ts); [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts); [src/ui/internalMapRenderer.ts](../../../../../src/ui/internalMapRenderer.ts).
- Reverse import candidates: [src/ui/fullMapView.ts](../../../../../src/ui/fullMapView.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `interface InspectedSpot`; `function buildAtlasLayerPanel`; `function drawAtlasPlayerMarker`; `function drawAtlasInspectedPin`; `function renderAtlasSearchDropdown`; `function inspectAtlasCoordinate`.

## src/ui/fullMapView.ts

- Source: [src/ui/fullMapView.ts](../../../../../src/ui/fullMapView.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/ui/fullMapView.ts); blob SHA `c99ecbc12b8d65c6c242cdefd5f832e8497d11c2`.
- Physical lines: 474; coverage: lexical TS/JS.
- Direct local import candidates: [src/constants.ts](../../../../../src/constants.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/geospatial/mercatorMath.ts](../../../../../src/geospatial/mercatorMath.ts); [src/types.ts](../../../../../src/types.ts); [src/world/narcoWorldRepo.ts](../../../../../src/world/narcoWorldRepo.ts); [src/ui/fullMapInspector.ts](../../../../../src/ui/fullMapInspector.ts); [src/ui/internalMapRenderer.ts](../../../../../src/ui/internalMapRenderer.ts).
- Reverse import candidates: [src/ui/hudController.ts](../../../../../src/ui/hudController.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `interface FullMapCallbacks`; `class FullMapView`.

## src/ui/hudController.ts

- Source: [src/ui/hudController.ts](../../../../../src/ui/hudController.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/ui/hudController.ts); blob SHA `e9d0fc35810a5bcd278ac21b42c8163d238cb7c7`.
- Physical lines: 505; coverage: lexical TS/JS.
- Direct local import candidates: [src/constants.ts](../../../../../src/constants.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/types.ts](../../../../../src/types.ts); [src/planet/chunkBuildingDetails.ts](../../../../../src/planet/chunkBuildingDetails.ts); [src/planet/worldCollisionSystem.ts](../../../../../src/planet/worldCollisionSystem.ts); [src/ui/devDrawerView.ts](../../../../../src/ui/devDrawerView.ts); [src/ui/fullMapView.ts](../../../../../src/ui/fullMapView.ts); [src/ui/minimapView.ts](../../../../../src/ui/minimapView.ts).
- Reverse import candidates: [src/planet/earthSceneScript.ts](../../../../../src/planet/earthSceneScript.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `interface HudCallbacks`; `class HudController`.

## src/ui/internalMapRenderer.ts

- Source: [src/ui/internalMapRenderer.ts](../../../../../src/ui/internalMapRenderer.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/ui/internalMapRenderer.ts); blob SHA `1f67ae84f94577c11e54e02222ba0f74d6756e75`.
- Physical lines: 263; coverage: lexical TS/JS.
- Direct local import candidates: [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/geospatial/mercatorMath.ts](../../../../../src/geospatial/mercatorMath.ts); [src/types.ts](../../../../../src/types.ts); [src/world/narcoWorldRepo.ts](../../../../../src/world/narcoWorldRepo.ts); [src/ui/mapVectorOverlay.ts](../../../../../src/ui/mapVectorOverlay.ts).
- Reverse import candidates: [src/ui/fullMapInspector.ts](../../../../../src/ui/fullMapInspector.ts); [src/ui/fullMapView.ts](../../../../../src/ui/fullMapView.ts); [src/ui/minimapView.ts](../../../../../src/ui/minimapView.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `interface InternalMapRenderParams`; `class InternalMapRenderer`.

## src/ui/mapVectorOverlay.ts

- Source: [src/ui/mapVectorOverlay.ts](../../../../../src/ui/mapVectorOverlay.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/ui/mapVectorOverlay.ts); blob SHA `28e7d98ddcb9c60b02b6724397e700ac1d9170c1`.
- Physical lines: 469; coverage: lexical TS/JS.
- Direct local import candidates: [src/geospatial/americasAtlas.ts](../../../../../src/geospatial/americasAtlas.ts); [src/geospatial/worldVectorData.ts](../../../../../src/geospatial/worldVectorData.ts); [src/types.ts](../../../../../src/types.ts); [src/world/narcoWorldRepo.ts](../../../../../src/world/narcoWorldRepo.ts); [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts).
- Reverse import candidates: [src/ui/internalMapRenderer.ts](../../../../../src/ui/internalMapRenderer.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `interface InternalMapLayerFlags`; `interface LabelBox`; `type ProjectFn`; `function strokeLatLonPath`; `function drawBelizeOverviewLayer`; `function drawBelizeChunksLayer`; `function drawGlobalVectorsLayer`; `function drawAtlasLabelsLayer`.

## src/ui/minimapView.ts

- Source: [src/ui/minimapView.ts](../../../../../src/ui/minimapView.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/ui/minimapView.ts); blob SHA `636eeb4632f9eedb84b95a02180007f0ce4ee6a4`.
- Physical lines: 532; coverage: lexical TS/JS.
- Direct local import candidates: [src/constants.ts](../../../../../src/constants.ts); [src/geospatial/continentData.ts](../../../../../src/geospatial/continentData.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/types.ts](../../../../../src/types.ts); [src/world/narcoHydrology.ts](../../../../../src/world/narcoHydrology.ts); [src/world/narcoWorldRepo.ts](../../../../../src/world/narcoWorldRepo.ts); [src/ui/internalMapRenderer.ts](../../../../../src/ui/internalMapRenderer.ts).
- Reverse import candidates: [src/ui/hudController.ts](../../../../../src/ui/hudController.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `class MinimapView`.

## src/ui/worldBuildTab.ts

- Source: [src/ui/worldBuildTab.ts](../../../../../src/ui/worldBuildTab.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/ui/worldBuildTab.ts); blob SHA `9df8fd5bd42e75bb3b0028d0b26887f0cfd0151b`.
- Physical lines: 297; coverage: lexical TS/JS.
- Direct local import candidates: [src/world/narcoWorldRepo.ts](../../../../../src/world/narcoWorldRepo.ts); [src/world/runtimeNetworkGuard.ts](../../../../../src/world/runtimeNetworkGuard.ts); [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts).
- Reverse import candidates: [src/ui/devDrawerView.ts](../../../../../src/ui/devDrawerView.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `interface WorldBuildTabCallbacks`; `class WorldBuildTab`.

