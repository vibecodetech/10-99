# R211 ownership and runtime edges

[Inventory](generated-file-map.md) · [Audit and ADR](r211-release-audit.md) · [Register](milestone-1-master-repair-register-r211.txt)

- [earthSceneScript](../../../../src/planet/earthSceneScript.ts) — prepareSpawn → optional prepareAssets on spawnPreparation → localEnvironment.prepareArchitecture → narcoChunk3dManager. The original destination and generation remain authoritative.
- [architectureStream](../../../../src/planet/architectureStream.ts) — prepare stages a destination. resolve selects active packets on claim and schedules movement updates. clear terminates outstanding work. Worker errors, cancellation, timeout and late delivery cannot directly mutate the scene.
- [architectureDemand](../../../../src/planet/architectureDemand.ts) — demandCell and detailMask select overlapping footprint bounds for stream and offline bake.
- [architecture.worker](../../../../src/planet/architecture.worker.ts) — Module worker via new URL from architectureStream. ArchitectureJob in, ArchitectureResult and transferable buffers or error out.
- [architectureBake](../../../../src/planet/architectureBake.ts) — Replays elevation and hydrology snapshots, merges resident context, checks local store and optional static catalog then builds missing chunks.
- [architectureArchive](../../../../src/planet/architectureArchive.ts) — Static checksum and frame boundary. Reads architectureCatalog and public/architecture parts produced by scripts/bakeArchitecture.ts.
- [architectureStore](../../../../src/planet/architectureStore.ts) — Browser persistence and packet integrity. Worker owns connection lifetime.
- [architectureAsset](../../../../src/planet/architectureAsset.ts) — Detached channel arrays and physical records pass from builder to chunkGpuCandidate.
- [chunkBuildingBuilder](../../../../src/planet/chunkBuildingBuilder.ts) — buildingConstructionPolicy distinguishes deferred detail. The builder owns shells and near detail.
- [chunkGpuCandidate](../../../../src/planet/chunkGpuCandidate.ts) — Rehydrates or builds, projects and hands off to narcoChunk3dManager for collision and scene publication.

[narcoHydrology](../../../../src/world/narcoHydrology.ts) uses [candidate windows](../../../../src/world/hydrologyCandidateWindow.ts) and [metric bounds](../../../../src/world/hydrologySegmentMetric.ts). [Elevation grid](../../../../src/world/narcoElevationGrid.ts) and water journal feed the worker. [Offline publisher](../../../../scripts/bakeArchitecture.ts) → [catalog](../../../../src/planet/architectureCatalog.ts) and [archive](../../../../public/architecture). [Geometry runner](../../../../scripts/validateGeometry.mjs) → [stream and archive tests](../../../../tests/architecture-stream.ts) and [window parity](../../../../tests/hydrology-candidate-window.ts).
