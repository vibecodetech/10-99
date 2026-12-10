# src/planet — source inventory and bidirectional static relationship candidates

[Master hub](../../README.md) · [Inventory index](../source-inventory.md) · [Governance](../governance.md)

Snapshot: [14d2871](https://github.com/vibecodetech/10-99/commit/14d287150e1a1f831e7986be0b46c70c928c9fed). Source read via GitHub and blob SHA matched against tracked tree. Lexical TS/JS candidates, not compiler-resolved edges; comments/strings may cause false positives and alias/dynamic imports may be missed. Python/CSS inventoried only. Physical lines include comments/blanks. Exports are detected named declaration candidates, not complete member or re-export inventory. A blank cell is not proof of absence.

## src/planet/atmosphereSystem.ts

- Source: [src/planet/atmosphereSystem.ts](../../../../../src/planet/atmosphereSystem.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/atmosphereSystem.ts); blob SHA `4089423e7ac05f025ab7d9e4f94e7276050e480a`.
- Physical lines: 853; coverage: lexical TS/JS.
- Direct local import candidates: [src/constants.ts](../../../../../src/constants.ts); [src/geodesy/floatingOrigin.ts](../../../../../src/geodesy/floatingOrigin.ts); [src/types.ts](../../../../../src/types.ts).
- Reverse import candidates: [src/planet/earthSceneScript.ts](../../../../../src/planet/earthSceneScript.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `class AtmosphereSystem`.

## src/planet/biomeFoliageLayer.ts

- Source: [src/planet/biomeFoliageLayer.ts](../../../../../src/planet/biomeFoliageLayer.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/biomeFoliageLayer.ts); blob SHA `93259446a799906637fe51fe181dbdfbecca3359`.
- Physical lines: 287; coverage: lexical TS/JS.
- Direct local import candidates: [src/constants.ts](../../../../../src/constants.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/geospatial/noise.ts](../../../../../src/geospatial/noise.ts); [src/planet/biomeGeometryFactory.ts](../../../../../src/planet/biomeGeometryFactory.ts).
- Reverse import candidates: [src/planet/localEnvironment.ts](../../../../../src/planet/localEnvironment.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `class BiomeFoliageLayer`.

## src/planet/biomeGeometryFactory.ts

- Source: [src/planet/biomeGeometryFactory.ts](../../../../../src/planet/biomeGeometryFactory.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/biomeGeometryFactory.ts); blob SHA `e26bb99b18667d6fcc0cbcf117c12af6a7738795`.
- Physical lines: 234; coverage: lexical TS/JS.
- Direct local import candidates: [src/geospatial/noise.ts](../../../../../src/geospatial/noise.ts).
- Reverse import candidates: [src/planet/biomeFoliageLayer.ts](../../../../../src/planet/biomeFoliageLayer.ts); [src/planet/chunkUrbanPropsBuilder.ts](../../../../../src/planet/chunkUrbanPropsBuilder.ts); [src/planet/localEnvironment.ts](../../../../../src/planet/localEnvironment.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `function mergeBufferGeometries`; `function createPalmTrunkGeometry`; `function createPalmCrownGeometry`; `function createBroadleafCrownGeometry`; `function createConiferCrownGeometry`; `function createMangrovePropRootsGeometry`; `function createGroundDetailTexture`.

## src/planet/buildingEnvelope.ts

- Source: [src/planet/buildingEnvelope.ts](../../../../../src/planet/buildingEnvelope.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/buildingEnvelope.ts); blob SHA `489750adf39d602fb062df7f8f20ecc14c1d878e`.
- Physical lines: 13; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: [src/planet/chunkBuildingBuilder.ts](../../../../../src/planet/chunkBuildingBuilder.ts); [tests/building-envelope.ts](../../../../../tests/building-envelope.ts); [tests/corridor-reconstruction.ts](../../../../../tests/corridor-reconstruction.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `function fitBuildingEnvelope`.

## src/planet/channelCorridorConflicts.ts

- Source: [src/planet/channelCorridorConflicts.ts](../../../../../src/planet/channelCorridorConflicts.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/channelCorridorConflicts.ts); blob SHA `943d840a81e5a9e54f9e2b3a9af95cb4eb94913d`.
- Physical lines: 58; coverage: lexical TS/JS.
- Direct local import candidates: [src/planet/chunkCorridorTypes.ts](../../../../../src/planet/chunkCorridorTypes.ts).
- Reverse import candidates: [src/planet/chunkCorridorTopology.ts](../../../../../src/planet/chunkCorridorTopology.ts); [tests/corridor-reconstruction.ts](../../../../../tests/corridor-reconstruction.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `function resolveChannelConflicts`.

## src/planet/channelCrossingSpan.ts

- Source: [src/planet/channelCrossingSpan.ts](../../../../../src/planet/channelCrossingSpan.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/channelCrossingSpan.ts); blob SHA `d98f3d03e95c2473ad3362f918920d7599af2c9c`.
- Physical lines: 20; coverage: lexical TS/JS.
- Direct local import candidates: [src/planet/chunkCorridorTypes.ts](../../../../../src/planet/chunkCorridorTypes.ts).
- Reverse import candidates: [src/planet/chunkCorridorTopology.ts](../../../../../src/planet/chunkCorridorTopology.ts); [tests/physical-corridor-surfaces.ts](../../../../../tests/physical-corridor-surfaces.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `function clipRoadToChannel`.

## src/planet/chunkBridgeBuilder.ts

- Source: [src/planet/chunkBridgeBuilder.ts](../../../../../src/planet/chunkBridgeBuilder.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/chunkBridgeBuilder.ts); blob SHA `6962c2bc35db840670edd2f2b42667274ac1cddd`.
- Physical lines: 303; coverage: lexical TS/JS.
- Direct local import candidates: [src/planet/chunkPedestrianBridge.ts](../../../../../src/planet/chunkPedestrianBridge.ts); [src/planet/chunkBridgeProfile.ts](../../../../../src/planet/chunkBridgeProfile.ts); [src/types.ts](../../../../../src/types.ts); [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts); [src/planet/chunkGeometryUtils.ts](../../../../../src/planet/chunkGeometryUtils.ts); [src/planet/chunkCorridorTypes.ts](../../../../../src/planet/chunkCorridorTypes.ts); [src/planet/worldCollisionSystem.ts](../../../../../src/planet/worldCollisionSystem.ts).
- Reverse import candidates: [src/planet/chunkBridgeProfile.ts](../../../../../src/planet/chunkBridgeProfile.ts); [src/planet/chunkPedestrianBridge.ts](../../../../../src/planet/chunkPedestrianBridge.ts); [src/planet/chunkRoadBuilder.ts](../../../../../src/planet/chunkRoadBuilder.ts); [tests/corridor-reconstruction.ts](../../../../../tests/corridor-reconstruction.ts); [tests/physical-corridor-surfaces.ts](../../../../../tests/physical-corridor-surfaces.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `interface BridgeBuildContext`; `function isPedestrianOverpass`; `function buildContinuousBridge`.

## src/planet/chunkBridgeProfile.ts

- Source: [src/planet/chunkBridgeProfile.ts](../../../../../src/planet/chunkBridgeProfile.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/chunkBridgeProfile.ts); blob SHA `45895898f9a3111e845d574fc3e21530af086cf8`.
- Physical lines: 136; coverage: lexical TS/JS.
- Direct local import candidates: [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts); [src/planet/chunkBridgeBuilder.ts](../../../../../src/planet/chunkBridgeBuilder.ts).
- Reverse import candidates: [src/planet/chunkBridgeBuilder.ts](../../../../../src/planet/chunkBridgeBuilder.ts); [src/planet/chunkPedestrianBridge.ts](../../../../../src/planet/chunkPedestrianBridge.ts); [src/planet/pallottiBridgeProfile.ts](../../../../../src/planet/pallottiBridgeProfile.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `interface SpanPoint`; `function buildPolylinePoints`; `function computeBridgeEdges`; `function sampleSpanPoint`; `function sampleSpanTangent`.

## src/planet/chunkBuildingBuilder.ts

- Source: [src/planet/chunkBuildingBuilder.ts](../../../../../src/planet/chunkBuildingBuilder.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/chunkBuildingBuilder.ts); blob SHA `ea3873b1170cb7e8a9591344bb27a25e224eb717`.
- Physical lines: 524; coverage: lexical TS/JS.
- Direct local import candidates: [src/planet/buildingEnvelope.ts](../../../../../src/planet/buildingEnvelope.ts); [src/constants.ts](../../../../../src/constants.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/geospatial/noise.ts](../../../../../src/geospatial/noise.ts); [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts); [src/planet/chunkBuildingDetails.ts](../../../../../src/planet/chunkBuildingDetails.ts); [src/planet/chunkGeometryUtils.ts](../../../../../src/planet/chunkGeometryUtils.ts); [src/planet/worldCollisionSystem.ts](../../../../../src/planet/worldCollisionSystem.ts).
- Reverse import candidates: [src/planet/narcoChunk3dManager.ts](../../../../../src/planet/narcoChunk3dManager.ts); [tests/bridge-parity.ts](../../../../../tests/bridge-parity.ts); [tests/north-front-traversal.ts](../../../../../tests/north-front-traversal.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `interface ChunkBuildingGeometries`; `function buildChunkBuildingsGeometry`.

## src/planet/chunkBuildingDetails.ts

- Source: [src/planet/chunkBuildingDetails.ts](../../../../../src/planet/chunkBuildingDetails.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/chunkBuildingDetails.ts); blob SHA `e382a29fa449473b332c139ceaec398438ad5fb4`.
- Physical lines: 427; coverage: lexical TS/JS.
- Direct local import candidates: [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts); [src/planet/chunkGeometryUtils.ts](../../../../../src/planet/chunkGeometryUtils.ts).
- Reverse import candidates: [src/planet/chunkBuildingBuilder.ts](../../../../../src/planet/chunkBuildingBuilder.ts); [src/ui/devDiagnosticsTab.ts](../../../../../src/ui/devDiagnosticsTab.ts); [src/ui/devDrawerView.ts](../../../../../src/ui/devDrawerView.ts); [src/ui/hudController.ts](../../../../../src/ui/hudController.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `type SemanticBuildingClass`; `interface BuildingInspectRecord`; `interface ArchitecturalSpec`; `function classifySemanticBuilding`; `function getArchitecturalSpec`; `function emitPrimaryEntrance`; `function emitWindowShuttersAndAc`; `function emitChurchSteeple`.

## src/planet/chunkChannelGeometry.ts

- Source: [src/planet/chunkChannelGeometry.ts](../../../../../src/planet/chunkChannelGeometry.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/chunkChannelGeometry.ts); blob SHA `e4193b95bd24190e54eaf9d83cc0b6fbe1522b60`.
- Physical lines: 173; coverage: lexical TS/JS.
- Direct local import candidates: [src/world/reconstructionCorrections.ts](../../../../../src/world/reconstructionCorrections.ts); [src/planet/chunkCorridorTypes.ts](../../../../../src/planet/chunkCorridorTypes.ts); [src/planet/chunkGeometryUtils.ts](../../../../../src/planet/chunkGeometryUtils.ts); [src/planet/worldCollisionSystem.ts](../../../../../src/planet/worldCollisionSystem.ts).
- Reverse import candidates: [src/planet/chunkUrbanPropsBuilder.ts](../../../../../src/planet/chunkUrbanPropsBuilder.ts); [tests/physical-corridor-surfaces.ts](../../../../../tests/physical-corridor-surfaces.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `function emitChannelGeometry`.

## src/planet/chunkCorridorTopology.ts

- Source: [src/planet/chunkCorridorTopology.ts](../../../../../src/planet/chunkCorridorTopology.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/chunkCorridorTopology.ts); blob SHA `8964f5974f741f518597629ffba08fb7a3e7a93f`.
- Physical lines: 790; coverage: lexical TS/JS.
- Direct local import candidates: [src/planet/channelCrossingSpan.ts](../../../../../src/planet/channelCrossingSpan.ts); [src/world/reconstructionCorrections.ts](../../../../../src/world/reconstructionCorrections.ts); [src/planet/channelCorridorConflicts.ts](../../../../../src/planet/channelCorridorConflicts.ts); [src/constants.ts](../../../../../src/constants.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts); [src/planet/chunkRoundaboutBuilder.ts](../../../../../src/planet/chunkRoundaboutBuilder.ts); [src/planet/chunkCorridorTypes.ts](../../../../../src/planet/chunkCorridorTypes.ts).
- Reverse import candidates: [src/planet/chunkDebugOverlayBuilder.ts](../../../../../src/planet/chunkDebugOverlayBuilder.ts); [src/planet/chunkRoadBuilder.ts](../../../../../src/planet/chunkRoadBuilder.ts); [src/planet/chunkUrbanPropsBuilder.ts](../../../../../src/planet/chunkUrbanPropsBuilder.ts); [src/planet/narcoChunk3dManager.ts](../../../../../src/planet/narcoChunk3dManager.ts); [tests/road-geometry-ownership.ts](../../../../../tests/road-geometry-ownership.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `function resolveChunkCorridorTopology`.

## src/planet/chunkCorridorTypes.ts

- Source: [src/planet/chunkCorridorTypes.ts](../../../../../src/planet/chunkCorridorTypes.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/chunkCorridorTypes.ts); blob SHA `50987801f61a4c3e2448268660e211e990d5bd88`.
- Physical lines: 318; coverage: lexical TS/JS.
- Direct local import candidates: [src/world/reconstructionCorrections.ts](../../../../../src/world/reconstructionCorrections.ts); [src/world/waterwayDimensions.ts](../../../../../src/world/waterwayDimensions.ts); [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts); [src/planet/chunkRoundaboutBuilder.ts](../../../../../src/planet/chunkRoundaboutBuilder.ts).
- Reverse import candidates: [src/planet/channelCorridorConflicts.ts](../../../../../src/planet/channelCorridorConflicts.ts); [src/planet/channelCrossingSpan.ts](../../../../../src/planet/channelCrossingSpan.ts); [src/planet/chunkBridgeBuilder.ts](../../../../../src/planet/chunkBridgeBuilder.ts); [src/planet/chunkChannelGeometry.ts](../../../../../src/planet/chunkChannelGeometry.ts); [src/planet/chunkCorridorTopology.ts](../../../../../src/planet/chunkCorridorTopology.ts); [src/planet/chunkCulvertStructures.ts](../../../../../src/planet/chunkCulvertStructures.ts); [src/planet/chunkResidencyPlan.ts](../../../../../src/planet/chunkResidencyPlan.ts); [src/planet/chunkRoadMarkings.ts](../../../../../src/planet/chunkRoadMarkings.ts); [src/planet/localCanalMask.ts](../../../../../src/planet/localCanalMask.ts); [tests/corridor-reconstruction.ts](../../../../../tests/corridor-reconstruction.ts); [tests/physical-corridor-surfaces.ts](../../../../../tests/physical-corridor-surfaces.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `interface CorridorVertex`; `interface JunctionNodeInfo`; `interface RoundaboutEnvelope`; `interface MedianStripSpec`; `interface CulvertCrossingSpec`; `interface ResolvedWaterwaySegment`; `type LateralEdgeMode`; `interface ResolvedRoadCorridor`; `interface ResolvedChunkCorridor`; `function quantizeCoordKey`; `function getRoadElevationLayerOffset`; `function getEffectiveRoadWidth`; `function classifyWaterway`; `function pointToSegmentDist2D`; `function segmentIntersect2D`; `function resolveDualCarriagewayMedians`.

## src/planet/chunkCulvertStructures.ts

- Source: [src/planet/chunkCulvertStructures.ts](../../../../../src/planet/chunkCulvertStructures.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/chunkCulvertStructures.ts); blob SHA `a952555344cf9b09d541c37c5094d93e12d83e0b`.
- Physical lines: 28; coverage: lexical TS/JS.
- Direct local import candidates: [src/planet/chunkCorridorTypes.ts](../../../../../src/planet/chunkCorridorTypes.ts); [src/planet/chunkGeometryUtils.ts](../../../../../src/planet/chunkGeometryUtils.ts); [src/planet/chunkSlopedBeam.ts](../../../../../src/planet/chunkSlopedBeam.ts); [src/planet/worldCollisionSystem.ts](../../../../../src/planet/worldCollisionSystem.ts).
- Reverse import candidates: [src/planet/chunkRoadBuilder.ts](../../../../../src/planet/chunkRoadBuilder.ts); [tests/physical-corridor-surfaces.ts](../../../../../tests/physical-corridor-surfaces.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `function emitCulvertStructures`.

## src/planet/chunkDebugOverlayBuilder.ts

- Source: [src/planet/chunkDebugOverlayBuilder.ts](../../../../../src/planet/chunkDebugOverlayBuilder.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/chunkDebugOverlayBuilder.ts); blob SHA `7939adfa743348221709903bbd409424043819f1`.
- Physical lines: 229; coverage: lexical TS/JS.
- Direct local import candidates: [src/constants.ts](../../../../../src/constants.ts); [src/planet/chunkCorridorTopology.ts](../../../../../src/planet/chunkCorridorTopology.ts); [src/planet/worldCollisionSystem.ts](../../../../../src/planet/worldCollisionSystem.ts).
- Reverse import candidates: [src/planet/narcoChunk3dManager.ts](../../../../../src/planet/narcoChunk3dManager.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `interface InfraDebugMaterials`; `function createInfraDebugMaterials`; `interface ChunkDebugOverlays`; `function buildChunkDebugOverlays`.

## src/planet/chunkGeometryUtils.ts

- Source: [src/planet/chunkGeometryUtils.ts](../../../../../src/planet/chunkGeometryUtils.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/chunkGeometryUtils.ts); blob SHA `4d7d03ade02aa6a6bfee8139feec94288295b9b6`.
- Physical lines: 338; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: [src/planet/chunkBridgeBuilder.ts](../../../../../src/planet/chunkBridgeBuilder.ts); [src/planet/chunkBuildingBuilder.ts](../../../../../src/planet/chunkBuildingBuilder.ts); [src/planet/chunkBuildingDetails.ts](../../../../../src/planet/chunkBuildingDetails.ts); [src/planet/chunkChannelGeometry.ts](../../../../../src/planet/chunkChannelGeometry.ts); [src/planet/chunkCulvertStructures.ts](../../../../../src/planet/chunkCulvertStructures.ts); [src/planet/chunkLandmarkBuilder.ts](../../../../../src/planet/chunkLandmarkBuilder.ts); [src/planet/chunkPedestrianBridge.ts](../../../../../src/planet/chunkPedestrianBridge.ts); [src/planet/chunkRoadBuilder.ts](../../../../../src/planet/chunkRoadBuilder.ts); [src/planet/chunkRoadMarkings.ts](../../../../../src/planet/chunkRoadMarkings.ts); [src/planet/chunkRoundaboutBuilder.ts](../../../../../src/planet/chunkRoundaboutBuilder.ts); [src/planet/chunkSlopedBeam.ts](../../../../../src/planet/chunkSlopedBeam.ts); [src/planet/chunkUrbanPropsBuilder.ts](../../../../../src/planet/chunkUrbanPropsBuilder.ts); [src/planet/nationalFlagsMonument.ts](../../../../../src/planet/nationalFlagsMonument.ts); [tests/physical-corridor-surfaces.ts](../../../../../tests/physical-corridor-surfaces.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `interface PosNormUvBuf`; `interface PosNormUvColBuf`; `function createPosNormUvBuf`; `function createPosNormUvColBuf`; `function toBufferGeometry`; `function toColoredBufferGeometry`; `function pushQuadUV`; `function pushColoredQuadUV`; `function pushDisk`; `function pushRingBand`; `function pushCylinderPillar`; `function pushTaperedCylinder`; `function pushColoredTaperedCylinder`; `function pushBox`; `function pushColoredBox`.

## src/planet/chunkLandmarkBuilder.ts

- Source: [src/planet/chunkLandmarkBuilder.ts](../../../../../src/planet/chunkLandmarkBuilder.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/chunkLandmarkBuilder.ts); blob SHA `715627a75a5dd00e4b3582c93ead193f025dd142`.
- Physical lines: 367; coverage: lexical TS/JS.
- Direct local import candidates: [src/constants.ts](../../../../../src/constants.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts); [src/planet/chunkGeometryUtils.ts](../../../../../src/planet/chunkGeometryUtils.ts).
- Reverse import candidates: [src/planet/narcoChunk3dManager.ts](../../../../../src/planet/narcoChunk3dManager.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `interface ChunkLandmarkGeometries`; `function buildChunkLandmarks`.

## src/planet/chunkPedestrianBridge.ts

- Source: [src/planet/chunkPedestrianBridge.ts](../../../../../src/planet/chunkPedestrianBridge.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/chunkPedestrianBridge.ts); blob SHA `6b2a67cd7e15604958370afd972471e5d1a883e5`.
- Physical lines: 150; coverage: lexical TS/JS.
- Direct local import candidates: [src/world/reconstructionCorrections.ts](../../../../../src/world/reconstructionCorrections.ts); [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts); [src/planet/chunkBridgeBuilder.ts](../../../../../src/planet/chunkBridgeBuilder.ts); [src/planet/chunkBridgeProfile.ts](../../../../../src/planet/chunkBridgeProfile.ts); [src/planet/chunkGeometryUtils.ts](../../../../../src/planet/chunkGeometryUtils.ts); [src/planet/pallottiBridgeProfile.ts](../../../../../src/planet/pallottiBridgeProfile.ts); [src/planet/pedestrianDeckSupport.ts](../../../../../src/planet/pedestrianDeckSupport.ts); [src/planet/chunkSlopedBeam.ts](../../../../../src/planet/chunkSlopedBeam.ts).
- Reverse import candidates: [src/planet/chunkBridgeBuilder.ts](../../../../../src/planet/chunkBridgeBuilder.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `function buildPedestrianOverpass`.

## src/planet/chunkResidencyPlan.ts

- Source: [src/planet/chunkResidencyPlan.ts](../../../../../src/planet/chunkResidencyPlan.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/chunkResidencyPlan.ts); blob SHA `8d74f474d3f5a4a79e2977b0baed21b066e79b55`.
- Physical lines: 52; coverage: lexical TS/JS.
- Direct local import candidates: [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts); [src/planet/chunkCorridorTypes.ts](../../../../../src/planet/chunkCorridorTypes.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts).
- Reverse import candidates: [src/planet/narcoChunk3dManager.ts](../../../../../src/planet/narcoChunk3dManager.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `function assignWaterwayOwners`; `function chunkAssetSignature`.

## src/planet/chunkRoadBuilder.ts

- Source: [src/planet/chunkRoadBuilder.ts](../../../../../src/planet/chunkRoadBuilder.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/chunkRoadBuilder.ts); blob SHA `5ed384e7b9cce2a776b42043897b1c3780f5e75d`.
- Physical lines: 557; coverage: lexical TS/JS.
- Direct local import candidates: [src/constants.ts](../../../../../src/constants.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/types.ts](../../../../../src/types.ts); [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts); [src/planet/chunkCulvertStructures.ts](../../../../../src/planet/chunkCulvertStructures.ts); [src/planet/chunkBridgeBuilder.ts](../../../../../src/planet/chunkBridgeBuilder.ts); [src/planet/chunkCorridorTopology.ts](../../../../../src/planet/chunkCorridorTopology.ts); [src/planet/chunkGeometryUtils.ts](../../../../../src/planet/chunkGeometryUtils.ts); [src/planet/chunkRoadMarkings.ts](../../../../../src/planet/chunkRoadMarkings.ts); [src/planet/chunkRoundaboutBuilder.ts](../../../../../src/planet/chunkRoundaboutBuilder.ts); [src/planet/worldCollisionSystem.ts](../../../../../src/planet/worldCollisionSystem.ts).
- Reverse import candidates: [src/planet/chunkUrbanPropsBuilder.ts](../../../../../src/planet/chunkUrbanPropsBuilder.ts); [src/planet/narcoChunk3dManager.ts](../../../../../src/planet/narcoChunk3dManager.ts); [tests/bridge-parity.ts](../../../../../tests/bridge-parity.ts); [tests/north-front-traversal.ts](../../../../../tests/north-front-traversal.ts); [tests/road-geometry-ownership.ts](../../../../../tests/road-geometry-ownership.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `interface ChunkRoadGeometries`; `function buildChunkRoadsGeometry`.

## src/planet/chunkRoadMarkings.ts

- Source: [src/planet/chunkRoadMarkings.ts](../../../../../src/planet/chunkRoadMarkings.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/chunkRoadMarkings.ts); blob SHA `7138b8b13a2deb789b351edc35e54577bde1926d`.
- Physical lines: 129; coverage: lexical TS/JS.
- Direct local import candidates: [src/planet/chunkCorridorTypes.ts](../../../../../src/planet/chunkCorridorTypes.ts); [src/planet/chunkGeometryUtils.ts](../../../../../src/planet/chunkGeometryUtils.ts).
- Reverse import candidates: [src/planet/chunkRoadBuilder.ts](../../../../../src/planet/chunkRoadBuilder.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `function lerpPt`; `function emitContinuousSidewalkRibbon`; `function emitCrosswalk`; `function emitDashedLine`; `function emitEdgeLine`.

## src/planet/chunkRoadOwnership.ts

- Source: [src/planet/chunkRoadOwnership.ts](../../../../../src/planet/chunkRoadOwnership.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/chunkRoadOwnership.ts); blob SHA `9137802dd99f96407ccdf13e75a30db6e2fed8bd`.
- Physical lines: 15; coverage: lexical TS/JS.
- Direct local import candidates: [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts).
- Reverse import candidates: [src/planet/narcoChunk3dManager.ts](../../../../../src/planet/narcoChunk3dManager.ts); [tests/road-geometry-ownership.ts](../../../../../tests/road-geometry-ownership.ts); [tests/road-ownership.ts](../../../../../tests/road-ownership.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `function assignRoadOwners`.

## src/planet/chunkRoundaboutBuilder.ts

- Source: [src/planet/chunkRoundaboutBuilder.ts](../../../../../src/planet/chunkRoundaboutBuilder.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/chunkRoundaboutBuilder.ts); blob SHA `2b100a390d7e7acd15efa0f2837b4aff95ea0f60`.
- Physical lines: 246; coverage: lexical TS/JS.
- Direct local import candidates: [src/planet/nationalFlagsMonument.ts](../../../../../src/planet/nationalFlagsMonument.ts); [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts); [src/planet/chunkGeometryUtils.ts](../../../../../src/planet/chunkGeometryUtils.ts).
- Reverse import candidates: [src/planet/chunkCorridorTopology.ts](../../../../../src/planet/chunkCorridorTopology.ts); [src/planet/chunkCorridorTypes.ts](../../../../../src/planet/chunkCorridorTypes.ts); [src/planet/chunkRoadBuilder.ts](../../../../../src/planet/chunkRoadBuilder.ts); [tests/physical-corridor-surfaces.ts](../../../../../tests/physical-corridor-surfaces.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `interface RoundaboutVertex`; `interface DetectedRoundabout`; `interface RoundaboutIslandSpec`; `function detectRoundabout`; `function buildRoundaboutIsland`.

## src/planet/chunkSlopedBeam.ts

- Source: [src/planet/chunkSlopedBeam.ts](../../../../../src/planet/chunkSlopedBeam.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/chunkSlopedBeam.ts); blob SHA `00449c5488b82a9dae2990dd9bf9eb50d30b39e5`.
- Physical lines: 16; coverage: lexical TS/JS.
- Direct local import candidates: [src/planet/chunkGeometryUtils.ts](../../../../../src/planet/chunkGeometryUtils.ts).
- Reverse import candidates: [src/planet/chunkCulvertStructures.ts](../../../../../src/planet/chunkCulvertStructures.ts); [src/planet/chunkPedestrianBridge.ts](../../../../../src/planet/chunkPedestrianBridge.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `function emitSlopedBeam`.

## src/planet/chunkSurfaceProbe.ts

- Source: [src/planet/chunkSurfaceProbe.ts](../../../../../src/planet/chunkSurfaceProbe.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/chunkSurfaceProbe.ts); blob SHA `1880a39a3e31cfa77fc7ea6eb132a1bd01fab222`.
- Physical lines: 36; coverage: lexical TS/JS.
- Direct local import candidates: [src/geodesy/floatingOrigin.ts](../../../../../src/geodesy/floatingOrigin.ts); [src/geodesy/wgs84.ts](../../../../../src/geodesy/wgs84.ts); [src/types.ts](../../../../../src/types.ts).
- Reverse import candidates: [src/planet/narcoChunk3dManager.ts](../../../../../src/planet/narcoChunk3dManager.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `function probeChunkSurface`.

## src/planet/chunkUrbanPropsBuilder.ts

- Source: [src/planet/chunkUrbanPropsBuilder.ts](../../../../../src/planet/chunkUrbanPropsBuilder.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/chunkUrbanPropsBuilder.ts); blob SHA `dc05c840914f0c8866e57043d8e400eb49a60972`.
- Physical lines: 393; coverage: lexical TS/JS.
- Direct local import candidates: [src/constants.ts](../../../../../src/constants.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/geospatial/noise.ts](../../../../../src/geospatial/noise.ts); [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts); [src/planet/biomeGeometryFactory.ts](../../../../../src/planet/biomeGeometryFactory.ts); [src/planet/chunkChannelGeometry.ts](../../../../../src/planet/chunkChannelGeometry.ts); [src/planet/chunkCorridorTopology.ts](../../../../../src/planet/chunkCorridorTopology.ts); [src/planet/chunkGeometryUtils.ts](../../../../../src/planet/chunkGeometryUtils.ts); [src/planet/chunkRoadBuilder.ts](../../../../../src/planet/chunkRoadBuilder.ts); [src/planet/worldCollisionSystem.ts](../../../../../src/planet/worldCollisionSystem.ts).
- Reverse import candidates: [src/planet/narcoChunk3dManager.ts](../../../../../src/planet/narcoChunk3dManager.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `interface ChunkUrbanPropsResult`; `interface SharedUrbanFoliageGeos`; `function createSharedUrbanFoliageGeos`; `function buildChunkUrbanProps`.

## src/planet/earthSceneScript.ts

- Source: [src/planet/earthSceneScript.ts](../../../../../src/planet/earthSceneScript.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/earthSceneScript.ts); blob SHA `fbae3e79757fba93cd7f188c9ea75cba22a69a00`.
- Physical lines: 902; coverage: lexical TS/JS.
- Direct local import candidates: [src/audio/ambientAudio.ts](../../../../../src/audio/ambientAudio.ts); [src/character/characterController.ts](../../../../../src/character/characterController.ts); [src/constants.ts](../../../../../src/constants.ts); [src/dev/freeFlightController.ts](../../../../../src/dev/freeFlightController.ts); [src/dev/geodesicMeasure.ts](../../../../../src/dev/geodesicMeasure.ts); [src/character/fixedStepClock.ts](../../../../../src/character/fixedStepClock.ts); [src/dev/verificationSuite.ts](../../../../../src/dev/verificationSuite.ts); [src/geodesy/floatingOrigin.ts](../../../../../src/geodesy/floatingOrigin.ts); [src/geodesy/wgs84.ts](../../../../../src/geodesy/wgs84.ts); [src/geospatial/americasAtlas.ts](../../../../../src/geospatial/americasAtlas.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/types.ts](../../../../../src/types.ts); [src/ui/hudController.ts](../../../../../src/ui/hudController.ts); [src/world/narcoWorldRepo.ts](../../../../../src/world/narcoWorldRepo.ts); [src/world/runtimeNetworkGuard.ts](../../../../../src/world/runtimeNetworkGuard.ts); [src/planet/atmosphereSystem.ts](../../../../../src/planet/atmosphereSystem.ts); [src/planet/localEnvironment.ts](../../../../../src/planet/localEnvironment.ts); [src/planet/oceanSystem.ts](../../../../../src/planet/oceanSystem.ts); [src/planet/terrainQuadtree.ts](../../../../../src/planet/terrainQuadtree.ts); [src/planet/xrSessionBridge.ts](../../../../../src/planet/xrSessionBridge.ts).
- Reverse import candidates: [src/index.ts](../../../../../src/index.ts).
- External or unresolved specifiers: `three`; `xrblocks`.
- Named exported declaration candidates: `class EarthSceneScript`.

## src/planet/earthTextureBaker.ts

- Source: [src/planet/earthTextureBaker.ts](../../../../../src/planet/earthTextureBaker.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/earthTextureBaker.ts); blob SHA `bcb48dd8ecf0c300536402d2a345e7cd08c24803`.
- Physical lines: 337; coverage: lexical TS/JS.
- Direct local import candidates: [src/geospatial/americasAtlas.ts](../../../../../src/geospatial/americasAtlas.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/geospatial/noise.ts](../../../../../src/geospatial/noise.ts).
- Reverse import candidates: [src/planet/terrainQuadtree.ts](../../../../../src/planet/terrainQuadtree.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `interface BakedEarthTextures`; `function bakeOfflineEarthTextures`.

## src/planet/localCanalMask.ts

- Source: [src/planet/localCanalMask.ts](../../../../../src/planet/localCanalMask.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/localCanalMask.ts); blob SHA `ce9cae0d80ceb7a1f4d28d2f6c63ca61c8df4b6f`.
- Physical lines: 39; coverage: lexical TS/JS.
- Direct local import candidates: [src/planet/chunkCorridorTypes.ts](../../../../../src/planet/chunkCorridorTypes.ts).
- Reverse import candidates: [src/planet/localEnvironment.ts](../../../../../src/planet/localEnvironment.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `class LocalCanalMask`.

## src/planet/localEnvironment.ts

- Source: [src/planet/localEnvironment.ts](../../../../../src/planet/localEnvironment.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/localEnvironment.ts); blob SHA `5d7035dc89290c38038cb55eee122454678d973c`.
- Physical lines: 381; coverage: lexical TS/JS.
- Direct local import candidates: [src/constants.ts](../../../../../src/constants.ts); [src/geodesy/floatingOrigin.ts](../../../../../src/geodesy/floatingOrigin.ts); [src/geodesy/wgs84.ts](../../../../../src/geodesy/wgs84.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/types.ts](../../../../../src/types.ts); [src/world/narcoWorldRepo.ts](../../../../../src/world/narcoWorldRepo.ts); [src/planet/biomeFoliageLayer.ts](../../../../../src/planet/biomeFoliageLayer.ts); [src/planet/biomeGeometryFactory.ts](../../../../../src/planet/biomeGeometryFactory.ts); [src/planet/narcoChunk3dManager.ts](../../../../../src/planet/narcoChunk3dManager.ts); [src/planet/localCanalMask.ts](../../../../../src/planet/localCanalMask.ts); [src/planet/settlementBuilder.ts](../../../../../src/planet/settlementBuilder.ts).
- Reverse import candidates: [src/planet/earthSceneScript.ts](../../../../../src/planet/earthSceneScript.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `class LocalEnvironment`.

## src/planet/narcoChunk3dManager.ts

- Source: [src/planet/narcoChunk3dManager.ts](../../../../../src/planet/narcoChunk3dManager.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/narcoChunk3dManager.ts); blob SHA `883fa854fd895a8a587c535bab20c4c54bb32a37`.
- Physical lines: 524; coverage: lexical TS/JS.
- Direct local import candidates: [src/geodesy/floatingOrigin.ts](../../../../../src/geodesy/floatingOrigin.ts); [src/geodesy/wgs84.ts](../../../../../src/geodesy/wgs84.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/types.ts](../../../../../src/types.ts); [src/world/narcoWorldRepo.ts](../../../../../src/world/narcoWorldRepo.ts); [src/world/worldRegistryTypes.ts](../../../../../src/world/worldRegistryTypes.ts); [src/planet/chunkBuildingBuilder.ts](../../../../../src/planet/chunkBuildingBuilder.ts); [src/planet/chunkCorridorTopology.ts](../../../../../src/planet/chunkCorridorTopology.ts); [src/planet/chunkDebugOverlayBuilder.ts](../../../../../src/planet/chunkDebugOverlayBuilder.ts); [src/planet/chunkLandmarkBuilder.ts](../../../../../src/planet/chunkLandmarkBuilder.ts); [src/planet/chunkRoadBuilder.ts](../../../../../src/planet/chunkRoadBuilder.ts); [src/planet/chunkSurfaceProbe.ts](../../../../../src/planet/chunkSurfaceProbe.ts); [src/planet/chunkResidencyPlan.ts](../../../../../src/planet/chunkResidencyPlan.ts); [src/planet/chunkRoadOwnership.ts](../../../../../src/planet/chunkRoadOwnership.ts); [src/planet/chunkUrbanPropsBuilder.ts](../../../../../src/planet/chunkUrbanPropsBuilder.ts); [src/planet/worldCollisionSystem.ts](../../../../../src/planet/worldCollisionSystem.ts); [src/planet/worldMaterialLibrary.ts](../../../../../src/planet/worldMaterialLibrary.ts).
- Reverse import candidates: [src/planet/localEnvironment.ts](../../../../../src/planet/localEnvironment.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `class NarcoChunk3dManager`.

## src/planet/nationalFlagsMonument.ts

- Source: [src/planet/nationalFlagsMonument.ts](../../../../../src/planet/nationalFlagsMonument.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/nationalFlagsMonument.ts); blob SHA `3985055d4782f6d71b8e93b78b4761b68b36c38b`.
- Physical lines: 95; coverage: lexical TS/JS.
- Direct local import candidates: [src/planet/chunkGeometryUtils.ts](../../../../../src/planet/chunkGeometryUtils.ts).
- Reverse import candidates: [src/planet/chunkRoundaboutBuilder.ts](../../../../../src/planet/chunkRoundaboutBuilder.ts); [tests/physical-corridor-surfaces.ts](../../../../../tests/physical-corridor-surfaces.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `interface MonumentSolid`; `const NATIONAL_FLAGS_POI`; `const NATIONAL_FLAGS_ROAD`; `function emitNationalFlagsMonument`.

## src/planet/oceanSystem.ts

- Source: [src/planet/oceanSystem.ts](../../../../../src/planet/oceanSystem.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/oceanSystem.ts); blob SHA `1b4a9ad4c0f78a91e9a2d18a649b1f0846ea8678`.
- Physical lines: 333; coverage: lexical TS/JS.
- Direct local import candidates: [src/constants.ts](../../../../../src/constants.ts); [src/geodesy/floatingOrigin.ts](../../../../../src/geodesy/floatingOrigin.ts); [src/geodesy/wgs84.ts](../../../../../src/geodesy/wgs84.ts); [src/types.ts](../../../../../src/types.ts).
- Reverse import candidates: [src/planet/earthSceneScript.ts](../../../../../src/planet/earthSceneScript.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `class OceanSystem`.

## src/planet/pallottiBridgeProfile.ts

- Source: [src/planet/pallottiBridgeProfile.ts](../../../../../src/planet/pallottiBridgeProfile.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/pallottiBridgeProfile.ts); blob SHA `9639237d4b93d53235ad3c7c149f752dd009e4d4`.
- Physical lines: 32; coverage: lexical TS/JS.
- Direct local import candidates: [src/planet/chunkBridgeProfile.ts](../../../../../src/planet/chunkBridgeProfile.ts).
- Reverse import candidates: [src/planet/chunkPedestrianBridge.ts](../../../../../src/planet/chunkPedestrianBridge.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `function pallottiProfile`.

## src/planet/pedestrianDeckSupport.ts

- Source: [src/planet/pedestrianDeckSupport.ts](../../../../../src/planet/pedestrianDeckSupport.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/pedestrianDeckSupport.ts); blob SHA `f267b1a5fbc0939758dfd956e7beb043e3d6c5df`.
- Physical lines: 24; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: [src/planet/chunkPedestrianBridge.ts](../../../../../src/planet/chunkPedestrianBridge.ts); [src/planet/worldCollisionSystem.ts](../../../../../src/planet/worldCollisionSystem.ts); [tests/physical-corridor-surfaces.ts](../../../../../tests/physical-corridor-surfaces.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `type DeckVertex`; `type DeckTriangle`; `function deckTriangleElevation`.

## src/planet/settlementBuilder.ts

- Source: [src/planet/settlementBuilder.ts](../../../../../src/planet/settlementBuilder.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/settlementBuilder.ts); blob SHA `614f71eab081515e0189d38e453a12676f288603`.
- Physical lines: 1458; coverage: lexical TS/JS.
- Direct local import candidates: [src/constants.ts](../../../../../src/constants.ts); [src/geodesy/floatingOrigin.ts](../../../../../src/geodesy/floatingOrigin.ts); [src/geodesy/wgs84.ts](../../../../../src/geodesy/wgs84.ts); [src/geospatial/americasAtlas.ts](../../../../../src/geospatial/americasAtlas.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/types.ts](../../../../../src/types.ts); [src/planet/signageFactory.ts](../../../../../src/planet/signageFactory.ts).
- Reverse import candidates: [src/planet/localEnvironment.ts](../../../../../src/planet/localEnvironment.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `class SettlementBuilder`.

## src/planet/signageFactory.ts

- Source: [src/planet/signageFactory.ts](../../../../../src/planet/signageFactory.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/signageFactory.ts); blob SHA `33bb42e4b295b4cbf5fb2b369808d8056cecc6ae`.
- Physical lines: 366; coverage: lexical TS/JS.
- Direct local import candidates: [src/types.ts](../../../../../src/types.ts).
- Reverse import candidates: [src/planet/settlementBuilder.ts](../../../../../src/planet/settlementBuilder.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `interface SignageResourceBag`; `function createCornerStreetSign`; `function createLandmarkPlaque`; `function createAerialLandmarkSprite`.

## src/planet/terrainQuadtree.ts

- Source: [src/planet/terrainQuadtree.ts](../../../../../src/planet/terrainQuadtree.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/terrainQuadtree.ts); blob SHA `92efca7f2f86353919b27aac103c0b82581e3658`.
- Physical lines: 678; coverage: lexical TS/JS.
- Direct local import candidates: [src/constants.ts](../../../../../src/constants.ts); [src/geodesy/floatingOrigin.ts](../../../../../src/geodesy/floatingOrigin.ts); [src/geodesy/wgs84.ts](../../../../../src/geodesy/wgs84.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/types.ts](../../../../../src/types.ts); [src/planet/earthTextureBaker.ts](../../../../../src/planet/earthTextureBaker.ts); [src/planet/terrainTile.ts](../../../../../src/planet/terrainTile.ts).
- Reverse import candidates: [src/planet/earthSceneScript.ts](../../../../../src/planet/earthSceneScript.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `class TerrainQuadtree`.

## src/planet/terrainTile.ts

- Source: [src/planet/terrainTile.ts](../../../../../src/planet/terrainTile.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/terrainTile.ts); blob SHA `7c48efaf1a5c72c960a7cceb291995063628e177`.
- Physical lines: 310; coverage: lexical TS/JS.
- Direct local import candidates: [src/geodesy/wgs84.ts](../../../../../src/geodesy/wgs84.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/types.ts](../../../../../src/types.ts).
- Reverse import candidates: [src/planet/terrainQuadtree.ts](../../../../../src/planet/terrainQuadtree.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `const TILE_GRID_SEGMENTS`; `interface TerrainTileKey`; `interface BuiltTerrainTile`; `function makeTileId`; `function buildTerrainTile`.

## src/planet/worldCollisionSystem.ts

- Source: [src/planet/worldCollisionSystem.ts](../../../../../src/planet/worldCollisionSystem.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/worldCollisionSystem.ts); blob SHA `d4f637113116d2716f57222a73e5f12696c34bb0`.
- Physical lines: 702; coverage: lexical TS/JS.
- Direct local import candidates: [src/world/narcoHydrology.ts](../../../../../src/world/narcoHydrology.ts); [src/types.ts](../../../../../src/types.ts); [src/planet/pedestrianDeckSupport.ts](../../../../../src/planet/pedestrianDeckSupport.ts).
- Reverse import candidates: [src/character/characterController.ts](../../../../../src/character/characterController.ts); [src/dev/verificationSuite.ts](../../../../../src/dev/verificationSuite.ts); [src/planet/chunkBridgeBuilder.ts](../../../../../src/planet/chunkBridgeBuilder.ts); [src/planet/chunkBuildingBuilder.ts](../../../../../src/planet/chunkBuildingBuilder.ts); [src/planet/chunkChannelGeometry.ts](../../../../../src/planet/chunkChannelGeometry.ts); [src/planet/chunkCulvertStructures.ts](../../../../../src/planet/chunkCulvertStructures.ts); [src/planet/chunkDebugOverlayBuilder.ts](../../../../../src/planet/chunkDebugOverlayBuilder.ts); [src/planet/chunkRoadBuilder.ts](../../../../../src/planet/chunkRoadBuilder.ts); [src/planet/chunkUrbanPropsBuilder.ts](../../../../../src/planet/chunkUrbanPropsBuilder.ts); [src/planet/narcoChunk3dManager.ts](../../../../../src/planet/narcoChunk3dManager.ts); [src/ui/devDiagnosticsTab.ts](../../../../../src/ui/devDiagnosticsTab.ts); [src/ui/devDrawerView.ts](../../../../../src/ui/devDrawerView.ts); [src/ui/hudController.ts](../../../../../src/ui/hudController.ts); [tests/bridge-parity.ts](../../../../../tests/bridge-parity.ts); [tests/chunk-traversal.ts](../../../../../tests/chunk-traversal.ts); [tests/north-front-traversal.ts](../../../../../tests/north-front-traversal.ts); [tests/physical-corridor-surfaces.ts](../../../../../tests/physical-corridor-surfaces.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `interface SurfaceStripCollider`; `interface SurfaceDiskCollider`; `interface BarrierSegmentCollider`; `interface BuildingCollider`; `interface ChunkCollisionBundle`; `interface CollisionStats`; `interface HorizontalResolveResult`; `class WorldCollisionSystem`.

## src/planet/worldMaterialLibrary.ts

- Source: [src/planet/worldMaterialLibrary.ts](../../../../../src/planet/worldMaterialLibrary.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/worldMaterialLibrary.ts); blob SHA `fc1bb0230803566b0d400f4f2c12b451ba5773aa`.
- Physical lines: 437; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: [src/planet/narcoChunk3dManager.ts](../../../../../src/planet/narcoChunk3dManager.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `interface WorldMaterialSet`; `function createWorldMaterialSet`.

## src/planet/xrSessionBridge.ts

- Source: [src/planet/xrSessionBridge.ts](../../../../../src/planet/xrSessionBridge.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/planet/xrSessionBridge.ts); blob SHA `43e6e6ad97579a489b8dadecf30927fad550d0f0`.
- Physical lines: 151; coverage: lexical TS/JS.
- Direct local import candidates: [src/types.ts](../../../../../src/types.ts).
- Reverse import candidates: [src/planet/earthSceneScript.ts](../../../../../src/planet/earthSceneScript.ts).
- External or unresolved specifiers: `three`; `three/addons/environments/RoomEnvironment.js`; `xrblocks`.
- Named exported declaration candidates: `interface XrSpatialCallbacks`; `class XrSessionBridge`.

