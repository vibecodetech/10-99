# Core dependency map

## R150 — v0.1.133-alpha cumulative engineering release candidate

Five staged rounds completed; final release gate now binds specialized ledgers. Fresh full application PASS 211/211 geometry, 5382 world records; title component/HUD fixtures PASS; strict binary64 FAIL; actual hosted/owner acceptance separate. [Audit](r150-release-audit.md) · [Evidence](r150-validation-evidence.txt) · [Raw logs](r150-validation-raw.zip) · [Full register](milestone-1-master-repair-register-r150.txt) · [Dependency delta](r150-dependency-delta.md). No physical geometry changes.


## R149 — staged update

Shared path policy and descriptor-bound hash-only verifier now cover indexed PBF/PNG, winning content object and local pinned OSM preflight. No dependency version change.

[R149 audit](r149-source-archive-audit.md) · [Validation evidence](r149-validation-evidence.txt) · [Raw logs](r149-validation-raw.zip) · [Full register](milestone-1-master-repair-register-r149.txt) · [Affected dependency map](r149-dependency-delta.md) · [Static map](generated-file-map.md).

**Current checkpoint:** R150 cumulative engineering release candidate; publication receipt separate. [Continuation state](continuation-state.md) controls status; prior evidence remains historical.

## R147 — staged update

Shared required pin at construction, optional diagnostic pin, exact-byte bootstrap; parser and adapter edges, importer receipt. See affected map.

[Audit](r147-catalogue-pin-audit.md) · [Evidence](r147-validation-evidence.txt) · [Raw validation archive](r147-validation-raw.zip) · [Raw source-screening archive](r147-source-screening-raw.zip) · [Full register](milestone-1-master-repair-register-r147.txt) · [Dependency delta](r147-dependency-delta.md) · [Static map](generated-file-map.md).

## R146 — staged update

R146 (uncommitted 2/5): exact R142 tree 63c57f620a4fc3d80005c5c4de13f44df3357b15 and exact R145 tree afb22b16c4d12c030949e118a0b09bfe5c639ab4 recovered. Published R144 eb672707cdfa2aefc30fe6224df9a17bf7758a4f v0.1.132-alpha, Cloudflare build 1fbc11e5-dad1-4fcc-b1ff-d081df1c889b SUCCESS 2026-12-08T23:11:44.395Z; served SHA and live browser unverified. R145 source/test closure full npm validate PASS with consistent R142 release metadata; actual R145 PBF mutation fixture PASS. Reproduced manifest FIFO block (2s deadline); shared descriptor-bound bootstrap and matching canonical exclusive writer enforce 1 MiB schema-1 UTF-8 metadata budget. R146 canonical/identity/descriptor/manifest controls and actual PBF integration PASS; release identity, typecheck, unit, 5382 world records, production build, 210/210 geometry PASS, 15 Python tests PASS where stated. 105 locked Linux x64 payloads verified, offline npm ci PASS, Node 22.16.0 vs pinned 22.23.5. Static map 879 files regenerated using available TypeScript 5.8.3 vs prior 5.9.3; semantic/runtime/native linking not proven. Strict precision FAIL/BLOCKED (26 runtime candidates, 262144 legacy samples, 821 saturated); original PBF raw access denied, original catalogue/DEM unresolved. Native matrix historical, not rerun; actual actor/GPU/browser/owner acceptance unverified. No source geography, permanent asset, package or release version changes. Read-only hourly monitor restored, other six paused. No branch write; R147 next 3/5, R150 cumulative commit only after validation. Historical 139 requirements and 118 aliases preserved; 8 partial/139 (5.76%), 0 formally accepted; ETA unavailable.

[Audit](r146-manifest-admission-audit.md) · [Evidence](r146-validation-evidence.txt) · [Full register](milestone-1-master-repair-register-r146.txt) · [Dependency delta](r146-dependency-delta.md) · [Static map](generated-file-map.md).

## R145 — staged update

R145 byte verifier reads a single regular-file descriptor with exact extent/EOF/SHA-256 checks. New tests and actual descriptor-close fixture mapped; whole-source semantic graph remains outstanding.

[R145 audit](r145-file-admission-audit.md) · [Evidence](r145-file-admission-evidence.txt) · [Full register](milestone-1-master-repair-register-r145.txt) · [Affected dependency delta](r145-dependency-delta.md).

## R144 — scoped update

Pinned shared byte admission and NDJSON facade; literal dynamic test import is recorded in [affected dependency delta](r144-dependency-delta.md). Full static/semantic inventory regeneration remains outstanding.

[Audit](r144-commit-audit.md) · [Evidence](r144-validation-evidence.txt) · [Full register](milestone-1-master-repair-register-r144.txt) · [Affected dependency delta](r144-dependency-delta.md).

## R142 — scoped update

Recovered 105 locked Linux x64 packages; no dependency version changes. Node22.16.0 local vs pinned22.23.5. [Audit](r142-release-audit.md) · [Evidence](r142-release-evidence.txt).

## R141 — current scoped update

New io64/sha256.cpp, persistence64/authenticatedChunk.cpp and chunkFormat.hpp; prepareChunk uses authenticated reader; testRenderer64.py/testCivil64.py explicitly link translation units. Python hashlib supplies independent oracle. Static map does not infer Python link commands; audit records these edges. [Audit and tests](r141-asset-admission-audit.md).

## R140 — current scoped update

New io64/geometryWords.hpp shared by diagnostic packet and persistence64/chunkGeometry.cpp; residency64/chunkAssetAdmission.hpp depends on chunkGeometry.hpp and residentGeometry.hpp. Renderer and civil scripts link actual codec, spatial and residency sources; see audit for manual link edges. [Audit](r140-chunk-audit.md) · [Evidence](r140-chunk-evidence.txt) · [Full register](milestone-1-master-repair-register-r140.txt).

## R115 — current native terrain integration

Native math64 vector contract -> geodesy64/WGS84 and renderer64 geometry; terrain64 grid + geodesy64 + renderer64 geometry -> terrain64 surface -> existing renderer64 Scene (tested consumer). `testTerrain64.py` explicitly links grid, surface, WGS84, Scene and the test, invokes the actual JS writer/baker and validates independent outputs. Static include map plus these invocation/link contracts; no inferred gameplay wiring.

## R114 — current native binary64 migration contract

Legacy dependency map below is historical. Use generated-file-map.md for current literal include/import edges plus native-renderer64.md and native-terrain64.md for C++ link, packet and codec invocation contracts. Explicitly label dynamic/unresolved edges, do not infer actual execution from import. Read [native renderer ADR](native-renderer64.md), [precision audit](numeric-precision-audit.md), [terrain storage](native-terrain64.md) and [controlling roadmap](physical-world-roadmap.md). Earlier revision-specific evidence below remains historical; it does not describe a compliant native game.

Snapshot dfb744ae8c83d0e5069704bdc4325d4807a86c3f. 15/15 selected files read. Direct import candidates extracted lexically and checked against tracked paths. Reverse edges are limited to this inspected subset, not exhaustive. Physical line counts include comments and blanks and are screening indicators, not certified governed LOC. [Hub](../README.md).

| File | Physical lines | Direct relative imports | Known reverse importers |
|---|---:|---|---|
| [src/index.ts](../../../../src/index.ts) | 67 | [src/planet/earthSceneScript.ts](../../../../src/planet/earthSceneScript.ts); [src/world/narcoWorldRepo.ts](../../../../src/world/narcoWorldRepo.ts); [src/world/runtimeNetworkGuard.ts](../../../../src/world/runtimeNetworkGuard.ts) | — |
| [src/planet/earthSceneScript.ts](../../../../src/planet/earthSceneScript.ts) | 902 | [src/audio/ambientAudio.ts](../../../../src/audio/ambientAudio.ts); [src/character/characterController.ts](../../../../src/character/characterController.ts); [src/character/fixedStepClock.ts](../../../../src/character/fixedStepClock.ts); [src/constants.ts](../../../../src/constants.ts); [src/dev/freeFlightController.ts](../../../../src/dev/freeFlightController.ts); [src/dev/geodesicMeasure.ts](../../../../src/dev/geodesicMeasure.ts); [src/dev/verificationSuite.ts](../../../../src/dev/verificationSuite.ts); [src/geodesy/floatingOrigin.ts](../../../../src/geodesy/floatingOrigin.ts); [src/geodesy/wgs84.ts](../../../../src/geodesy/wgs84.ts); [src/geospatial/americasAtlas.ts](../../../../src/geospatial/americasAtlas.ts); [src/geospatial/geospatialPipeline.ts](../../../../src/geospatial/geospatialPipeline.ts); [src/planet/atmosphereSystem.ts](../../../../src/planet/atmosphereSystem.ts); [src/planet/localEnvironment.ts](../../../../src/planet/localEnvironment.ts); [src/planet/oceanSystem.ts](../../../../src/planet/oceanSystem.ts); [src/planet/terrainQuadtree.ts](../../../../src/planet/terrainQuadtree.ts); [src/planet/xrSessionBridge.ts](../../../../src/planet/xrSessionBridge.ts); [src/types.ts](../../../../src/types.ts); [src/ui/hudController.ts](../../../../src/ui/hudController.ts); [src/world/narcoWorldRepo.ts](../../../../src/world/narcoWorldRepo.ts); [src/world/runtimeNetworkGuard.ts](../../../../src/world/runtimeNetworkGuard.ts) | [src/index.ts](../../../../src/index.ts) |
| [src/world/narcoWorldRepo.ts](../../../../src/world/narcoWorldRepo.ts) | 455 | [src/world/artifactIntegrity.ts](../../../../src/world/artifactIntegrity.ts); [src/world/narcoElevationGrid.ts](../../../../src/world/narcoElevationGrid.ts); [src/world/narcoHydrology.ts](../../../../src/world/narcoHydrology.ts); [src/world/narcoIndexedDb.ts](../../../../src/world/narcoIndexedDb.ts); [src/world/narcoRepoStorage.ts](../../../../src/world/narcoRepoStorage.ts); [src/world/narcoSearchIndex.ts](../../../../src/world/narcoSearchIndex.ts); [src/world/worldRegistryTypes.ts](../../../../src/world/worldRegistryTypes.ts) | [src/index.ts](../../../../src/index.ts); [src/planet/earthSceneScript.ts](../../../../src/planet/earthSceneScript.ts); [src/planet/localEnvironment.ts](../../../../src/planet/localEnvironment.ts); [src/planet/narcoChunk3dManager.ts](../../../../src/planet/narcoChunk3dManager.ts); [src/geospatial/geospatialPipeline.ts](../../../../src/geospatial/geospatialPipeline.ts); [src/dev/verificationSuite.ts](../../../../src/dev/verificationSuite.ts) |
| [src/character/characterController.ts](../../../../src/character/characterController.ts) | 777 | [src/character/humanRig.ts](../../../../src/character/humanRig.ts); [src/constants.ts](../../../../src/constants.ts); [src/geodesy/floatingOrigin.ts](../../../../src/geodesy/floatingOrigin.ts); [src/geodesy/wgs84.ts](../../../../src/geodesy/wgs84.ts); [src/geospatial/geospatialPipeline.ts](../../../../src/geospatial/geospatialPipeline.ts); [src/planet/worldCollisionSystem.ts](../../../../src/planet/worldCollisionSystem.ts); [src/types.ts](../../../../src/types.ts) | [src/planet/earthSceneScript.ts](../../../../src/planet/earthSceneScript.ts) |
| [src/planet/localEnvironment.ts](../../../../src/planet/localEnvironment.ts) | 381 | [src/constants.ts](../../../../src/constants.ts); [src/geodesy/floatingOrigin.ts](../../../../src/geodesy/floatingOrigin.ts); [src/geodesy/wgs84.ts](../../../../src/geodesy/wgs84.ts); [src/geospatial/geospatialPipeline.ts](../../../../src/geospatial/geospatialPipeline.ts); [src/planet/biomeFoliageLayer.ts](../../../../src/planet/biomeFoliageLayer.ts); [src/planet/biomeGeometryFactory.ts](../../../../src/planet/biomeGeometryFactory.ts); [src/planet/localCanalMask.ts](../../../../src/planet/localCanalMask.ts); [src/planet/narcoChunk3dManager.ts](../../../../src/planet/narcoChunk3dManager.ts); [src/planet/settlementBuilder.ts](../../../../src/planet/settlementBuilder.ts); [src/types.ts](../../../../src/types.ts); [src/world/narcoWorldRepo.ts](../../../../src/world/narcoWorldRepo.ts) | [src/planet/earthSceneScript.ts](../../../../src/planet/earthSceneScript.ts) |
| [src/planet/narcoChunk3dManager.ts](../../../../src/planet/narcoChunk3dManager.ts) | 524 | [src/geodesy/floatingOrigin.ts](../../../../src/geodesy/floatingOrigin.ts); [src/geodesy/wgs84.ts](../../../../src/geodesy/wgs84.ts); [src/geospatial/geospatialPipeline.ts](../../../../src/geospatial/geospatialPipeline.ts); [src/planet/chunkBuildingBuilder.ts](../../../../src/planet/chunkBuildingBuilder.ts); [src/planet/chunkCorridorTopology.ts](../../../../src/planet/chunkCorridorTopology.ts); [src/planet/chunkDebugOverlayBuilder.ts](../../../../src/planet/chunkDebugOverlayBuilder.ts); [src/planet/chunkLandmarkBuilder.ts](../../../../src/planet/chunkLandmarkBuilder.ts); [src/planet/chunkResidencyPlan.ts](../../../../src/planet/chunkResidencyPlan.ts); [src/planet/chunkRoadBuilder.ts](../../../../src/planet/chunkRoadBuilder.ts); [src/planet/chunkRoadOwnership.ts](../../../../src/planet/chunkRoadOwnership.ts); [src/planet/chunkSurfaceProbe.ts](../../../../src/planet/chunkSurfaceProbe.ts); [src/planet/chunkUrbanPropsBuilder.ts](../../../../src/planet/chunkUrbanPropsBuilder.ts); [src/planet/worldCollisionSystem.ts](../../../../src/planet/worldCollisionSystem.ts); [src/planet/worldMaterialLibrary.ts](../../../../src/planet/worldMaterialLibrary.ts); [src/types.ts](../../../../src/types.ts); [src/world/narcoWorldRepo.ts](../../../../src/world/narcoWorldRepo.ts); [src/world/worldRegistryTypes.ts](../../../../src/world/worldRegistryTypes.ts) | [src/planet/localEnvironment.ts](../../../../src/planet/localEnvironment.ts) |
| [src/planet/chunkRoadBuilder.ts](../../../../src/planet/chunkRoadBuilder.ts) | 557 | [src/constants.ts](../../../../src/constants.ts); [src/geospatial/geospatialPipeline.ts](../../../../src/geospatial/geospatialPipeline.ts); [src/planet/chunkBridgeBuilder.ts](../../../../src/planet/chunkBridgeBuilder.ts); [src/planet/chunkCorridorTopology.ts](../../../../src/planet/chunkCorridorTopology.ts); [src/planet/chunkCulvertStructures.ts](../../../../src/planet/chunkCulvertStructures.ts); [src/planet/chunkGeometryUtils.ts](../../../../src/planet/chunkGeometryUtils.ts); [src/planet/chunkRoadMarkings.ts](../../../../src/planet/chunkRoadMarkings.ts); [src/planet/chunkRoundaboutBuilder.ts](../../../../src/planet/chunkRoundaboutBuilder.ts); [src/planet/worldCollisionSystem.ts](../../../../src/planet/worldCollisionSystem.ts); [src/types.ts](../../../../src/types.ts); [src/world/worldRegistryTypes.ts](../../../../src/world/worldRegistryTypes.ts) | [src/planet/narcoChunk3dManager.ts](../../../../src/planet/narcoChunk3dManager.ts) |
| [src/planet/chunkBuildingBuilder.ts](../../../../src/planet/chunkBuildingBuilder.ts) | 524 | [src/constants.ts](../../../../src/constants.ts); [src/geospatial/geospatialPipeline.ts](../../../../src/geospatial/geospatialPipeline.ts); [src/geospatial/noise.ts](../../../../src/geospatial/noise.ts); [src/planet/buildingEnvelope.ts](../../../../src/planet/buildingEnvelope.ts); [src/planet/chunkBuildingDetails.ts](../../../../src/planet/chunkBuildingDetails.ts); [src/planet/chunkGeometryUtils.ts](../../../../src/planet/chunkGeometryUtils.ts); [src/planet/worldCollisionSystem.ts](../../../../src/planet/worldCollisionSystem.ts); [src/world/worldRegistryTypes.ts](../../../../src/world/worldRegistryTypes.ts) | [src/planet/narcoChunk3dManager.ts](../../../../src/planet/narcoChunk3dManager.ts) |
| [src/planet/worldCollisionSystem.ts](../../../../src/planet/worldCollisionSystem.ts) | 702 | [src/planet/pedestrianDeckSupport.ts](../../../../src/planet/pedestrianDeckSupport.ts); [src/types.ts](../../../../src/types.ts); [src/world/narcoHydrology.ts](../../../../src/world/narcoHydrology.ts) | [src/character/characterController.ts](../../../../src/character/characterController.ts); [src/planet/chunkRoadBuilder.ts](../../../../src/planet/chunkRoadBuilder.ts); [src/planet/narcoChunk3dManager.ts](../../../../src/planet/narcoChunk3dManager.ts); [src/planet/chunkBuildingBuilder.ts](../../../../src/planet/chunkBuildingBuilder.ts); [src/ui/hudController.ts](../../../../src/ui/hudController.ts); [src/dev/verificationSuite.ts](../../../../src/dev/verificationSuite.ts) |
| [src/geospatial/geospatialPipeline.ts](../../../../src/geospatial/geospatialPipeline.ts) | 357 | [src/constants.ts](../../../../src/constants.ts); [src/geospatial/biomeClassifier.ts](../../../../src/geospatial/biomeClassifier.ts); [src/geospatial/continentData.ts](../../../../src/geospatial/continentData.ts); [src/geospatial/noise.ts](../../../../src/geospatial/noise.ts); [src/types.ts](../../../../src/types.ts); [src/world/narcoElevationGrid.ts](../../../../src/world/narcoElevationGrid.ts); [src/world/narcoHydrology.ts](../../../../src/world/narcoHydrology.ts); [src/world/narcoWorldRepo.ts](../../../../src/world/narcoWorldRepo.ts) | [src/planet/earthSceneScript.ts](../../../../src/planet/earthSceneScript.ts); [src/planet/localEnvironment.ts](../../../../src/planet/localEnvironment.ts); [src/character/characterController.ts](../../../../src/character/characterController.ts); [src/planet/chunkRoadBuilder.ts](../../../../src/planet/chunkRoadBuilder.ts); [src/planet/narcoChunk3dManager.ts](../../../../src/planet/narcoChunk3dManager.ts); [src/planet/chunkBuildingBuilder.ts](../../../../src/planet/chunkBuildingBuilder.ts); [src/ui/hudController.ts](../../../../src/ui/hudController.ts); [src/dev/verificationSuite.ts](../../../../src/dev/verificationSuite.ts); [src/planet/terrainQuadtree.ts](../../../../src/planet/terrainQuadtree.ts) |
| [src/ui/hudController.ts](../../../../src/ui/hudController.ts) | 505 | [src/constants.ts](../../../../src/constants.ts); [src/geospatial/geospatialPipeline.ts](../../../../src/geospatial/geospatialPipeline.ts); [src/planet/chunkBuildingDetails.ts](../../../../src/planet/chunkBuildingDetails.ts); [src/planet/worldCollisionSystem.ts](../../../../src/planet/worldCollisionSystem.ts); [src/types.ts](../../../../src/types.ts); [src/ui/devDrawerView.ts](../../../../src/ui/devDrawerView.ts); [src/ui/fullMapView.ts](../../../../src/ui/fullMapView.ts); [src/ui/minimapView.ts](../../../../src/ui/minimapView.ts) | [src/planet/earthSceneScript.ts](../../../../src/planet/earthSceneScript.ts) |
| [src/world/narcoRepoStorage.ts](../../../../src/world/narcoRepoStorage.ts) | 221 | [src/world/artifactIntegrity.ts](../../../../src/world/artifactIntegrity.ts); [src/world/narcoIndexedDb.ts](../../../../src/world/narcoIndexedDb.ts); [src/world/worldRegistryTypes.ts](../../../../src/world/worldRegistryTypes.ts) | [src/world/narcoWorldRepo.ts](../../../../src/world/narcoWorldRepo.ts) |
| [src/world/runtimeNetworkGuard.ts](../../../../src/world/runtimeNetworkGuard.ts) | 272 | — | [src/index.ts](../../../../src/index.ts); [src/planet/earthSceneScript.ts](../../../../src/planet/earthSceneScript.ts); [src/dev/verificationSuite.ts](../../../../src/dev/verificationSuite.ts) |
| [src/planet/terrainQuadtree.ts](../../../../src/planet/terrainQuadtree.ts) | 678 | [src/constants.ts](../../../../src/constants.ts); [src/geodesy/floatingOrigin.ts](../../../../src/geodesy/floatingOrigin.ts); [src/geodesy/wgs84.ts](../../../../src/geodesy/wgs84.ts); [src/geospatial/geospatialPipeline.ts](../../../../src/geospatial/geospatialPipeline.ts); [src/planet/earthTextureBaker.ts](../../../../src/planet/earthTextureBaker.ts); [src/planet/terrainTile.ts](../../../../src/planet/terrainTile.ts); [src/types.ts](../../../../src/types.ts) | [src/planet/earthSceneScript.ts](../../../../src/planet/earthSceneScript.ts) |
| [src/dev/verificationSuite.ts](../../../../src/dev/verificationSuite.ts) | 267 | [src/constants.ts](../../../../src/constants.ts); [src/dev/surfaceParity.ts](../../../../src/dev/surfaceParity.ts); [src/geodesy/floatingOrigin.ts](../../../../src/geodesy/floatingOrigin.ts); [src/geodesy/wgs84.ts](../../../../src/geodesy/wgs84.ts); [src/geospatial/americasAtlas.ts](../../../../src/geospatial/americasAtlas.ts); [src/geospatial/geospatialPipeline.ts](../../../../src/geospatial/geospatialPipeline.ts); [src/planet/worldCollisionSystem.ts](../../../../src/planet/worldCollisionSystem.ts); [src/types.ts](../../../../src/types.ts); [src/world/narcoWorldRepo.ts](../../../../src/world/narcoWorldRepo.ts); [src/world/runtimeNetworkGuard.ts](../../../../src/world/runtimeNetworkGuard.ts) | [src/planet/earthSceneScript.ts](../../../../src/planet/earthSceneScript.ts) |

## Decomposition watchlist (physical LOC >=500, not automatic violations)

- [src/planet/earthSceneScript.ts](../../../../src/planet/earthSceneScript.ts) — 902 lines.
- [src/character/characterController.ts](../../../../src/character/characterController.ts) — 777 lines.
- [src/planet/worldCollisionSystem.ts](../../../../src/planet/worldCollisionSystem.ts) — 702 lines.
- [src/planet/terrainQuadtree.ts](../../../../src/planet/terrainQuadtree.ts) — 678 lines.
- [src/planet/chunkRoadBuilder.ts](../../../../src/planet/chunkRoadBuilder.ts) — 557 lines.
- [src/planet/narcoChunk3dManager.ts](../../../../src/planet/narcoChunk3dManager.ts) — 524 lines.
- [src/planet/chunkBuildingBuilder.ts](../../../../src/planet/chunkBuildingBuilder.ts) — 524 lines.
- [src/ui/hudController.ts](../../../../src/ui/hudController.ts) — 505 lines.


### v0.1.16-alpha exact module edges (new, static source verified)
- src/world/coastlineSourcePolicy.ts exports COLD_DETAIL_COASTS and resolveCoastOwnership; consumed by src/world/narcoHydrology.ts and tests/coastal-building-ground.ts. Source snapshot derived from exact packaged c_1114744560; hydrology owns active source priority map, consumes unchanged overview/chunk ingestion; geospatialPipeline.ts reads coastline query.
- src/planet/buildingInteriorGrade.ts exports resolveInteriorGrade; depends on three ShapeUtils/Vector2, buildingEntryPolicy.ts, buildingInteriorShell.ts types and ../constants.ts. Consumers chunkBuildingBuilder.ts and tests/reality-first.ts; grade result selects existing floor/ceiling geometry and matching support emitted by buildingInteriorShell.ts. No permanent world mutation. Inspector provenance includes unresolved grade.
- tests/coastal-building-ground.ts consumes source pack, overview, actual elevation grids, coast policy, hydrology, geospatial pipeline and building builder; scripts/validateGeometry.mjs executes it. Runtime terrain, dense physical parity and owner acceptance remain open; generated knowledge map CI pending.


### v0.1.17-alpha static edges and state ownership
- buildingDoorGeometry.ts (pure immutable door/pose/barrier/mesh) -> buildingInteriorShell.ts types, chunkGeometryUtils.ts, constants.ts, worldCollisionSystem.ts types, types.ts; consumers chunkBuildingBuilder.ts, buildingDoorRuntime.ts, tests/building-openings.ts, tests/hotel-crossings.ts.
- buildingGroundWindows.ts -> buildingInteriorShell.ts types, chunkGeometryUtils.ts, chunkBuildingSurfaces.ts, worldCollisionSystem.ts types, constants.ts; consumers builder, shell type-only and tests. Builder owns aggregate interiorGlass and entryDoors; material library owns pane material; manager owns resident buffers and draw calls.
- buildingEntryApproach.ts -> buildingDoorGeometry.ts types, chunkGeometryUtils.ts, roadSurfaceTriangles.ts, constants.ts, collision types; builder calls after safe road/path and original building clearance checks. types.ts building_entry supports actual step triangles. tests/building-openings.ts validates positive/negative.
- buildingDoorRuntime.ts -> three, buildingDoorGeometry.ts, chunkGeodeticProjection.ts, collision/types; manager registers base barriers plus current door leaf, rebuilds one spatial index on interaction and regenerates overlay. LocalEnvironment delegates; EarthSceneScript owns keyboard arbitration; HUD owns toast/controls, no door state. Session state only, not L2/source or save. Chunk manager owns GPU disposal, runtime retains changed door keys through eviction. Known limitations per-door draw calls, overlap/duplicate source ownership, static/actor sweep, persistent state. Generated knowledge map pending; existing large orchestrators remain refactor backlog, new concerns factored into sibling modules.


### v0.1.18-alpha static edges
- buildingDoorBatch.ts depends on three, buildingDoorGeometry.ts (emitDoorGeometry/doorMesh), chunkGeometryUtils.ts, chunkGeodeticProjection.ts. BuildingDoorRuntime consumes one current-pose batch per chunk, stages range update then replaces collision and applies pose; manager remains geometry disposal owner. Tests building-openings.ts checks one mesh, stable independent ranges, no changed neighboring vertices, exact restore, physical ray and state. No additional per-leaf cached mesh. Bounds recompute after toggle; no animation/static sweep or save persistence.
- spawnPreparation.ts owns generation, deadline, cancellation and reservation release; injected dependencies from earthSceneScript.ts: narcoWorldRepo.getNeighborhoodChunkIds/reserveSpawnChunks/ensureChunkLoaded, LocalEnvironment.prepareSpawnInfrastructure, HUD feedback. chunkRamCache.ts owns bounded reservation and LRU protection; repo delegates; manager retains actual active demand and collision publication. Tests chunk-ram-cache.ts, spawn-preparation.ts registered in package.json test:unit. No L1/L2 changes.
- tests/browser/game_ui.py begin_enter/observe_enter consumed by run_smoke.py; smoke_suites.py adds mandatory 04b_startup_input_latency, retains 04 actual physical target. Generated knowledge map pending. Existing large orchestrators remain refactor backlog; new concerns sibling modules, earthSceneScript reduced prior inline spawn block.


### v0.1.19 static edges
- buildingRoofGeometry.ts -> chunkBuildingSurfaces.ts, chunkGeometryUtils.ts types, constants.ts, pedestrianDeckSupport.ts types; consumed by chunkBuildingBuilder.ts. Emits roof triangles derived from actual buffer positions; builder owns mesh and collision records. Builder geodesic extents -> geodesy/wgs84.ts; no source mutation.
- buildingRoofSupport.ts -> pedestrianDeckSupport.ts and worldCollisionSystem.ts type-only; consumers worldCollisionSystem.ts (support and finite volume top) and cameraObstruction.ts. Registry owns active indexed roof triangles, geometry remains chunk-owned. Scalar fixture compatibility, no roof spawn. tests/building-roof-parity.ts exercises actual projected mesh and physical queries; scripts/validateGeometry.mjs registers it. Existing large builder/collision orchestrators remain documented refactor backlog, new concerns split into sibling modules. Generated map and CI pending.


### v0.1.20 destination gate
spawnPreparation.ts owns generation-scoped required-load aggregation, deadline and lease lifecycle; earthSceneScript.ts injects repository loads and construction. tests/spawn-preparation.ts adds fail-fast failed/hung and no-late-construction controls. Console diagnostics contain chunk IDs only. No cache/network ownership change.


## v0.1.21 deferred verified chunk mirror
v0.1.20 exact SHA 4161fd4a, run 46125938663 attempt 1: engineering/knowledge PASS, deployed identity verified; core local 25/4/1, deployed 28/2/0; flight 11/0/0 each; world 10/2/0 each; queue 10 issues. Local core trace artifact 15256296206: deadline pending bz_r82_c42, bz_r78_c28/c29, bz_r90_c60. Pack HTTP 200 in 17–34 ms; exact stalled internal stage not established. Hotel threshold/cycle still fail in both worlds. Optional IndexedDB write was awaited before verified RAM publication; v0.1.21 defers serialization and mirror write behind a task boundary, checks generation before starting, logs mirror failure without rejecting RAM. This removes a proven critical-path dependency, not proof of deadline root cause. No source or acceptance changes; exact-SHA smoke pending.
narcoWorldRepo.ts -> deferredChunkMirror.ts -> injected IndexedDB write; tests/deferred-chunk-mirror.ts -> helper; package.json test:unit registers regression.


## 2026-11-28 exact-SHA v0.1.21 route failure checkpoint
Run 46131198525 attempt 1, SHA 817b1fcd6f8163283929518616a805a89303bf61: engineering/knowledge PASS; deployed identity verified; local core 27/3/0, deployed core 29/1/0, flight 11/0/0 each, world 10/2/0 each, queue eight. Manuel Esquivel and Belmopan cases no longer fail in this run; no global acceptance. Core HUD locator timeouts at Belcan, Princess Margaret Drive and lighthouse; game main-thread/software-renderer versus harness cause unresolved. Hotel entry and door cycle fail both targets near longitude -88.188373 at 1.675 m ASL. Local world artifact 15258695175 report, route fixture, screenshot 27 and video index inspected: player visible at provisional threshold beside facade; outside terrain 1.40 m, last sample 1.675 m; fixture explicitly flat-ground/live-terrain unverified. Nearest Building inspector is not collider identity. Video index NOT VERIFIED (ffprobe unavailable in CI); no video acceptance. New route_failure_evidence.py captures unexpected timeout screenshot, last telemetry, actual live diagnostics and capture errors without replacing original failure; expected closed-door negative control excluded. No geometry/source/acceptance changes. Next identify actual blocking collider and threshold elevation using full-neighborhood DEM/contact probes. All MS02/MS1128/011701 requirements remain OPEN.


Unreleased: horizontalContactEvidence.ts owns one copied historical contact; worldCollisionSystem.ts records actual barrier/building resolution and publishes via CollisionStats; devDiagnosticsTab.ts displays it; browser route_failure_evidence.py captures diagnostic rows. tests/horizontal-contact-evidence.ts checks bounded replacement, copy isolation and clear; validateGeometry.mjs registers it. No physics decision change.


Graded sill contact: worldCollisionSystem.ts uses finiteBarrierContact.ts; tests/building-openings.ts covers open graded sill, lower blocked sill and closed leaf. No new dependency edge. Runtime validation pending.
\n\n### 2026-11-28 — storey planning prerequisite\nbuildingStoreyPlan.mjs has no imports; tests/building-storey-plan.mjs imports it; package.json test:unit runs the regression. Runtime integration pending.\n

### v0.1.22-alpha (Issue #1)
- buildingStairPlan.ts -> buildingStoreyPlan.mjs + .d.mts, buildingInteriorShell.ts and buildingDoorGeometry.ts types. Pure validated inferred plan; consumer chunkBuildingBuilder.ts and buildingTwoStoreys.ts. Same-chunk overlap check and stair corridor reservation, no source writes.
- buildingTwoStoreys.ts -> three, buildingStairPlan.ts, chunkBuildingSurfaces.ts, chunkGeometryUtils.ts, roadSurfaceTriangles.ts, constants.ts and collision types. Caller owns geometry buffers, strips and barriers. Builder suppresses original ground ceiling only after full plan succeeds; upper glazing uses existing window assembly. Remaining roof cap stays solid. Manager receives existing aggregated geometry/registry without new mesh allocation per tread.
- buildingSlabCollision.ts -> pedestrianDeckSupport.ts, collision types. WorldCollisionSystem indexes slab/cap subsets per spatial cell; camera and queryInteriorCeiling consume exact support top/thickness; characterController consumes rising head clamp. Ground spawn excludes interior upper support, elevated flag excludes terrain drape. No new L2 state.
- BuildingInspectRecord.constructedLevels emitted by chunkBuildingBuilder.ts -> narcoChunk3dManager.ts -> devDiagnosticsTab.ts (constructed/represented); legacy fixtures optional field. Tests building-two-storeys.ts registered in validateGeometry.mjs. Runtime source and generated knowledge map verification pending.

### v0.1.23 Issue #1
- containedBuildingMassing.ts -> worldRegistryTypes.ts; consumer princessHotelMassing.ts -> princessHotelEvidence.ts, containedBuildingMassing.ts, worldRegistryTypes.ts. Complete exact record match, strict footprint containment. Builder derives shared parent datum; no persistent source mutation.
- raisedBuildingMass.ts -> chunkBuildingSurfaces.ts, buildingRoofGeometry.ts, geometry/collision/inspector types, constants and geodesy. Builder owns buffers/registry; supported upper solid proxy, no ground shell/leaf/slab. Tests compound-building-massing.ts.
- buildingFoundationSkirt.ts -> buildingInteriorShell.ts types, chunkBuildingSurfaces.ts, geometry/collision types, constants. Builder emits dry bounded faces and finite barriers beneath approved shell; no terrain or entrance alteration. Tests building-foundation-skirt.ts. Both tests registered in validateGeometry.mjs; generated inventory pending.

### v0.1.24 Issue #1
- buildingInteriorGrade.ts additionally imports createInteriorShell from existing buildingInteriorShell.ts; chunkBuildingBuilder.ts passes its existing planEntryApproach clearance callback. Tests reality-first.ts cover bounded acceptance and rejection. Existing worldCollisionSystem.ts interior cap registry now receives every constructed shell; tests building-two-storeys.ts compare single-shell cap with mesh ray. No new runtime module edge or persistent data ownership.

### v0.1.25 Issue #1
- buildingMultiStoreyPlan.ts -> buildingStairPlan.ts + interior shell/door types; chunkBuildingBuilder.ts consumes complete stack, emits one existing slab/stair assembly per flight via buildingTwoStoreys.ts, final ceiling only. Adjacent-flight reservation callback in buildingStairPlan.ts. No new L2 state. tests/building-multi-storeys.ts covers reported/inferred plans; validateGeometry.mjs registers it.
- buildingRoofGeometry.ts uses existing chunkBuildingSurfaces.ts pushWallQuad for non-flat fallback closure; actual support triangles captured before side faces. tests/building-roof-parity.ts lateral mesh negative/positive regression.

### v0.1.26 Issue #1
- buildingRoomPartitions.ts -> buildingInteriorShell.ts, buildingDoorGeometry.ts, buildingStairPlan.ts, buildingGroundWindows.ts, geometry/collision types. Builder calls per eligible occupied level, door array already consumed by narcoChunk3dManager.ts -> buildingDoorRuntime.ts -> buildingDoorBatch.ts. Existing wall emitter supplies exact finite jambs; no L2 state or independent decorative doorway. tests/building-room-partitions.ts registered via validateGeometry.mjs.
- buildingInteriorShell.ts ground slab underside/perimeter and solidThicknessM reuse existing worldCollisionSystem.ts slab index. Builder no longer imports generic emitPrimaryEntrance/emitWindowShuttersAndAc/Albert decorative shutter/entrance helpers; retained helpers require separate consumer audit, not claimed deleted. Raised mass no longer consumes decorative window buffer. Roof builder receives wall ring as provisional eaves.

### v0.1.27
- buildingFootprintConflictIndex.ts -> buildingStairPlan.ts exact overlap predicate and shell/world registry types. Builder creates one transient grid per chunk, calls it with current derived ring and own ID; raw source preserved. tests/building-footprint-index.ts compares with prior exhaustive predicate; validateGeometry.mjs registers it.
- roadSidewalkSpans.ts -> roadCrossingIntervals.ts pedestrianOpenSpans; ordinary side ribbon emitter preserves positive cut intervals; tests/reality-first.ts. localEnvironment.ts calls existing settlement visibility setter before update, no new runtime edge. Building nameplate existing wall tangent restored.

### v0.1.28
- buildingRidgeRoofPlan.ts pure local metre triangle plan -> buildingRoofGeometry.ts -> chunkBuildingBuilder.ts (roof top buffer, wall-material gable end buffer), roof support triangles -> existing worldCollisionSystem.ts. chunkBuildingDetails.ts prioritizes explicit supported shape tags. tests/building-ridge-roofs.ts exercises both winding orientations, rays and support; scripts/validateGeometry.mjs registers.

### v0.1.29
- channelRoadClearance.ts corridorBankRoadBreaks -> reconstructionCorrections.ts observed canal IDs, existing bankRoadBreaks; chunkCorridorTopology.ts supplies pavement width and full crossing allowance; chunkChannelGeometry.ts -> roadCrossingIntervals.ts for positive open intervals. tests/physical-corridor-surfaces.ts.
- buildingStairFootprint.ts -> three triangulation + InteriorPoint type; buildingStairPlan.ts uses bounded concave candidate anchors and perimeter clearance, existing multi-storey planner and slab emitter unchanged. tests/building-concave-stairs.ts registered in validateGeometry.mjs.

### v0.1.30
- buildingConstructionPolicy.ts -> buildingMultiStoreyPlan.ts, buildingRoomPartitions.ts, buildingDoorGeometry.ts and shell/semantic types. chunkBuildingBuilder.ts consumes plan and emits partitions/stack; raisedBuildingMass.ts consumes unresolved outcome; chunkBuildingDetails.ts exposes typed inspection outcome (type-only reverse link). tests/building-construction-policy.ts registered via validateGeometry.mjs. Existing footprint/approach callbacks remain authoritative. No new persistent state.

### v0.1.31
- worldRegistryTypes.ts railEvidence -> waterwayRailPolicy.ts (legacy reconstructionCorrections.ts evidence) -> chunkCorridorTopology.ts resolved segment -> channelRoadClearance.ts, chunkChannelGeometry.ts -> physicalMetalRailing.ts -> chunkSlopedBeam.ts, chunkGeometryUtils.ts, collision types. chunkUrbanPropsBuilder.ts supplies existing steel/yellow material buffers; chunkCulvertStructures.ts shares physical emitter, retains independent legacy crossing eligibility. tests/waterway-rail-policy.ts via validateGeometry.mjs.
- chunkResidencyPlan.ts -> releaseVersion.ts GAME_VERSION in derived signature. No persisted asset version migration.

### v0.1.32
- roadDimensionPolicy.ts -> reconstructionCorrections.ts, swingBridgeAssembly.ts and worldRegistryTypes.ts; chunkCorridorTypes.ts re-exports width, chunkBridgeBuilder.ts imports width/dispatch, chunkPedestrianBridge.ts uses shared deck base. tests/road-dimension-policy.ts registered.
- channelRoadClearance.ts optional bank filter -> chunkCorridorTopology.ts per-bank parallel intervals -> chunkChannelGeometry.ts union per side; chunkResidencyPlan.ts includes bank counts. waterwayRailPolicy.ts explicit evidence annotation fixes type failure.

### v0.1.33
- constructionElevationMemo.ts -> structural revision/elevation source; manager owns instance, passes to chunkCorridorTopology.ts, chunkResidencyPlan.ts and constructionElevationTrace.ts. Structural ElevationSampler consumed by chunkRoadBuilder.ts, chunkBuildingBuilder.ts, chunkUrbanPropsBuilder.ts, chunkLandmarkBuilder.ts. Manager wraps corridor.toLocalRaw for actual bridge/roundabout projection dependency records; original corridor retained for diagnostics. Trace snapshot owned by LoadedChunkGpu, validated on elevation revision, discarded with resident entry. Flush clears memo/source references, not L2.
- tests/construction-elevation-dependencies.ts -> actual building builder, signature, topology, memo and trace; validateGeometry.mjs registers it.

### v0.1.54 player flight and measured pavement
src/character/characterFlight.ts (pure ENU velocity) → src/character/characterController.ts (state/input velocity and collision integration) → src/planet/earthSceneScript.ts (Q gating, truck guard); src/types.ts LocomotionState fly → src/character/humanRig.ts and src/ui/hudController.ts. tests/character-flight.ts → scripts/validateGeometry.mjs. src/planet/measuredCorridorPavements.ts cutMeasuredPedestrianSpans → chunkCorridorTopology.ts → roadSidewalkSpans/footway emitters; conservative bounds and same union. Full generated dependency inventory remains outstanding.

### v0.1.55 roundabout dependencies
roundaboutMeasuredEvidence.ts → roundaboutCurvePlan.ts → chunkCorridorTopology.ts/chunkCorridorTypes.ts → chunkRoadBuilder.ts → roundaboutSurface.ts + chunkRoundaboutBuilder.ts → SurfaceStripCollider and SurfaceDiskCollider exact triangles. tests/roundabout-curves.ts → validateGeometry.mjs. Full inventory and oversized modules outstanding.

### v0.1.56 curve/path dependencies
roadCurveFillets.ts, roadPathOwnership.ts → chunkCorridorTopology.ts → chunkCorridorTypes.ts/chunkRoadBuilder.ts → roadSidewalkSpans.ts/roadFootwaySpans.ts/roadPaintDrape.ts and shared mesh support; roadDimensionPolicy.ts legacy cycleway dimension. tests/path-curve-continuity.ts → validateGeometry.mjs. Full generated dependency inventory remains outstanding.

### v0.1.58
medianPairPolicy.ts → chunkCorridorTypes.ts → chunkCorridorTopology.ts → medianEndCaps.ts → chunkMedianGeometry.ts → chunkRoadBuilder.ts and support triangles. roadCrossingIntervals.ts → chunkCorridorTopology.ts → roadSidewalkSpans.ts. roundaboutCurvePlan.ts → junctionPadGeometry.ts. tests/median-boundary-continuity.ts → validateGeometry.mjs. Full inventory outstanding.

### v0.1.60
ribbonBoundaryJoin.ts pure cross-section → medianEndCaps.ts ownership and emission → chunkMedianGeometry.ts → chunkRoadBuilder.ts. MedianStripSpec carries optional startJoin/endJoin, existing residency signature includes medians. tests/ribbon-boundary-join.ts → validateGeometry.mjs. Full map regeneration outstanding.

### v0.1.61
arcTessellation.ts (pure metric chord budget) → medianEndCaps.ts (adaptive ring, grass layer termination) → chunkMedianGeometry.ts → chunkRoadBuilder.ts → exact projected physical top triangles. tests/adaptive-median-caps.ts → scripts/validateGeometry.mjs. No new persistent state. Full generated inventory outstanding.

### v0.1.62
roadPathOwnership.ts isNonVehiclePath → roadContinuationNodes.ts (temporary incident lists, caller-owned junction node update) → chunkCorridorTopology.ts → chunkRoadBuilder.ts junction/sidewalk trim. tests/sidewalk-continuation.ts → scripts/validateGeometry.mjs. Full generated inventory outstanding.

### v0.1.63
medianStationJoin.ts exports pure station identity and seam solver; type-only dependency cycle with chunkCorridorTypes.ts. chunkCorridorTypes.ts creates source station metadata → channelCorridorConflicts.ts retains/removes whole spans → measuredCorridorPavements.ts and medianVehicleOpenings.ts clear cut endpoints → medianEndCaps.ts matches station and emits shared section → chunkMedianGeometry.ts / road support. tests/median-station-continuity.ts → scripts/validateGeometry.mjs. Existing chunkResidencyPlan.ts serializes medians, including new metadata. Full generated inventory outstanding.

### v0.1.64
belizeOsmExtractor.mjs → worldRegistryTypes.ts enclosure → chunkCorridorTopology.ts drainEnclosure → channelCorridorConflicts.ts → drainCoverPlan.ts (finite overlap and miter planning) → chunkChannelGeometry.ts → chunkDrainCoverGeometry.ts → exact SurfaceStripCollider triangles and nonEnterableCover/solidThicknessM in worldCollisionSystem.ts. Existing buildingSlabCollision.ts consumes thickness, characterController.ts consumes querySurface. tests/drain-cover-continuity.ts → scripts/validateGeometry.mjs. No authored source pack mutation. Full generated inventory outstanding.

### v0.1.65
roadContinuationSection.ts (pure finite miter) → roadContinuationNodes.ts (identity/grade/finish admission via roadSurfaceAppearance.ts) → JunctionNodeInfo.continuation (chunkCorridorTypes.ts) → chunkRoadBuilder.ts (mesh and exact support) and chunkCorridorTopology.ts (adjacent rectangle exclusion). Existing chunkResidencyPlan.ts serializes junction records. tests/curved-road-continuation.ts and tests/sidewalk-continuation.ts → scripts/validateGeometry.mjs. Full generated inventory outstanding.

### v0.1.66
finitePolygonDifference.ts -> junctionGapGeometry.ts -> chunkRoadBuilder.ts (residual surfaces only, exact disk triangles). Existing legacy junctionPadGeometry.ts retained for direct fixtures. throughSidewalkContinuity.ts -> chunkRoadBuilder.ts -> roadSidewalkSpans.ts (per-side finite trims). tests/junction-gap-surfaces.ts -> scripts/validateGeometry.mjs. No median or L2 changes. Full dependency inventory outstanding.

### v0.1.67
medianSpanLengthPolicy.ts (type-only MedianStripSpec) -> chunkCorridorTypes.ts, medianVehicleOpenings.ts, measuredCorridorPavements.ts (candidate length), medianEndCaps.ts (final shared join gate before occupancy) -> chunkMedianGeometry.ts (same emission gate). tests/short-median-continuity.ts -> scripts/validateGeometry.mjs. Full generated inventory outstanding.

### v0.1.68
medianTaperProfile.ts -> medianPairPolicy.ts -> chunkCorridorTypes.ts (optional taper, conservative max width) -> medianStationJoin.ts / medianEndCaps.ts / chunkMedianGeometry.ts (actual endpoint profiles and exact support). medianVehicleOpenings.ts -> roadCrossingIntervals.ts optional owner lateral frame; medianVehicleOpenings.ts and measuredCorridorPavements.ts interpolate cut widths via sliceMedianTaper. channelCorridorConflicts.ts retains conservative maximum width radius. chunkResidencyPlan.ts serializes medians incl. profile. tests/narrow-median-taper.ts -> scripts/validateGeometry.mjs. Full generated inventory outstanding.

### v0.1.69
sidewalkCornerPlan.ts (corridor types/math, arcTessellation.ts, roadSurfaceAppearance.ts, northFrontLanding.ts, albertStreetEvidence.ts, archived chunk obstacle bounds) -> chunkRoadBuilder.ts (side-specific trim passed to roadSidewalkSpans.ts) -> sidewalkCornerGeometry.ts (chunkRoadMarkings.ts ribbon emitter, roadSurfaceTriangles.ts exact projection) -> junctionGapGeometry.ts (subtract existing corner surfaces) and worldCollisionSystem.ts. tests/sidewalk-corner-returns.ts -> scripts/validateGeometry.mjs. No permanent source changes; full dependency inventory outstanding.

### v0.1.70
sidewalkCornerPlan.ts -> optional CornerApron -> chunkRoadBuilder.ts -> junctionCornerApron.ts (finitePolygonDifference.ts, roadSurfaceTriangles.ts, exact SurfaceStripCollider triangles, junctionGapGeometry.ts radius-aware index). Subsequent residual index includes new apron. tests/junction-corner-apron.ts -> scripts/validateGeometry.mjs. Full generated inventory outstanding; oversized builder debt unchanged.

### v0.1.71
roadMiterSection.ts (chunkCorridorTypes.ts, northFrontLanding.ts) -> chunkRoadBuilder.ts and roundaboutApproachSidewalks.ts. latter consumes roadSidewalkPolicy.ts, medianPairPolicy.ts, roadCrossingIntervals.ts, albertStreetEvidence.ts and archive obstacles; chunkCorridorTopology.ts calls after median/drain classification and before crossing/path cuts. ResolvedRoadCorridor.roundaboutSidewalkIntervals -> builder finite emission gate, existing residency plan spread serializes fields (full inventory not verified). tests/roundabout-approach-sidewalks.ts -> validateGeometry.mjs; archived bz_r90_c57. Full regenerated inventory outstanding.

### v0.1.72
corridorObstacleIndex.ts -> roundaboutApproachSidewalks.ts; tests/roundabout-approach-sidewalks.ts -> geometry runner. Chunk-local AABB broad phase, no L1/L2 mutation. Full generated map outstanding.

### v0.1.73
medianTaperProfile.ts -> medianPairPolicy.ts and existing median geometry/cut consumers; tests/narrow-median-taper.ts -> geometry runner. No new dependency or L1/L2 mutation. Full generated map regeneration outstanding.

### v0.1.74
medianPairPolicy.ts exports medianGradesCompatible -> chunkCorridorTypes.ts resolver before median/sidewalk mutation; tests/narrow-median-taper.ts -> existing geometry runner. Local surface elevations and finite projected stations; no L1/L2 changes. Full generated map pending Cloudflare tooling.

### v0.1.75
roundaboutApproachWidthEvidence.ts (worldRegistryTypes.ts) -> roadDimensionPolicy.ts -> chunkCorridorTypes.ts/getEffectiveRoadWidth -> chunkCorridorTopology.ts -> chunkRoadBuilder.ts exact road/support, median and sidewalk eligibility. Other existing width consumers share the policy, no source pack mutation. tests/roundabout-approach-widths.ts -> scripts/validateGeometry.mjs. Full generated map outstanding.

### v0.1.76
channelCorridorConflicts.ts consumes ResolvedWaterwaySegment.drainEnclosure (chunkCorridorTypes.ts), existing finite segment distance/intersection, delegates resolveDrainCovers unchanged. chunkCorridorTopology.ts receives filtered median list -> median cuts/joins -> chunkRoadBuilder.ts -> chunkMedianGeometry.ts. tests/drain-cover-continuity.ts extends existing registered suite. Full generated inventory remains outstanding.

### v0.1.77
roundaboutApproachSidewalks.ts consumes medianPairPolicy.ts medianGradesCompatible + finiteMedianSpan, including resolved layerY; chunkCorridorTopology.ts -> chunkRoadBuilder.ts shared sidewalk mesh/support. tests/roundabout-approach-sidewalks.ts grade controls and archived route probes. Full generated map outstanding.

### v0.1.78 AUD-03
junctionGapGeometry.ts clips indexed RoadSurfacePoint triangles against local grade bounds and fan-triangulates compatible convex footprints; chunkRoadBuilder.ts and junctionCornerApron.ts consume the unchanged triangle index interface. tests/junction-gap-surfaces.ts adds sloped residual mesh/ray/collision controls. Full generated map remains outstanding.

### v0.1.79
chunkCorridorTopology.ts -> channelCorridorConflicts.ts pure median subset (removed roads arg); after pedestrian cuts -> drainCoverPlan.ts -> drainPavementCoverage.ts (roadMiterSection.ts, northFrontLanding.ts, roadCrossingIntervals.ts, roadSurfaceAppearance.ts, albertStreetEvidence.ts), same drainCoverHalfWidth -> chunkDrainCoverGeometry.ts; chunkChannelGeometry.ts consumes cover joins and metadata, exact top triangles. tests/drain-cover-continuity.ts and corridor-reconstruction.ts updated. Full regenerated map outstanding; existing topology oversized, new coverage logic isolated.

### v0.1.80
chunkCorridorTopology.ts passes shared junctions/landings -> medianVehicleOpenings.ts spatial index -> medianRoadFootprint.ts (roadMiterSection.ts, northFrontLanding.ts types, roadSurfaceTriangles.ts types, medianTaperProfile.ts) -> finite station cuts -> medianEndCaps.ts/chunkMedianGeometry.ts -> actual support triangles. Same context used for drainCoverPlan.ts. tests/median-road-footprints.ts -> validateGeometry.mjs. Full generated inventory outstanding.

### v0.1.84 narrow finish wiring

[src/world/belcanMedianFinishEvidence.ts](../../../../src/world/belcanMedianFinishEvidence.ts) imports belcanCarriagewayEvidence.ts and type-only worldRegistryTypes.ts/chunkCorridorTypes.ts; consumer chunkRoadBuilder.ts routes existing chunkMedianGeometry.ts output to ChunkRoadGeometries.yellowCurb; narcoChunk3dManager.ts attaches that buffer via worldMaterialLibrary.ts yellowCurbMat (same physical probe, visibility, wireframe and disposal path as ordinary curb). tests/civil-corridor-integration.ts exercises actual archive and exact neutral geometry equality; scripts/validateGeometry.mjs runs it. Version invalidates existing chunkResidencyPlan.ts signature. No new L1/L2 data or support mutation. Full map regeneration and existing oversized builder/manager decomposition remain outstanding.

### v0.1.85 inferred sidewalk components

[inferredSidewalkFragments.ts](../../../../src/planet/inferredSidewalkFragments.ts) imports roadCrossingIntervals.ts, roadMiterSection.ts, corridorObstacleIndex.ts, northFrontLanding.ts, albertStreetEvidence.ts and corridor types. chunkCorridorTopology.ts invokes after final cuts before drainCoverPlan.ts; mutates existing sidewalk break arrays consumed by chunkRoadBuilder.ts/roadSidewalkSpans.ts and drainPavementCoverage.ts. Optional diagnostic records in ResolvedChunkCorridor, no persisted state; chunkResidencyPlan.ts serializes changed roads. tests/inferred-sidewalk-fragments.ts -> validateGeometry.mjs. Existing oversized topology debt and complete generated inventory outstanding.

### v0.1.86 curb finish policy

worldRegistryTypes.ts optional CurbFinishEvidence/CurbFinishTarget -> [curbFinishPolicy.ts](../../../../src/world/curbFinishPolicy.ts) (belcanCarriagewayEvidence.ts, belcanMedianFinishEvidence.ts, albertStreetEvidence.ts, type-only MedianStripSpec) -> chunkRoadBuilder.ts (sidePaint callback to roadSidewalkSpans.ts -> curbEdgePaint.ts; median batch selection -> chunkMedianGeometry.ts) and chunkRoundaboutBuilder.ts (existing outer lip batch, yellow included in islandSupportTriangles). Existing worldMaterialLibrary.ts / narcoChunk3dManager.ts neutral/red/yellow GPU ownership unchanged. tests/curb-finish-policy.ts -> validateGeometry.mjs. Existing chunk signatures include raw road record. No acquisition change; generated full inventory outstanding.

### v0.1.87 widening divider topology

[medianWideningPolicy.ts](../../../../src/planet/medianWideningPolicy.ts) -> medianPairPolicy.ts, consumer chunkCorridorTypes.ts; selects exact adjoining same-pair source station candidates with finite projected width. MedianStripSpec.wideningDivider -> medianEndCaps.ts terminal rounding, existing medianVehicleOpenings.ts/channelCorridorConflicts.ts and chunkMedianGeometry.ts still own clipping and physical emission. tests/widening-dividers.ts -> validateGeometry.mjs. No new persistent assets; existing oversized types/resolver file and generated dependency inventory outstanding.

### v0.1.88 paired median edge fitting

[medianPairedEdgeFit.ts](../../../../src/planet/medianPairedEdgeFit.ts) consumes medianRoadFootprint.ts overlap polygon/road identity and medianTaperProfile.ts; medianVehicleOpenings.ts calls with actual anchor metric from chunkCorridorTopology.ts, then performs existing full-width cuts. Same MedianStripSpec drives medianEndCaps.ts, chunkMedianGeometry.ts, occupancy and support. tests/paired-median-edge-fit.ts -> validateGeometry.mjs. Full dependency inventory and existing oversized topology refactor remain outstanding.

### v0.1.89 median source-way seams

[medianWayContinuation.ts](../../../../src/planet/medianWayContinuation.ts) consumes JunctionNodeInfo.continuation (roadContinuationNodes.ts) and MedianStation type. medianEndCaps.ts indexes exact owner stations and verifies opposing-way changes before medianStationJoin.ts fits the shared section. chunkCorridorTopology.ts supplies junctions. Both concrete and turf use unchanged shared section emitter; medianVehicleOpenings.ts fixes candidate set. tests/median-way-continuation.ts -> validateGeometry.mjs. Full generated inventory outstanding.

### v0.1.90 constructive complex divider polygons

[medianPolygonPlan.ts](../../../../src/planet/medianPolygonPlan.ts) consumes medianRoadFootprint.ts (optional padded obstacle chart) and roundaboutApproachSidewalks.ts. medianVehicleOpenings.ts stores actual finite exclusion rings on corroborated widening MedianStripSpec; medianEndCaps.ts constructs the existing joined top then delegates to [medianPolygonMesh.ts](../../../../src/planet/medianPolygonMesh.ts), finitePolygonDifference.ts and [polygonResidualBoundary.ts](../../../../src/planet/polygonResidualBoundary.ts). chunkMedianGeometry.ts registers residual support triangles and existing curb/turf finish routing. chunkResidencyPlan.ts includes specs in signature; sidewalkCornerPlan.ts retains conservative bounds. tests/complex-divider-polygons.ts -> validateGeometry.mjs. No new dependency packages or persisted source assets; full generated inventory outstanding.

### v0.1.91 polygon residual hardening

finitePolygonDifference.ts exports cleanPolygonRing and avoids zero-length edges/disjoint subdivision; medianPolygonMesh.ts uses existing Three.js ShapeUtils/Vector2 to triangulate the actual simple outline. medianEndCaps.ts supplies the ring (not a presumed center); complex-divider-polygons.ts independently checks 11m² residual area, hole exclusion and duplicate clip behavior. Full dependency inventory outstanding.

### v0.1.92 bounded complex polygon audit

[medianPolygonBudget.ts](../../../../src/planet/medianPolygonBudget.ts) depends on finitePolygonDifference.ts; consumer medianPolygonMesh.ts. Typed overflow handled atomically by chunkMedianGeometry.ts with [medianPolygonFallback.ts](../../../../src/planet/medianPolygonFallback.ts) (medianTaperProfile.ts, roadCrossingIntervals.ts, corridor types). medianPolygonPlan.ts caps stored obstacles; medianVehicleOpenings.ts expands relevant road query, polygonResidualBoundary.ts sweeps active edge intervals. tests/complex-divider-polygons.ts covers repeated/disjoint clips, overflow and safe fallback. Full generated inventory outstanding.

### v0.1.93 polygon support precision

pedestrianDeckSupport.ts (pure geographic barycentric query, consumers worldCollisionSystem.ts/buildingRoofSupport.ts/buildingSlabCollision.ts) now rejects numerically singular determinants relative to their operands, not fixed area. medianPolygonMesh.ts projects Float32 top vertices into the existing roadSurfaceTriangles.ts contract; collapsed triangles are not registered. tests/complex-divider-polygons.ts adds small and collapsed controls; civil-corridor-integration.ts remains unchanged. Full inventory regeneration outstanding.

### v0.1.94 ordinary divider polygons

[medianPolygonEligibility.ts](../../../../src/planet/medianPolygonEligibility.ts) consumes medianRoadFootprint.ts and corridor types; medianVehicleOpenings.ts uses cheap query admission and preserves bounded edge fit first. medianPolygonPlan.ts uses side-only checks and untapered centerline normals, retains widening path. Existing medianEndCaps.ts / medianPolygonMesh.ts / chunkMedianGeometry.ts emit concrete, turf and support unchanged. tests/ordinary-divider-polygons.ts -> validateGeometry.mjs. Full generated inventory outstanding.

### v0.1.95 directed median owner seams

medianEndCaps.ts `markExposedMedianEnds` indexes source station coordinates in addition to owner station identity. medianWayContinuation.ts `medianContinuationVerifier` checks exact directed owner road end/start continuation, then existing opposing-way seam when IDs change. medianStationJoin.ts `planMedianStationJoin` accepts verified owner changes only with matching side, grade and finite cross-section. Consumer chunkCorridorTopology.ts passes actual normalized junctions; chunkMedianGeometry.ts consumes shared join objects for both material layers and support. tests/median-owner-continuation.ts -> scripts/validateGeometry.mjs. Full generated inventory remains outstanding.

### v0.1.96 shared roundabout core and paired-paint ownership

- roundaboutCurvePlan.ts exposes hasRoundaboutIdentity, isCompactPavedLoop and ownsRoundaboutCore. Inputs: immutable NarcoRoad and local vertices; consumers chunkRoundaboutBuilder.ts (classification), chunkRoadBuilder.ts and roundaboutApproachTop.ts (exact same-grade pavement), medianRoadFootprint.ts (same emitted approach footprint), chunkCorridorTypes.ts (approach median admission), medianPolygonPlan.ts/medianVehicleOpenings.ts (solid core exclusion), roundaboutApproachSidewalks.ts (finite exterior recovery). No persistence or surveyed geometry claim.
- roundaboutSurface.ts uses one nondegenerate upward triangle per compact sector and the exact geographic support projector. chunkRoadBuilder.ts omits raised island/monument/vegetation metadata for compact paved cores; chunkCorridorTopology.ts does not relocate compact approach endpoints. Normal circular ring behavior retained.
- roundaboutApproachTop.ts clips its convex core obstacle to the local affine 8cm grade band, then existing finitePolygonDifference.ts subtracts only compatible road area. Ordinary road visual and medianRoadFootprint.ts obstacle queries use the same predicate. Grade-separated portions remain.
- chunkCorridorTypes.ts owns transient pairedCarriagewayIntervals on resolved corridors; roadMarkingPolicy.ts opposingCenterlineSpans uses roadCrossingIntervals.ts complement; chunkRoadBuilder.ts passes finite windows to existing chunkRoadMarkings.ts/roadDashIntervals.ts. No lane count or survey inferred.
- tests/compact-roundabout-ownership.ts and tests/paired-carriageway-paint.ts -> scripts/validateGeometry.mjs. Full generated inventory and existing oversized topology/builder decomposition outstanding.

### v0.1.97 multi-way roundabout ownership

- roundaboutSourceAssembly.ts consumes immutable resolved source vertices/road metadata, roundaboutCurvePlan.ts and corridor/builder types; produces closed directed ring membership and fitted circle for chunkCorridorTopology.ts only.
- chunkCorridorTopology.ts skips tangent fillets on explicit named ring arcs, assembles before single-way detection and associates all original source IDs with one RoundaboutEnvelope.sourceRoadIds/roadId. chunkRoundaboutBuilder.ts rejects open named arcs. chunkRoadBuilder.ts and medianRoadFootprint.ts emit only the leader for assembled rings, retaining exact source identities for other topology consumers. roadMarkingPolicy.ts rejects unsupported opposing paint on named arcs.
- tests/split-roundabout-ownership.ts registered in scripts/validateGeometry.mjs; actual Therese Felix archive and independent mesh/support probes, negative closure/ambiguity and deterministic order. No cross-chunk assembly or survey. Full generated dependency inventory remains outstanding.

### v0.1.98 finite continuity and spatial pairing
- src/planet/medianSegmentIndex.ts -> chunkCorridorTypes.ts: exact inclusive finite AABB query, stable segment order, bounded cells and finite fallback. No grade/width/ownership changes.
- medianPairPolicy.ts and medianWideningPolicy.ts -> chunkCorridorTypes.ts: optional finite overlap minimum; source candidate metadata tinyContinuity -> medianVehicleOpenings.ts -> medianSpanLengthPolicy.ts -> medianEndCaps.ts final join graph -> chunkMedianGeometry.ts. Micro candidates require both seams; dropped neighbors invalidate shared joins. Existing public defaults retained.
- medianPolygonPlan.ts consumes medianPolygonEligibility.ts, roundaboutCurvePlan.ts, medianRoadFootprint.ts; medianVehicleOpenings.ts queries ordinary core residual after bounded fit; same clip and grade constraints, existing geometry and support emitter/budget. Tests median-continuity-bounds.ts and compact-roundabout-ownership.ts -> validateGeometry.mjs. No complete polygon union or full semantic inventory regeneration.

### v0.1.99 median material seams and obstacle index

`chunkCorridorTypes.ts` MedianStripSpec carries reciprocal `startTurfJoin`/`endTurfJoin`; `medianEndCaps.ts` computes them from the final surviving join owners and actual endpoint widths, consumes them in `emitRoundedMedian`; `medianTaperProfile.ts` clears on newly cut turf ends. `chunkMedianGeometry.ts` remains caller with exact support. `medianFootprintIndex.ts` consumes RoadTopFootprint type from `medianRoadFootprint.ts`, is used by `medianVehicleOpenings.ts` and returns exact ordered AABB matches; 256-cell ceiling per insertion/query, oversized finite fallback. `tests/median-turf-seams.ts`, `tests/median-footprint-index.ts` -> `scripts/validateGeometry.mjs`. Full generated inventory not regenerated.


### v0.1.100 civil clearance and partition mapping
chunkCorridorTopology -> roadBuildingWidthFit -> buildingFootprintConflictIndex / roadDimensionPolicy / roundaboutCurvePlan / chunkCorridorTypes (coordinate key); topology shares query with buildingSidewalkClearance -> roadMiterSection / roadCrossingIntervals / northFrontLanding / albertStreetEvidence; finite cuts flow to chunkRoadBuilder and drain cover consumers. ResolvedChunkCorridor exposes optional buildingRoadWidthDecisions and buildingSidewalkCuts. chunkCorridorTypes -> medianWideningPolicy -> medianPairPolicy; -> medianCandidatePartition -> widening candidate type; final medianEndCaps -> chunkMedianGeometry. chunkRoadBuilder -> junctionSurfacePolicy -> roadSurfaceAppearance, roadMarkingPolicy and junctionGapGeometry; emitted medians enter finite residual junction index. roadDimensionPolicy -> boulevardCrossingWidthEvidence. finiteBoundsIndex <- medianFootprintIndex, roadPathOwnership, sidewalkCrossingTopology, junctionGapGeometry. Topology delegates sidewalk crossing ownership to sidewalkCrossingTopology. Regression suites: tests/median-station-partition.ts, civil-bounded-index.ts, building-corridor-clearance.ts, civil-finish-paint.ts; scripts/validateGeometry.mjs. Manual affected dependency mapping; full generated inventory not regenerated.


### v0.1.101 production divider-area replacement (2026-12-01)

Owner rejected repeated/new median splits after v0.1.100. Recording 216.5s inspected at ten-second intervals; repeated cap/fragment pattern near roundabouts and recurring browser stall visible. Exact prior Cloudflare 9eae5199-3969-434e-8ef2-015575f5f569 100/100, 5382 records zero failures. Replaced live chunkRoadBuilder.ts per-strip emitMedianGeometry call with dividerAreaMesh.ts -> dividerAreaPlan.ts; raw dry/measured-filtered dividerCandidates from chunkCorridorTopology.ts and chunkCorridorTypes.ts. Planner consumes medianRoadFootprint.ts, medianFootprintIndex.ts, medianTaperProfile.ts, finitePolygonDifference.ts, medianPolygonBudget.ts, finiteBoundsIndex.ts, roundaboutCurvePlan.ts, polygonResidualBoundary.ts; emitter uses exact Float32 roadSurfaceTriangles.ts and material buffers. Union before exterior curb/turf inset; no old rounded emitter fallback. Legacy clipped/capped diagnostics and regression fixtures intentionally retained; full removal requires migrating diagnostic consumers and historical tests. New tests/divider-area-reconstruction.ts registered in validateGeometry.mjs; independent union area, perimeter and mesh/support, actual archive diagnostics, crossing and separate grade controls. No source gaps filled without evidence; no cross-chunk union, surveyed completeness or runtime acceptance. Budget failure explicitly aborts plan rather than generating split fallback; new runtime cost not measured. Full dependency inventory regeneration outstanding; Cloudflare/owner pending.


### v0.1.102 active production dependency map (supersedes legacy median paths)

- chunkCorridorTopology.ts -> dividerEdgeCells.ts -> dividerRoadEdges.ts (roadMiterSection.ts, archivedBelcanCarriageway), dividerCellContinuity.ts, finiteBoundsIndex.ts, roundaboutCurvePlan.ts. Both roadway paint and inner sidewalk arrays are assigned by applyDividerEdgeOwnership; no old source-strip inference in topology.
- chunkRoadBuilder.ts -> dividerAreaMesh.ts -> dividerAreaPlan.ts -> dividerFaceContact.ts (actual convex grade contact), medianRoadFootprint.ts (zero-width tips and no defining-edge reserve), medianPolygonBudget.ts, finiteBoundsIndex.ts, polygonResidualBoundary.ts. chunkRoadBuilder.ts -> dividerPhysicalExclusions.ts (waterway/measurement types, ShapeUtils, finite polygon bounds). Exact support from roadSurfaceTriangles.ts. corner/residency consumers read dividerCandidates.
- roadContinuationNodes.ts -> archivedBelcanCarriageway, exact Freetown alias only with existing continuation geometry gates. New tests/divider-road-edge-reconstruction.ts -> actual road footprints and production mesh/support; civil-corridor-integration uses exact production area material routing and independent ray/support checks. scripts/validateGeometry.mjs registers both.
- Removed src/planet/chunkMedianGeometry.ts, removed source resolveDualCarriagewayMedians implementation and runtime cap/cut imports. tests/legacy/legacyMedianGeometry.ts, legacyMedianPairing.ts, legacyCorridorTopology.ts retain historical regression only; existing legacy utility modules and metadata types remain, no runtime fallback. Affected dependency mapping updated; full generated inventories not regenerated, no claim of complete graph.

### v0.1.103

medianPolygonBudget.ts -> cleanPolygonRing/signedPolygonArea before bounds creation; dividerAreaPlan.ts accepts short positive material spans; dividerEdgeCells.ts -> archivedBelcanOpposingPair (exact archived identities, measured-ring bound and opposite station direction). Existing independent road-edge and area suites unchanged in expectations, new degenerate input checks. Full generated inventory still outstanding.

### v0.1.104 production material ownership

- dividerAreaPlan.ts -> dividerAreaComponents.ts -> finiteBoundsIndex.ts, dividerFaceContact.ts, finitePolygonDifference.ts and caller MedianPolygonBudget. Shared actual positive-length contact/grade groups drive both exterior edge cancellation and component-level landscape selection. Removes production medianTurfSpan import/call; legacy tests keep their historical width helper. dividerAreaMesh.ts consumes unchanged output contract. tests/divider-area-reconstruction.ts adds wide/narrow/wide and separate narrow fixtures; tests/divider-road-edge-reconstruction.ts adds independently densified actual pavement-triangle station diagnostics. Full generated inventory outstanding.

### v0.1.105 through-road junction sections

roadContinuationNodes.ts -> JunctionNodeInfo.throughSection (unique same-identity through pair at real multi-leg junction; count unchanged); roadMiterSection.ts -> roadSharedSection(node,roadId) -> roadMiterSection, chunkRoadBuilder.ts, medianRoadFootprint.ts; dividerRoadEdges.ts consumes roadMiterSection so input boundaries agree. tests/curved-road-continuation.ts and tests/divider-road-edge-reconstruction.ts cover exact source junction, both orientations, fixed failed ray and ambiguous control. Full generated inventory outstanding.


### v0.1.106 shared physical endpoint overhang

roadMiterSection.ts exports roadEndpointOverhang; consumers chunkRoadBuilder.ts, medianRoadFootprint.ts, dividerRoadEdges.ts. DividerEdge.sourceS0/sourceS1 retain unextended stations for dividerEdgeCells.ts ownership fractions. tests/divider-road-edge-reconstruction.ts additionally consumes actual chunkRoadBuilder.ts mesh/support for second exact Freetown witness and terminal positive/negative probes. Full generated inventory outstanding.


### v0.1.107 actual candidate connectivity and cross-way pedestrian seam

- dividerCellContinuity.ts replaces endpoint-only sweep with FiniteBoundsIndex and dividerFaceContact.ts convex witnesses; dividerEdgeCells.ts remains consumer and now intersects both unextended source spans for paint/sidewalk ownership. No new runtime fallback.
- sidewalkCrossingTopology.ts uses JunctionNodeInfo.throughSection for verified pair-only seam exemption. throughSidewalkContinuity.ts exports uncutSharedEndpointSide; chunkRoadBuilder.ts consumes it with one corridor road map; tests/junction-gap-surfaces.ts adds both source orientations, old ray and branch assertions retained. Full generated inventory outstanding.


### v0.1.108 active corridor cache and physical exclusions
- narcoChunk3dManager.ts -> residentCorridorCache.ts -> chunkCorridorTopology.ts, localWgs84Metric.ts, constructionElevationTrace.ts and constructionElevationMemo.ts. Active source identity/elevation trace cache; mesh lifecycle remains manager-owned. Tests construction-elevation-dependencies.ts.
- chunkRoadBuilder.ts -> dividerPhysicalExclusions.ts -> resolveAlbertFrontage, source building types, actual drainCover metadata. Finite source building triangles and uncovered drain polygons subtract from divider plan. Tests divider-road-edge-reconstruction.ts. Manager turf mesh participates in actual visible-surface ray probes. Full generated source inventory not regenerated.


### v0.1.109 live civil surface ownership
- chunkRoadBuilder.ts uses dividerPhysicalExclusions.ts to build finite corrected ground building polygons once per construction. civilPavementClip.ts uses indexed finite polygons and bounded residual triangles for ordinary road mesh/support and medianRoadFootprint.ts; roadPaintDrape.ts consumes actual residual triangles. Junction fan excludes the same polygons. dividerAreaMesh.ts plans all local candidates before face/exterior emission ownership filtering; tests divider-area-reconstruction.ts. roadMiterSection.ts receives landing context from road/footprint/divider edge consumers. Tests building-corridor-clearance.ts. Full generated inventory outstanding.


### v0.1.110 global corridor dimensions and canonical pavement interfaces
- chunkCorridorTopology.ts -> pairedCarriagewayDimensions.ts -> finiteBoundsIndex.ts, roundaboutCurvePlan.ts; finite source overlap corroborates provisional narrow carriageway estimates. createBuildingCorridorClearance accepts paired ID context -> resolveRoadDimensions; source records unchanged. tests/road-width-defaults.ts exercises synthetic positive/negative cases and archive evidence. roadBoundaryPlan.ts -> roadMiterSection.ts and corridor/landing types; consumers chunkRoadBuilder.ts, medianRoadFootprint.ts, dividerRoadEdges.ts. Canonical ordinary pavement quads and sections, not shared curvilinear alignment. tests/divider-area-reconstruction.ts distinguishes actual exterior shoulders from false transverse internal walls. Full generated inventory outstanding.


### v0.1.111 spatial divider charts and source subdivision evidence
- dividerRoadEdges.ts removes facingRoadEdges, exports roadBoundaryChords/projectDividerEdge/pairStationAxis; dividerEdgeCells.ts indexes all physical chords, projects only spatially eligible pairs. dividerCellContinuity.ts -> medianPolygonBudget.ts polygonBounds, world-space contact and per-cell affine grade. tests/divider-road-edge-reconstruction.ts turning-leg witness. PairedCarriagewayDimensions.ts aggregates directly corroborated narrow width across unique compatible endpoints; chunkCorridorTopology.ts -> ResolvedRoadCorridor.pairedSinglePassage -> chunkRoadBuilder.ts marking branch; roadDimensionPolicy.ts explicit direction/lane width precedence, roadMarkingPolicy.ts global narrow uncertain paint rule. tests/road-width-defaults.ts. Full generated map still not regenerated.


### v0.1.112 finite reservation ownership and grade interfaces
- dividerRoadEdges.ts admits named ground vehicle roads regardless of major classification. dividerEdgeCells.ts -> dividerSideOwnership.ts -> finite source intervals; chunkCorridorTopology.ts applies combined side claims before roundaboutApproachSidewalks.ts; legacy centerline median pairing removed from restoration. dividerAreaPlan.ts -> dividerCoreExclusion.ts for local grade clipping; roundaboutCurvePlan.ts owns admitted unnamed closed circular cores. dividerGradeWeld.ts supplies actual contact grade compatibility, finite shared-boundary subdivisions and height field to dividerAreaComponents.ts/dividerAreaPlan.ts/dividerAreaMesh.ts. Tests civil-corridor-integration.ts, road-width-defaults.ts, divider-area-reconstruction.ts, roundabout-curves.ts. Full generated inventory remains outstanding.

## v0.1.118-alpha corridor checkpoint — scoped dependency delta

See [consolidated repair record](consolidated-repair-working.md) for source ownership, test registration and status. This is a verified affected-path delta, not a regenerated repository-wide AST map.

- `roadSidewalkSpans.ts` → `finiteSidewalkVehicleCut.ts` (shared eligibility) and `finiteSidewalkPolygonMesh.ts` (finite residual); `finite-sidewalk-polygon-mesh.ts` imports `sidewalk-ground-clearance.ts`.
- `dividerEdgeCells.ts` → `dividerSideOwnership.ts` → `dividerRoadEdges.ts`; `paired-carriageway-paint.ts` imports `divider-local-grade-claims.ts`.
- `dividerAreaPlan.ts` → `dividerGradeWeld.ts`, `polygonResidualBoundary.ts`, `dividerAreaComponents.ts`, `dividerTurfPlan.ts`; turf plan → `dividerTurfBandOwnership.ts`, weld, components, polygon residual and budget helpers. `dividerAreaMesh.ts` → plan and new `dividerAreaLayerMesh.ts` → `meshQuadBuffer.ts`, finite bounds, weld and boundary matching. `divider-area-reconstruction.ts` imports the local weld, grade perimeter and turf band regression modules.
- `dividerEdgeCells.ts` → `dividerCellContinuity.ts`; `dividerAreaPlan.ts` consumes `medianRoadFootprint.ts` finite obstacle overlap; `divider-road-edge-reconstruction.ts` imports `divider-short-overlap.ts`. Existing legacy footprint consumers retain regression obligations.
- Full generated map is historical until rerun with the actual complete authored tree and AST parser. Do not infer complete reverse edges, runtime event relationships or governed LOC from this delta.


## R127 — enforced orientation execution contract

R127 reproduces an exact-sign contract violation under a non-nearest FP mode: R126 yields +1 instead of zero for two identical represented points under FE_TOWARDZERO. New `std::fegetround()` guard rejects all unsupported modes before orientation arithmetic and leaves caller mode unchanged. New regression fails R126, passes R127; all 15 native configurations PASS, 407,304 rational oracle checks with zero mismatches, 3 rounding-mode controls per orientation configuration. Source-only 9 geometry + 3 units, world 5382/5382, release consistency, precision negative controls and synthetic recovery PASS. Strict precision FAIL; full locked R127 web/strict test/browser/GPU/actor gates NOT RUN. No geometry, assets, dependencies, version or deployment changes. Exact R122 GitHub/Cloudflare baseline verified. [Current handoff](continuation-state.md).

[Complete R127 register](milestone-1-master-repair-register-r127.txt).


## R129 — anchored corridor source evidence

R129 adds bounded anchored station reconciliation and a reproducible legacy source-field census. Production evidence, cross-feature ownership and persistent native construction remain outstanding; current validation and closure criteria are in [R129 source readiness and admission contract](corridor-source-readiness.md) · [Complete R129 register](milestone-1-master-repair-register-r129.txt) · [Current handoff](continuation-state.md).


## R130 — retained native source recovery

R130 fixes source-audit input admission, recovers exact historical catalogue manifest bytes, and inventories 634 retained native road IDs. Full original PBF/catalogue access remains blocked; no surveyed corridor or live gameplay claim. See [R130 source recovery](retained-corridor-evidence.md) for source identity, manual dependencies, fresh tests and closure gates.


## R132 — shared native road metadata admission

R132 literal edges: belizeOsmExtractor, nativeSourceCatalogue, validateNativeSourceCatalogue and verifyRetainedRoadWidths -> roadRecordSemantics -> roadSemantics and roadWidthDefaults. Python auditRetainedCorridorEvidence invokes verifier via Node subprocess, not a static import; see [manual cross-language map](r132-road-semantics-audit.md).


## R133 — canonical source admission and preservation

R133 reproduces R132 accepting rehashed NDJSON with conflicting duplicate bridge keys. Replace all schema-1 catalogue read boundaries with fatal UTF-8/canonical JSON and LF row admission; manifest, membership, overview/search and NDJSON all validated. Synthetic PBF round trips and malformed controls PASS; 634 retained roads and 97-pack census replay exactly. New 20-record source registry: 5 repository bytes verified, 15 blocked, no invented backup links. Fresh 21/21 native configurations, 407,304 orientation checks, 10 source-only geometry fixtures, manifest recovery, 14 Python audit methods, world 5,382/5,382 and release PASS. Strict precision FAIL; original-source bytes BLOCKED, locked app/browser/GPU/actor/owner NOT RUN. No permanent world/runtime/dependency/release changes or phase advancement.

[Audit](r133-catalogue-audit.md) · [Source registry and owner recovery policy](source-registry.md) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r133.txt).

## R134 — current source identity continuation

catalogueArtifactBytes -> node fs/crypto + sourceArchiveSnapshot; catalogueJson and validateNativeSourceCatalogue -> catalogueArtifactBytes. Python audit -> deque and strict sourceEvidenceJson; test_source_registry -> audit. See static map and audit for consumer links.

[Audit](r134-source-identity-audit.md) · [Current handoff](continuation-state.md) · [Complete register](milestone-1-master-repair-register-r134.txt).


## R135 — spatial source membership

catalogueSpatialMembership.mjs imports sourceArchive.mjs, civilSourceCoverage.mjs, civilRelationEvidence.mjs, siteSourceEvidence.mjs; consumed by belizeOsmExtractor.mjs, nativeSourceCatalogue.mjs, validateNativeSourceCatalogue.mjs. Regression tests/osm-pbf-extraction.mjs. See [audit and contracts](r135-spatial-membership-audit.md), [evidence](r135-spatial-membership-evidence.txt), [current handoff](continuation-state.md).


## R136 — represented native terrain axes

`native/terrain64/grid.cpp` includes `gridAxis.hpp`; `surface.cpp` uses `Grid::coordinates` and `Grid::at`; `tests/native/terrain64_test.cpp` through `scripts/testTerrain64.py` verifies the real codec, grid, patch and support. See regenerated static map and audit for exact paths.

[Audit](r136-terrain-axis-audit.md) · [Evidence](r136-terrain-axis-evidence.txt) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r136.txt).


## R137 — scoped continuation

New stdlib-only math64/roundingMode.hpp depends on <cfenv>/<stdexcept>; consumers grid.cpp, surface.cpp, wgs84.cpp. No new package or lockfile changes. [Audit](r137-terrain-rounding-audit.md) · [Evidence](r137-terrain-rounding-evidence.txt) · [Complete register](milestone-1-master-repair-register-r137.txt).


## R138 — scoped continuation

No new dependency. Native C++20 cfenv, bit and stream primitives, existing compilers and sanitizer. testRenderer64.py links packet/render/triangleIndex/support for independent role round-trip fixture. Existing JS lock unchanged.

[Audit](r138-spatial-role-audit.md) · [Evidence](r138-spatial-role-evidence.txt) · [Full register](milestone-1-master-repair-register-r138.txt).


## R139 — resident geometry and diagnostic frame shape

No new external package. residentGeometry uses stdlib map/shared_ptr and native TriangleIndex; renderer test driver links it explicitly. [Audit](r139-residency-audit.md) · [Evidence](r139-residency-evidence.txt) · [Full register](milestone-1-master-repair-register-r139.txt).
