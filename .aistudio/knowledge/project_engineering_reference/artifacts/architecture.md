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
