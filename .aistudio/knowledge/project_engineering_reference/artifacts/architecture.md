# Software and world architecture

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
