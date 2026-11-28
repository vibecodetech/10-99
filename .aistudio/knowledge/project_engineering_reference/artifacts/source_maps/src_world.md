# src/world — source inventory and bidirectional static relationship candidates

[Master hub](../../README.md) · [Inventory index](../source-inventory.md) · [Governance](../governance.md)

Snapshot: [14d2871](https://github.com/vibecodetech/10-99/commit/14d287150e1a1f831e7986be0b46c70c928c9fed). Source read via GitHub and blob SHA matched against tracked tree. Lexical TS/JS candidates, not compiler-resolved edges; comments/strings may cause false positives and alias/dynamic imports may be missed. Python/CSS inventoried only. Physical lines include comments/blanks. Exports are detected named declaration candidates, not complete member or re-export inventory. A blank cell is not proof of absence.

## src/world/artifactIntegrity.ts

- Source: [src/world/artifactIntegrity.ts](../../../../../src/world/artifactIntegrity.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/world/artifactIntegrity.ts); blob SHA `f02e638c41b4ed28bc3019c99ff17fd881aeed63`.
- Physical lines: 18; coverage: lexical TS/JS.
- Direct local import candidates: [src/world/narcoIndexedDb.ts](../../../../../src/world/narcoIndexedDb.ts).
- Reverse import candidates: [src/world/narcoRepoStorage.ts](../../../../../src/world/narcoRepoStorage.ts); [src/world/narcoWorldRepo.ts](../../../../../src/world/narcoWorldRepo.ts); [tests/artifact-integrity.ts](../../../../../tests/artifact-integrity.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `function verifyBytes`; `function verifyJsonPayload`.

## src/world/narcoElevationGrid.ts

- Source: [src/world/narcoElevationGrid.ts](../../../../../src/world/narcoElevationGrid.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/world/narcoElevationGrid.ts); blob SHA `c52ca1b7869ca1646760407ecba22fe33c41edba`.
- Physical lines: 179; coverage: lexical TS/JS.
- Direct local import candidates: [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts).
- Reverse import candidates: [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/world/narcoWorldRepo.ts](../../../../../src/world/narcoWorldRepo.ts); [tests/bridge-parity.ts](../../../../../tests/bridge-parity.ts); [tests/north-front-traversal.ts](../../../../../tests/north-front-traversal.ts); [tests/road-geometry-ownership.ts](../../../../../tests/road-geometry-ownership.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `interface ParsedElevationGrid`; `function parseNarcoElevationBinary`; `class NarcoElevationGrid`; `const narcoElevationGrid`.

## src/world/narcoHydrology.ts

- Source: [src/world/narcoHydrology.ts](../../../../../src/world/narcoHydrology.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/world/narcoHydrology.ts); blob SHA `9d78c526eefae1a8e17dbfa0056334f79a515f46`.
- Physical lines: 342; coverage: lexical TS/JS.
- Direct local import candidates: [src/world/reconstructionCorrections.ts](../../../../../src/world/reconstructionCorrections.ts); [src/world/waterwayDimensions.ts](../../../../../src/world/waterwayDimensions.ts); [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts).
- Reverse import candidates: [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/planet/worldCollisionSystem.ts](../../../../../src/planet/worldCollisionSystem.ts); [src/ui/minimapView.ts](../../../../../src/ui/minimapView.ts); [src/world/narcoWorldRepo.ts](../../../../../src/world/narcoWorldRepo.ts); [tests/bridge-parity.ts](../../../../../tests/bridge-parity.ts); [tests/north-front-traversal.ts](../../../../../tests/north-front-traversal.ts); [tests/road-geometry-ownership.ts](../../../../../tests/road-geometry-ownership.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `interface CoastlineQuery`; `interface WaterwayQuery`; `const narcoHydrology`.

## src/world/narcoIndexedDb.ts

- Source: [src/world/narcoIndexedDb.ts](../../../../../src/world/narcoIndexedDb.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/world/narcoIndexedDb.ts); blob SHA `efed377927c5fa09ca901560661e94aed6ae6d3f`.
- Physical lines: 228; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: [src/world/artifactIntegrity.ts](../../../../../src/world/artifactIntegrity.ts); [src/world/narcoRepoStorage.ts](../../../../../src/world/narcoRepoStorage.ts); [src/world/narcoWorldRepo.ts](../../../../../src/world/narcoWorldRepo.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `type NarcoStoreName`; `interface PersistedRecord`; `interface IndexedDbStats`; `class NarcoIndexedDb`; `function sha256HexBrowser`.

## src/world/narcoRepoStorage.ts

- Source: [src/world/narcoRepoStorage.ts](../../../../../src/world/narcoRepoStorage.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/world/narcoRepoStorage.ts); blob SHA `39c21c02aa4c5e115f6077c7cd183226494637e3`.
- Physical lines: 221; coverage: lexical TS/JS.
- Direct local import candidates: [src/world/artifactIntegrity.ts](../../../../../src/world/artifactIntegrity.ts); [src/world/narcoIndexedDb.ts](../../../../../src/world/narcoIndexedDb.ts); [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts).
- Reverse import candidates: [src/world/narcoWorldRepo.ts](../../../../../src/world/narcoWorldRepo.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `interface IntegrityReport`; `function loadCachedJson`; `function loadCachedBinary`; `function loadCachedRaster`; `function hydrateRegionChunksToIdb`; `function verifySampledChunksInIdb`.

## src/world/narcoSearchIndex.ts

- Source: [src/world/narcoSearchIndex.ts](../../../../../src/world/narcoSearchIndex.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/world/narcoSearchIndex.ts); blob SHA `e5af5f13c48f4d6900d211de4ef38b6c3771ed21`.
- Physical lines: 212; coverage: lexical TS/JS.
- Direct local import candidates: [src/geodesy/wgs84.ts](../../../../../src/geodesy/wgs84.ts); [src/geospatial/americasAtlas.ts](../../../../../src/geospatial/americasAtlas.ts); [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts).
- Reverse import candidates: [src/world/narcoWorldRepo.ts](../../../../../src/world/narcoWorldRepo.ts); [tests/search-dedup.ts](../../../../../tests/search-dedup.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `interface ActiveStreetMatch`; `interface InternalInspectResult`; `function pointToPolylineMeters`; `function searchInternalIndex`; `function findNearestStreetInChunks`; `function reverseInspectCoordinate`.

## src/world/narcoWorldRepo.ts

- Source: [src/world/narcoWorldRepo.ts](../../../../../src/world/narcoWorldRepo.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/world/narcoWorldRepo.ts); blob SHA `1967c6635b8e49323f2b1ffd797f9936f3ba42bf`.
- Physical lines: 455; coverage: lexical TS/JS.
- Direct local import candidates: [src/world/narcoElevationGrid.ts](../../../../../src/world/narcoElevationGrid.ts); [src/world/narcoHydrology.ts](../../../../../src/world/narcoHydrology.ts); [src/world/artifactIntegrity.ts](../../../../../src/world/artifactIntegrity.ts); [src/world/narcoIndexedDb.ts](../../../../../src/world/narcoIndexedDb.ts); [src/world/narcoRepoStorage.ts](../../../../../src/world/narcoRepoStorage.ts); [src/world/narcoSearchIndex.ts](../../../../../src/world/narcoSearchIndex.ts); [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts).
- Reverse import candidates: [src/dev/verificationSuite.ts](../../../../../src/dev/verificationSuite.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/index.ts](../../../../../src/index.ts); [src/planet/earthSceneScript.ts](../../../../../src/planet/earthSceneScript.ts); [src/planet/localEnvironment.ts](../../../../../src/planet/localEnvironment.ts); [src/planet/narcoChunk3dManager.ts](../../../../../src/planet/narcoChunk3dManager.ts); [src/ui/fullMapInspector.ts](../../../../../src/ui/fullMapInspector.ts); [src/ui/fullMapView.ts](../../../../../src/ui/fullMapView.ts); [src/ui/internalMapRenderer.ts](../../../../../src/ui/internalMapRenderer.ts); [src/ui/mapVectorOverlay.ts](../../../../../src/ui/mapVectorOverlay.ts); [src/ui/minimapView.ts](../../../../../src/ui/minimapView.ts); [src/ui/worldBuildTab.ts](../../../../../src/ui/worldBuildTab.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `const narcoWorldRepo`.

## src/world/reconstructionCorrections.ts

- Source: [src/world/reconstructionCorrections.ts](../../../../../src/world/reconstructionCorrections.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/world/reconstructionCorrections.ts); blob SHA `3f82ca2449725a57877c7b59cfdab739ad379792`.
- Physical lines: 57; coverage: lexical TS/JS.
- Direct local import candidates: [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts).
- Reverse import candidates: [src/planet/chunkChannelGeometry.ts](../../../../../src/planet/chunkChannelGeometry.ts); [src/planet/chunkCorridorTopology.ts](../../../../../src/planet/chunkCorridorTopology.ts); [src/planet/chunkCorridorTypes.ts](../../../../../src/planet/chunkCorridorTypes.ts); [src/planet/chunkPedestrianBridge.ts](../../../../../src/planet/chunkPedestrianBridge.ts); [src/world/narcoHydrology.ts](../../../../../src/world/narcoHydrology.ts); [tests/corridor-reconstruction.ts](../../../../../tests/corridor-reconstruction.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `function reconstructWaterway`; `function reconstructOverviewWaterway`; `function correctedCarriagewayWidth`; `function pedestrianDeckWidth`; `function hasObservedYellowCanalRail`.

## src/world/runtimeNetworkGuard.ts

- Source: [src/world/runtimeNetworkGuard.ts](../../../../../src/world/runtimeNetworkGuard.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/world/runtimeNetworkGuard.ts); blob SHA `79494a9a69b6a0c38379ddf73d63c000775e8bf9`.
- Physical lines: 272; coverage: lexical TS/JS.
- Direct local import candidates: [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts).
- Reverse import candidates: [src/dev/verificationSuite.ts](../../../../../src/dev/verificationSuite.ts); [src/index.ts](../../../../../src/index.ts); [src/planet/earthSceneScript.ts](../../../../../src/planet/earthSceneScript.ts); [src/ui/worldBuildTab.ts](../../../../../src/ui/worldBuildTab.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `const runtimeNetworkGuard`.

## src/world/waterwayDimensions.ts

- Source: [src/world/waterwayDimensions.ts](../../../../../src/world/waterwayDimensions.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/world/waterwayDimensions.ts); blob SHA `18300af86daaba9757368837bbce2acfba92ff75`.
- Physical lines: 13; coverage: lexical TS/JS.
- Direct local import candidates: [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts).
- Reverse import candidates: [src/planet/chunkCorridorTypes.ts](../../../../../src/planet/chunkCorridorTypes.ts); [src/world/narcoHydrology.ts](../../../../../src/world/narcoHydrology.ts); [tests/corridor-reconstruction.ts](../../../../../tests/corridor-reconstruction.ts); [tests/waterway-dimensions.ts](../../../../../tests/waterway-dimensions.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `function resolveWaterwayDimensions`.

## src/world/worldRegistryTypes.ts

- Source: [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/world/worldRegistryTypes.ts); blob SHA `ded56c38142b5bec0229876bb55ca09d145324c7`.
- Physical lines: 259; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: [src/planet/chunkBridgeBuilder.ts](../../../../../src/planet/chunkBridgeBuilder.ts); [src/planet/chunkBridgeProfile.ts](../../../../../src/planet/chunkBridgeProfile.ts); [src/planet/chunkBuildingBuilder.ts](../../../../../src/planet/chunkBuildingBuilder.ts); [src/planet/chunkBuildingDetails.ts](../../../../../src/planet/chunkBuildingDetails.ts); [src/planet/chunkCorridorTopology.ts](../../../../../src/planet/chunkCorridorTopology.ts); [src/planet/chunkCorridorTypes.ts](../../../../../src/planet/chunkCorridorTypes.ts); [src/planet/chunkLandmarkBuilder.ts](../../../../../src/planet/chunkLandmarkBuilder.ts); [src/planet/chunkPedestrianBridge.ts](../../../../../src/planet/chunkPedestrianBridge.ts); [src/planet/chunkResidencyPlan.ts](../../../../../src/planet/chunkResidencyPlan.ts); [src/planet/chunkRoadBuilder.ts](../../../../../src/planet/chunkRoadBuilder.ts); [src/planet/chunkRoadOwnership.ts](../../../../../src/planet/chunkRoadOwnership.ts); [src/planet/chunkRoundaboutBuilder.ts](../../../../../src/planet/chunkRoundaboutBuilder.ts); [src/planet/chunkUrbanPropsBuilder.ts](../../../../../src/planet/chunkUrbanPropsBuilder.ts); [src/planet/narcoChunk3dManager.ts](../../../../../src/planet/narcoChunk3dManager.ts); [src/ui/fullMapInspector.ts](../../../../../src/ui/fullMapInspector.ts); [src/ui/mapVectorOverlay.ts](../../../../../src/ui/mapVectorOverlay.ts); [src/ui/worldBuildTab.ts](../../../../../src/ui/worldBuildTab.ts); [src/world/narcoElevationGrid.ts](../../../../../src/world/narcoElevationGrid.ts); [src/world/narcoHydrology.ts](../../../../../src/world/narcoHydrology.ts); [src/world/narcoRepoStorage.ts](../../../../../src/world/narcoRepoStorage.ts); [src/world/narcoSearchIndex.ts](../../../../../src/world/narcoSearchIndex.ts); [src/world/narcoWorldRepo.ts](../../../../../src/world/narcoWorldRepo.ts); [src/world/reconstructionCorrections.ts](../../../../../src/world/reconstructionCorrections.ts); [src/world/runtimeNetworkGuard.ts](../../../../../src/world/runtimeNetworkGuard.ts); [src/world/waterwayDimensions.ts](../../../../../src/world/waterwayDimensions.ts); [tests/corridor-reconstruction.ts](../../../../../tests/corridor-reconstruction.ts); [tests/physical-corridor-surfaces.ts](../../../../../tests/physical-corridor-surfaces.ts); [tests/road-geometry-ownership.ts](../../../../../tests/road-geometry-ownership.ts); [tests/road-ownership.ts](../../../../../tests/road-ownership.ts); [tests/search-dedup.ts](../../../../../tests/search-dedup.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `type ConstructionLifecycleState`; `type RuntimeMemoryState`; `interface GeoBounds`; `interface RegionMaturityMilestones`; `interface ArtifactMeta`; `interface ChunkDirectoryEntry`; `interface NarcoRegionRegistryEntry`; `interface NarcoWorldManifest`; `interface NarcoRoad`; `interface NarcoBuilding`; `interface NarcoWaterway`; `interface NarcoNaturalArea`; `interface NarcoPoi`; `interface NarcoChunkData`; `interface NarcoSearchEntry`; `interface NarcoOverviewData`; `interface ChunkRuntimeRecord`; `interface ExternalGeoRequestEvent`; `interface RuntimeNetworkGuardStats`.

