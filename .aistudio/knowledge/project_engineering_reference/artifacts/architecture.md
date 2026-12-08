# Software and world architecture

**Current checkpoint:** [R142 continuation state](continuation-state.md) controls current status, open gates, source authority and next-task order. Earlier dated evidence is historical; do not treat prior validation as fresh R142 evidence.

## R142 — scoped update

Resident owner enforces nonempty replacement, with separate explicit removals. [Audit](r142-release-audit.md) · [Evidence](r142-release-evidence.txt).

## R141 — current scoped update

L2 asset digest verification separated from structural geometry and L3 revision ownership; trusted expected identities supplied by caller; manifest trust and durable publication are separate unresolved gates. [Audit and tests](r141-asset-admission-audit.md).

## R140 — current scoped update

Experimental native L2 chunk codec and L3 preparation use separate ownership boundaries; stable owner lifetime prevents revision reset. No source acquisition, provenance authentication or permanent asset migration claimed. [Audit](r140-chunk-audit.md) · [Evidence](r140-chunk-evidence.txt) · [Full register](milestone-1-master-repair-register-r140.txt).

## R116 — current scope

R116 moves the reference BVH to `native/spatial64/triangleIndex` (renderer Scene aliases it); `physics64/support` uses the same binary64 faces and depth with optional geometric normal. [Native physical contract](native-physical64.md). No native actor simulation, collision residency, GPU or gameplay publication. Construction-time asset batches stage/rollback handled failures; runtime transaction contracts unchanged.

## R115 — current native terrain integration

R115 adds `native/math64/vec3.hpp` as renderer-independent vector math; `native/geodesy64/wgs84.{hpp,cpp}` owns binary64 WGS84 forward projection, `native/terrain64/grid.{hpp,cpp}` strictly decodes NARE v3 and `surface.{hpp,cpp}` constructs bounded ECEF patches through a required external datum transform. The returned triangles feed the existing immutable native visibility Scene. Native terrain residency, physical collision, GPU/window/gameplay and scientific source admission remain planned; source sampling and mesh ray visibility are distinct. See [native terrain contract](native-terrain64.md).

## R114 — current native binary64 migration contract

Separate canonical binary64 data/construction and simulation from native render presentation. R113/R114 implement headless reference scene, BVH, ray visibility, camera and lossless packets; R114 repairs shared-edge visibility and admits NARE v3 storage. Native scene adapter, collision publication, GPU compute, windows/input/audio/XR and display remain planned. The browser architecture diagrams below describe legacy implementation, not the target renderer. Read [native renderer ADR](native-renderer64.md), [precision audit](numeric-precision-audit.md), [terrain storage](native-terrain64.md) and [controlling roadmap](physical-world-roadmap.md). Earlier revision-specific evidence below remains historical; it does not describe a compliant native game.

[Knowledge hub](../README.md) · [Core dependencies](core-dependencies.md) · [Gameplay](gameplay.md)

Current source: browser TypeScript/Three.js/XR Blocks runtime, WGS84/ECEF/floating origin, packaged geographical world, IndexedDB, bounded runtime cache, mesh builders, analytical collision and diagnostics. No separate authoritative multiplayer server or server database is verified in this source tree.

## Runtime responsibility view (system-level, not a direct import graph)

```mermaid
flowchart TD
  I[Bootstrap] --> G[Runtime network guard]
  I --> R[World repository initialization]
  I --> E[Earth scene orchestration]
  E --> P[Geospatial pipeline and floating origin]
  E --> L[Local environment]
  E --> T[Terrain quadtree]
  E --> C[Character and fixed-step clock]
  E --> H[HUD and developer tools]
  R --> S[IndexedDB and storage]
  R --> A[Integrity, elevation, hydrology, search]
  L --> M[Chunk 3D manager]
  M --> B[Road, bridge, building, landmark and prop geometry]
  M --> W[World collision system]
  C --> W
```

## Geographical data lifecycle

```mermaid
flowchart LR
  X[External construction sources] --> A[Acquire and archive]
  A --> B[Process and reconstruct]
  B --> C[Validate and persist packages]
  C --> D[Project controlled streaming]
  D --> E[IndexedDB persistent cache]
  E --> F[Bounded RAM residency]
  F --> G[GPU meshes and collision registration]
  G --> H[Player and developer diagnostics]
```

Runtime eviction must not delete persisted data. Layer 1 source/research, Layer 2 constructed world and Layer 3 runtime residency are distinct.

## Proposed backend responsibility view — PLANNED / NOT VERIFIED

```mermaid
flowchart TD
  Client[Game client] --> Gateway[Authenticated gateway]
  Gateway --> Sim[Authoritative simulation]
  Sim --> Store[Persistent world and player state]
  Sim --> Events[Replication and events]
  Events --> Client
  Dev[Developer and operations tools] --> Gateway
```

No server, protocol, database, gameplay economy, NPC or multiplayer implementation is claimed. Design decisions and schemas must be approved and recorded before treating them as architecture truth.


## Detailed ownership and subsystem navigation

| Subsystem | Owns / boundary | Evidence and map |
|---|---|---|
| Bootstrap | Renderer capability, startup and failure handling | [src/index.ts](../../../../src/index.ts); [root source](source_maps/src.md) |
| Scene orchestration | Mode transitions, spawn, frame ordering and subsystem coordination; review decomposition | [src/planet/earthSceneScript.ts](../../../../src/planet/earthSceneScript.ts); [planet map](source_maps/src_planet.md) |
| Geodesy | WGS84 conversion, tangent basis and origin transforms | [geodesy map](source_maps/src_geodesy.md), [physics](geodesy-physics.md) |
| Geospatial | Elevation, biome, embedded/global atlas and sampling | [geospatial map](source_maps/src_geospatial.md) |
| World storage | Manifest, data integrity, IDB, chunk addressing, RAM cache, search/hydrology | [world map](source_maps/src_world.md), [persistence](persistence.md) |
| Construction | Source archive, OSM decode/extract, elevation/rasters, world pack | [scripts map](source_maps/scripts.md), [reconstruction](world-reconstruction.md) |
| Chunk geometry | Resolved corridors, meshes, material lifecycle and physical registration | [planet map](source_maps/src_planet.md) |
| Collision | Analytical support/barrier/building queries and registration | [src/planet/worldCollisionSystem.ts](../../../../src/planet/worldCollisionSystem.ts) |
| Character | Input, movement, physics state, camera and rig | [character map](source_maps/src_character.md), [gameplay](gameplay.md) |
| Developer tools | Independent flight, measurement, diagnostics and verification | [dev map](source_maps/src_dev.md) |
| UI/audio | Presentation, HUD/map interaction and audio | [UI map](source_maps/src_ui.md), [audio map](source_maps/src_audio.md) |
| Server | No verified authoritative implementation | [proposed backend](backend.md) |

```mermaid
sequenceDiagram
  participant S as EarthSceneScript
  participant R as NarcoWorldRepo
  participant M as Chunk3dManager
  participant W as WorldCollisionSystem
  participant C as CharacterController
  S->>R: Hydrate destination neighborhood
  R-->>S: Available chunk data
  S->>M: Update active world environment
  M->>M: Resolve ownership and construct geometry
  M->>W: Register physical bundle
  S->>W: Query spawn support
  S->>C: Spawn at supported coordinate or fallback
  loop Playing, map closed
    S->>C: Fixed-duration update
    C->>W: Query support and horizontal resolution
    W-->>C: Surface and movement result
    S->>S: Update rendering and telemetry
  end
```
System-level responsibility flow; exact calls and intermediate LocalEnvironment layer require source-level inspection. Do not confuse this with a compiler-generated call graph. [Source inventory](source-inventory.md) contains actual lexical direct/reverse candidates.

## v0.1.12-alpha — residency/query ownership correction

[Repository](../../../../src/world/narcoWorldRepo.ts) separates renderer demand, explicit preload and read-only street inspection. Map/HUD inspection cannot alter active residency or trigger new IO. [Chunk GPU manager](../../../../src/planet/narcoChunk3dManager.ts) derives its revision from actual neighborhood/geometry and visibility transitions, not any unrelated repository notification; localEnvironment.ts and earthSceneScript.ts consume revision for patch rebuild, minimap and settling. Hidden manager deactivates child groups and collision and releases demand; canal, bridge, building and occupancy queries return empty while hidden; warm GPU assets retained, reentry reactivates existing compatible bundles. No change to 1:1 geometry, collision algorithms or data. Full GPU scheduling and frame timing remain unmeasured. See [persistence](persistence.md), [tests](../../../../tests/chunk-ram-cache.ts), CHANGELOG.md.

## R61 — interchangeable project-owned delivery adapters (research)
```mermaid
flowchart TD
  L2[Immutable RHE2/GUG1 packs] --> D[Reviewed descriptor and chunk hashes]
  D --> H[Exact HTTP 206 transport]
  D --> S[Manifest-addressed static 200 objects]
  H --> V[Shared authenticated range cache]
  S --> V
  V --> T[Async terrain and geoid samplers]
  T --> N[Shared ellipsoidal normalization]
  N -. pending integration .-> W[Production terrain authority]
```
Transport paths are explicit alternatives, not fallback; no external geographical APIs. Only local loopback transport tested. Cloudflare static limits motivate bounded objects; no infrastructure mutation or deployment. [R61 register](milestone-1-master-repair-register-r61.txt).


## R62 — shared geographical streaming resource admission (experimental)
```mermaid
flowchart TD
  A[Reviewed HTTP or local pack descriptor] --> R[Authenticated range reader]
  B[Explicitly shared session budget] --> R
  R --> C[Per-reader cache reservation]
  R --> O[Read output and borrowed-chunk lease]
  R --> Q[Bounded FIFO chunk queue]
  Q --> I[Aggregate active chunk and byte leases]
  I --> V[Transport and checksum verification]
  V --> C
  C --> N[Native terrain and geoid queries]
  N -. pending production wiring .-> W[World terrain authority]
```
`src/world/terrainStreamingBudget.ts` owns count and byte limits across admitted readers sharing one instance. `authenticatedTerrainRange.ts` reserves the maximum actual cache payload on admission, output plus a borrowed native chunk per active read, and twice each active chunk's byte extent through transport and verification. The range reader retains a closed reader's cache reservation until all pending chunks and reads settle. `httpAuthenticatedTerrainRange.ts` forwards the optional shared instance for both transport variants. Queue saturation explicitly rejects; queued cancellation removes work immediately, active cancellation keeps allocation until settlement. No cross-pack content deduplication, priority/preemption, pending manifest admission budget, GPU/scene memory, or global application wiring; caller-retained output and browser/crypto buffers outside these logical reservations. Both actual local HTTP modes passed 309 worldwide and 265 regional controls plus eight concurrent byte comparisons each. [R62 register](milestone-1-master-repair-register-r62.txt), [multi-pack regression](../../../../tests/terrain-streaming-budget.ts).

## R63 — pre-hash admission and locality-ordered normalization (experimental)
`terrainStreamingBudget.ts` now counts a pending descriptor admission as a reader plus an active read charged for the explicit descriptor snapshot. `authenticatedTerrainRange.ts` reserves before authentication, releases on all verification/factory failures and transfers synchronously to the cache lease without an intervening await. `httpAuthenticatedTerrainRange.ts` binds transport using the sole verified descriptor; eliminates the second digest. This supersedes R62's pending-manifest accounting gap. `nativeTerrainQueryBatch.ts` validates/captures all tuples once, orders by caller-defined locality and preserves original indices; `maskedTerrainQueryBatch.ts` keeps its native tile plan and public result shape. `asyncGeoidUndulationGrid.ts` groups by authenticated lower-corner chunk; `asyncEllipsoidalTerrainSampler.ts` uses an admitted source batch when available (sequential scalar fallback), preserves null/out-of-world coverage and batches only valid terrain's geoid requests. One bounded batch per sampler, no parallel fanout or new cache. Existing per-query limits and shared numerical contracts retained. No production session, cross-reader deduplication, priority, GPU or collision integration. [R63 register](milestone-1-master-repair-register-r63.txt).


## R64 — shared masked source ownership before async query publication
The verified range reader records actual budget identity in a private weak map. Cache reservation now precedes external transport factory invocation and rolls back on factory failure. Shared masked mosaic plan checks source contracts and overlap budget, then each sync/async caller compares every duplicate native node before exposing canonical ownership. Async mosaic reuses existing range/heightfield/geoid/budget infrastructure, supports scalar and bounded native-tile-ordered batches, no new cache. Caller owns range lifecycle; closed constituent invalidates the whole mosaic. No partial publication, session-wide automatic shutdown, production catalogue, renderer or collision integration. See [R64 register](milestone-1-master-repair-register-r64.txt).


## R65 — shared authenticated corner frontier
`asyncNativeTerrainBatch.ts` separates query dependency scheduling from range integrity, geographical layout and interpolation. Per query, only its first unresolved nonzero-weight corner is eligible; lowest ready chunk key is selected via a min-heap, and all ready corners in that key are processed sequentially. Single-pack `chunkIndex` exposes starting authenticated chunk; mosaic includes canonical owner ordinal and explicit no-owner key. Unaligned node bytes remain handled by the range reader. The frontier preserves original caller result positions, same-query null/error order and shared arithmetic; different queries may interleave, so earliest cross-query failure can differ. Logical transient query state O(n) for <=8192 queries/<=32768 corner visits; not part of payload accounting, no new geographical cache or unbounded parallel fanout. One batch counts as an active operation. Existing geoid locality unchanged. See [R65 register](milestone-1-master-repair-register-r65.txt).

### R66 — reviewed catalogue/session composition boundary (experimental)
The independently trusted catalogue SHA binds explicit immutable asset identities; catalogue parsing does not fetch or automatically choose geography. The release-stage verifier owns exact filesystem/byte verification only. Session composition owns selected range readers, descriptor retrieval under shared budget, metadata binding, same-product mosaic admission, geoid matching and lifetime closure. Existing readers retain numerical sampling and verified cache ownership. Production terrain authority still needs to own player-demand selection, priorities, region generation, mesh/collision and LOD; neither a successfully staged catalogue nor session admission grants gameplay authority. See world-reconstruction.md and R66 register.

## R67 — player-demand local terrain candidate integration (experimental)
`earthSceneScript.ts` supplies its actual playing focus to `localEnvironment.ts`; visible patch anchors/revisions select one bounded `PlayerTerrainPatchReview` demand. `microTerrainGrid.ts` owns the same 620 m square 64/128-segment topology, immutable chart inputs and colors as the former inline constructor. `nativeTerrainPatch.ts` builds candidate positions through `LocalTerrainFrame`, validating every coordinate before I/O, immutable coordinates, result snapshots, sequential <=8192-query batches, <=16641 vertices, 512-vertex cooperative CPU slices; publish only complete coverage. `playerTerrainPatchReview.ts` owns one worker, one latest pending request, cancellation/supersession, session lifetime and candidate buffer. On altitude/title/disposal suspend and close; failures explicit, no retry on identical failed demand, no stale publication. `terrainReviewSession.ts` admits explicit build configuration and independently trusted catalogue through bounded same-origin static HTTP, DTM-only ground selection and matching geoid; at most 8 terrain packs plus one geoid, shared 36 MiB cache reservation ceiling. `StreamingDiagnostics`/F2 show review status. Existing live `GeospatialPipeline`, infrastructure, hydrology, player support, render and collision remain authoritative. No live mesh install, automatic coverage index, production release, or actual browser execution. Existing oversized EarthSceneScript is a tracked orchestrator refactor candidate; R67 adds only forwarding and diagnostic wiring, extracts geometry/lifecycle rather than growing a second responsibility in the orchestrator.

## R68 — shared vertical height contract and catalogue extent
`physicalVerticalReference.ts` owns explicit datum records and relative height arithmetic (not source identity); `terrainVerticalContract.ts` owns reviewed source/geoid admission; sync/async adapters expose reference records, numeric wrappers preserve legacy public results. `terrainCatalogueSession.ts` owns cancellation lifetime. `nativeTerrainPatch.ts` uses `LocalTerrainFrame.pointEllipsoidal` and retains source/ellipsoid arrays on complete candidate, `playerTerrainPatchReview.ts` selects the detailed session method and isolates copies. No live authority transfer. `terrainAssetCatalogue.ts` retains authenticated byteLength, `terrainReviewSession.ts` binds config extent to it. Tests physical-vertical-reference.ts, terrain-asset-catalogue.ts, player-terrain-patch-review.ts. See R68 register/geodesy-physics.

### R97 — GOV-005 initial shared streaming mechanisms
L3 `src/world/streaming/workLeasePool.ts` owns only generation-independent operation admission; `residentVictim.ts` is a pure deterministic eligible LRU selector. Runtime cache and terrain adapters retain ownership of generation identity, data transport, geometry, physical demand, disposal, and publication. No asset class is converted to voxels or altered geographically. Render cache pressure retains available coarse terrain; physical cache demand/reservations remain protected. Separate chunk/pack pools avoid nested acquisition deadlock. Full representation manifest, scheduler, byte/worker/GPU budget, persistent HLOD construction and simulation LOD remain planned. See hierarchical-world-streaming.md and R97 validation.

### R98 — scoped resource accounting and transport identity
L3 byte accounting: `byteLeasePool.ts` owns logical extents; `terrainBufferStorage.ts` reserves known tile and scratch buffers, validates exact retained bytes and releases on retirement; `terrainQuadtree.ts` owns frontier, eviction and publication. Sector-pack retirement is exact request identity; `narcoWorldRepo.ts` binds integrity rejection to the exact supplying pack. No change to geographic authority, physical state or persistent assets. See GOV-005 and R98 tests/register.


### R99 — optional workload isolation
`NarcoWorldRepo` composes read/pack work pools, the new `DeferredChunkMirror`, and `ChunkInspectionView`. Keep required actor demand and destination reservations inside `ChunkRamCache`; UI inspection reads/warms detail but cannot change those owners. Optional footprint retention is admission-local; required loads can evict optional detail. Separate mirror lease lifetime from source read lifetime. Counters flow to developer `WorldBuildTab`; no independent physical-only GPU streaming, universal scheduler or full hierarchical representation yet. See GOV-005 and R99 register.


### R100 — title destination adapter
`index.ts` awaits native repo initialization before HUD construction. `narcoWorldRepo.getNativeDestinationIndex()` exposes the read-only verified index snapshot; no asset reads, mutation or physical demand. `titleDestinationCatalogue.ts` merges source identity-preserving atlas and mapped entries, filters discrete destinations (settlements, POIs, transport, bridges, peaks/viewpoints and cave entrances), splits explicit cross-border membership, and validates WGS84 coordinate strings. `titleCountryCombobox.ts` owns only dropdown focus/filter, `titleDestinationPicker.ts` owns country-scoped category/search/page state, `titleSpawnView.ts` owns coordinate form/async callback gate; CSS is linked from index.html. HUD delegates both start and selected coordinates. `sceneInputBindings.ts` respects native button/input/select keyboard actions; `earthSceneScript.ts` uses same target on XR start. No direct IO or collision in UI; no new renderer dependency. 5,445 entries (5,274 mapped, 171 non-orbital atlas); 56 country/territory/region labels; 5,301 Belize entries in packaged snapshot. Counts reflect existing catalogue, not completeness/accuracy. 60 rows per page, no arbitrary truncation of search matches. Additional native regional index integration remains a repository migration when new regions are constructed.


### R101 — shared title/atlas destination catalogue and travel boundary
`HudController` constructs one immutable catalogue from the initialized verified native index and embedded global atlas, passes it to `TitleSpawnView` and `FullMapView`. `TitleDestinationPicker` and `TitleCountryCombobox` parameterize DOM IDs, preserving title IDs and isolating the atlas controls. `AtlasDestinationSearch` owns the existing quick-search field plus disclosure, coordinate form and explicit inspection/travel callbacks. `FullMapView` owns projection and map inspection, delegates pending state to `AtlasTravelGate`; `fullMapInspector.ts` delegates actions instead of closing on dispatch. `EarthSceneScript.teleportDeveloper` returns explicit boolean success/refusal after existing destination preparation and placement. No new physics, source or renderer ownership; no external geo IO. Pending modal stays visible and input-blocked, scene closes it after successful completion; stale/failed preparation remains governed by existing SpawnPreparation. Full cross-component world rollback and live acceptance remain open.

### R102 — destination lifecycle ownership
Title/atlas DOM → exclusive entry/travel gate → scene callback → SpawnPreparation → required chunk reservation and verified load → construction → current-generation authorization. XR title entry additionally traverses SDK session manager via xrSessionBridge.ts/xrEntryRequest.ts; managed-session events cannot independently initiate another spawn. Atlas view teardown aborts listeners and frame work, not physical transport. Spawn preparation cancellation releases its owned lease once and rejects stale post-construction success. Runtime source and linked tests remain authoritative; no new geographic content.


### R103 — explicit actor handoff capability (uncommitted)
L3 destination preparation owns generation and reservation lifecycle; scene orchestration owns actor relocation. `SpawnAuthorization` is a local generation-bound one-use capability, not a persistent world asset or networking credential. Consumer must claim synchronously after awaiting preparation, before publishing actor state. Parked-actor return checks readiness before props and claims afterward. Global across all destination coordinates. Existing construction and prop publication lack cross-component rollback; no transaction or scheduler unification is claimed.

### R104 — destination publication at synchronous claim (uncommitted)
`SpawnPreparation.prepare` transfers a bounded, live reservation to a one-use permit after verified loads and a task yield. It does not construct or promote destination geometry. `claim(afterConstruct?)` checks generation and optional physical owner predicate, constructs, optionally restores dependent props, detaches/releases the reservation, and rechecks generation before the synchronous caller publishes actor state. `discard()` retires only its current generation; an abandoned permit expires after the configured deadline. Existing source cache owns data residency and `LocalEnvironment` owns infrastructure. Developer RAM/GPU flush cancels before invalidation; title XR end retires pending entry. The prior destination remains resident during async preparation. The contract closes the async publication gap but cannot undo synchronous side effects if a construction or prop callback already published and then fails/reenters. No cross-component rollback, geometry-stage transaction or scheduler unification is claimed.


### R105 — staged physical residency and deadline ownership (uncommitted)
R105 stages RAM demand and the corresponding visible mesh/collider/door replacement in a single synchronous pre-publication boundary. `ChunkRamCache.stageDemand()` reserves candidate IDs without retiring the current actor's demand. `narcoWorldRepo.stageActiveChunksAround()` provides ready records plus a one-use commit/release contract. `NarcoChunk3dManager.reconcileReadyChunks()` commits demand only after detached builds, spatial indexing, invisible attachment, elevation revision and destination ownership checks. A failed stage discards candidates, retains the preceding neighborhood and releases the candidate reservation. A generation or demand revision mismatch rejects publication. Already committed changes, later prop failures and cleanup errors are not rolled back; full cross-component transactional publication remains open.


### R106 — postcommit retirement and callback generation ownership (uncommitted)
The physical publication transaction now queues obsolete bundles through `src/planet/chunkRetirementQueue.ts`, instead of executing Three.js disposal callbacks before the synchronous actor handoff. The bounded queue drains before another reconcile/flush or in a microtask. Reentry during disposal is rejected. Already-committed ownership is not reverted by cleanup failures; errors are logged and counted. Arbitrary actor/prop rollback remains open.


### R107 — immutable retirement ownership and failure reporting (uncommitted)
R107 makes physical retirement a fixed-identity cleanup operation. `chunkGpuResources.ts` enumerates all owned instanced meshes, geometries, sign materials/textures before detach or disposal dispatches Three.js events. The graph may be mutated by listeners without invalidating the retirement iteration. Shared base foliage/materials remain outside that ownership. `ChunkRamCache` isolates diagnostic failure observers as well as readiness observers. No source data, physical dimensions, registry publication or hardware release contract changes.

### R108 recovery / R109 — allocation telemetry
L3 chunk manager owns `OwnedBufferLedger<LoadedChunkGpu>` and calls `collectChunkBuffers` at returned staging and diagnostic refresh boundaries. Its logical resource phases follow the existing publication/retirement transaction. LocalEnvironment forwards snapshots to SceneDiagnostics; shared StreamingDiagnostics and HUD/developer consumers expose CPU buffer bytes. No new network or persistent data path; terrain and chunk budgets are not yet unified. No physical GPU accounting or whole-process RAM inference.


### R110 physical context boundary
`NarcoChunk3dManager.reconcileReadyChunks` -> `mergeResidentRoadBuildings` -> `ResidentCorridorCache.resolve` + `chunkAssetSignature` + `buildChunkGpuCandidate` -> existing road topology/road mesh and exact support. The road-only view is transient L3, not a new L2 source or an architecture emission input. Original chunk -> building builder/collider unchanged. Stable order and immutable identity comparisons; duplicate centre owners reject before publication. Actual test: `tests/resident-building-road-context.ts`. Cross-reference [physical roadmap](physical-world-roadmap.md), [unified construction](unified-construction.md), and complete R110 execution register.

### R111 — symmetric construction input dependencies
Ready chunks -> `mergeResidentRoadBuildings` + `mergeResidentAccessRoads` -> `residentAccessRoadsForChunk` -> `chunkAssetSignature` + `buildChunkGpuCandidate` -> `buildChunkBuildingsGeometry` / `buildChunkMileposts` / `buildChunkUrbanProps` clearance. The shared read-only input never replaces the owner-only feature arrays used to emit architecture, local POIs or land features. Original R110 road topology view retained. Foreign road membership/revision changes invalidate access-bearing chunks; unrelated road-only bundles retain identity. Complete rollback and off-ready-world dependencies remain open.

### R113 — native renderer reference (Experimental)

`native/renderer64` contains independent binary64 geometry, immutable BVH, camera-ray frame generation and lossless packet interface, headless C++20 execution. No game import or release wiring; legacy Three.js path remains unchanged. Compute-first Vulkan FP64 acceleration is a conditional target. See [native renderer ADR](native-renderer64.md) for exact ownership, dependencies, consumers, packet and validation gates.


## R133 — canonical source admission and preservation

R133 reproduces R132 accepting rehashed NDJSON with conflicting duplicate bridge keys. Replace all schema-1 catalogue read boundaries with fatal UTF-8/canonical JSON and LF row admission; manifest, membership, overview/search and NDJSON all validated. Synthetic PBF round trips and malformed controls PASS; 634 retained roads and 97-pack census replay exactly. New 20-record source registry: 5 repository bytes verified, 15 blocked, no invented backup links. Fresh 21/21 native configurations, 407,304 orientation checks, 10 source-only geometry fixtures, manifest recovery, 14 Python audit methods, world 5,382/5,382 and release PASS. Strict precision FAIL; original-source bytes BLOCKED, locked app/browser/GPU/actor/owner NOT RUN. No permanent world/runtime/dependency/release changes or phase advancement.

[Audit](r133-catalogue-audit.md) · [Source registry and owner recovery policy](source-registry.md) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r133.txt).

## R134 — current source identity continuation

Shared catalogueArtifactBytes module separates artifact identity from canonical framing and semantic admission; complete validator stages results until all gates finish.

[Audit](r134-source-identity-audit.md) · [Current handoff](continuation-state.md) · [Complete register](milestone-1-master-repair-register-r134.txt).


## R135 — spatial source membership

R135 centralizes schema-1 grid identity/bounds and source membership admission in an offline module. No runtime authority change. See [audit and contracts](r135-spatial-membership-audit.md), [evidence](r135-spatial-membership-evidence.txt), [current handoff](continuation-state.md).


## R136 — represented native terrain axes

New pure native `terrain64/gridAxis.hpp` helper is private to `grid.cpp`; no runtime dependency or persistence change. Geometry continues to consume canonical coordinates and actual source-node heights.

[Audit](r136-terrain-axis-audit.md) · [Evidence](r136-terrain-axis-evidence.txt) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r136.txt).


## R137 — scoped continuation

Shared native math execution guard is consumed by grid, WGS84 projection and patch assembly. Caller-owned datum transform must preserve mode. No runtime browser migration. [Audit](r137-terrain-rounding-audit.md) · [Evidence](r137-terrain-rounding-evidence.txt) · [Complete register](milestone-1-master-repair-register-r137.txt).


## R138 — scoped continuation

Shared math64 guard -> TriangleIndex construction/traceImpl and render entry. Scene packet codec is L3 diagnostic boundary only, not L2 world ownership. No separate spatial engine or geography-specific override.

[Audit](r138-spatial-role-audit.md) · [Evidence](r138-spatial-role-evidence.txt) · [Full register](milestone-1-master-repair-register-r138.txt).


## R139 — resident geometry and diagnostic frame shape

Native L3 residency64 is separate from L2 storage, spatial64, rendering and physics; one immutable index serves both render and support. [Audit](r139-residency-audit.md) · [Evidence](r139-residency-evidence.txt) · [Full register](milestone-1-master-repair-register-r139.txt).
