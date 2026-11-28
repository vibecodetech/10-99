# World persistence, data contracts and residency

[Knowledge hub](../README.md) · [Source inventory](source-inventory.md) · [Governance](governance.md)

Source baseline: [14d2871](https://github.com/vibecodetech/10-99/commit/14d287150e1a1f831e7986be0b46c70c928c9fed). Requirements are normative; implementation and verification are separate.

## Existing data models (TypeScript, not SQL)
[src/world/worldRegistryTypes.ts](../../../../src/world/worldRegistryTypes.ts) defines the current manifest, regional registry, artifacts, chunk directory, feature types, runtime records, request telemetry. The diagram is a logical containment model, not foreign keys or an implemented relational database.

```mermaid
erDiagram
  WORLD_MANIFEST ||--o{ REGION_REGISTRY : regions
  REGION_REGISTRY ||--o{ CHUNK_DIRECTORY_ENTRY : chunks
  REGION_REGISTRY ||--o{ ARTIFACT_META : artifacts
  CHUNK_DIRECTORY_ENTRY ||--o| CHUNK_DATA : identifies
  CHUNK_DATA ||--o{ ROAD : contains
  CHUNK_DATA ||--o{ BUILDING : contains
  CHUNK_DATA ||--o{ WATERWAY : contains
  CHUNK_DATA ||--o{ NATURAL_AREA : contains
  CHUNK_DATA ||--o{ POI : contains
  CHUNK_DATA ||--o| RUNTIME_RECORD : resident_copy
  WORLD_MANIFEST {
    string schemaVersion
    string buildId
    string generatedAt
  }
  REGION_REGISTRY {
    string datasetId
    string sourceChecksumSha256
    string constructedChecksumSha256
    string constructionStatus
    string validationStatus
  }
  CHUNK_DIRECTORY_ENTRY {
    number row
    number col
    string pack
    string sha256
    number bytes
  }
  CHUNK_DATA {
    string id
    number row
    number col
  }
  ROAD {
    string id
    string highway
    number width
    boolean bridge
  }
  BUILDING {
    string id
    number height
    string roofShape
  }
  WATERWAY {
    string id
    string kind
    number width
  }
  POI {
    string id
    number lat
    number lon
  }
  RUNTIME_RECORD {
    string id
    string memoryState
    number lastUsedMs
  }
```

Same feature ID can occur in multiple chunks; logical feature identity is not owned exclusively by a chunk. Chunk directory includes pack, checksum, bytes and feature counts; artifact metadata includes file, sha256, dimensions/bounds when supplied. Buildings retain heightEvidence and waterways widthEvidence (optional source/value); unknown provenance not silently replaced. Search/overview are separately persisted derived indexes. Consult exact interface for remaining fields and optionality.

## Existing storage boundaries
- Browser IndexedDB name narco_world_repo_v1, schema version 1, keyPath key for object stores; [src/world/narcoIndexedDb.ts](../../../../src/world/narcoIndexedDb.ts). This is local persistent cache, not authoritative multiplayer player storage. Cache availability and corruption/failure must be reported.
- [src/world/narcoRepoStorage.ts](../../../../src/world/narcoRepoStorage.ts): cached JSON, binary, rasters, hydration and sampled integrity. [src/world/artifactIntegrity.ts](../../../../src/world/artifactIntegrity.ts): hash integrity; inspect actual checks and supported environment before relying on them.
- [src/world/narcoWorldRepo.ts](../../../../src/world/narcoWorldRepo.ts): singleton manifest/region/search/raster/pack/chunk state, in-flight promises, subscribers, chunk addressing, hydration, RAM cache. MAX_LAYER3_RAM_CHUNKS=36 is configured target, inactive LRU eviction; active-only pressure can prevent strict enforcement. Do not interpret as hard GPU memory cap.
- [src/planet/narcoChunk3dManager.ts](../../../../src/planet/narcoChunk3dManager.ts): GPU residency and associated physical registration, not permanent store ownership.
- [src/world/runtimeNetworkGuard.ts](../../../../src/world/runtimeNetworkGuard.ts): runtime external geographical request monitoring/blocking; test actual network traffic rather than assuming all transports intercepted.

```mermaid
stateDiagram-v2
  [*] --> UNLOADED
  UNLOADED --> LOADING: request chunk
  LOADING --> ACTIVE: data available
  LOADING --> UNLOADED: failure or unavailable
  ACTIVE --> INACTIVE: leaves active set
  INACTIVE --> ACTIVE: reuse
  INACTIVE --> UNLOADING: eviction candidate
  UNLOADING --> UNLOADED: release L3
```

Conceptual lifecycle derived from RuntimeMemoryState; exact failure branches/async interleavings require source review. Never evict L2 permanent data with L3. Validate repeated request dedup, failed load, corrupted hash, invalid schema, stale cache, rehydration, active ownership handoff and resource disposal. Schema migration requires explicit versions, compatibility plan, source preservation, recovery/rollback and tests; no destructive migration without owner decision.

## v0.1.12-alpha — generation-safe L3 residency

[ChunkRamCache](../../../../src/world/chunkRamCache.ts) owns at most 36 records including LOADING; current renderer demand alone marks completed records ACTIVE. Explicit preloads may remain INACTIVE, undemanded ready LRU victims evicted before admission; saturated pending/active capacity returns null. Read-only peek does not mutate demand/LRU or fetch. Failure diagnostics bounded to capacity, retry cooldown 3000 ms monotonic time, HTTP fetch timeout 12000 ms per request. [SectorPackCache](../../../../src/world/sectorPackCache.ts) owns 12 completed parsed packs (LRU), deduplicated in-flight fetches; invalid checksum invalidates the transport pack. [Repository](../../../../src/world/narcoWorldRepo.ts) verifies source ID/hash and only publishes accepted current-generation data to hydrology, RAM and listeners. Flush increments both generations, clears requests and records/packs/failures/demand; outstanding IO may finish but cannot publish stale transient state or erase newer requests. In-flight durable IndexedDB writes are not rolled back, and existing permanent world remains unchanged. Hydrology already ingested from verified chunks remains resident; not included in the RAM cache count. Parsed pack count exposed through storage stats. Startup rejected promise resets for retry. [IndexedDB](../../../../src/world/narcoIndexedDb.ts) settles blocked open and transaction aborts; closes stale/versionchange connections. No schema migration or store delete. [Unit fixture](../../../../tests/chunk-ram-cache.ts) deterministic async and fake browser events; actual browser storage/performance acceptance still open.


## Destination RAM lease (v0.1.18-alpha)
ChunkRamCache.reserve protects verified ready records and pending destination IDs from LRU independently of active render demand; total unique demand+lease bounded by existing capacity 36, over-capacity rejected explicitly. Reserved data remain INACTIVE until actual render demand changes; release is idempotent, flush clears leases, old token release cannot remove a newer reservation. SpawnPreparation owns one generation/lease, cancels previous on new request/return-to-title/free-flight/dispose, yields before IO and construction, 15 s load deadline unchanged, only current ready request constructs physical destination neighborhood. LocalEnvironment.prepareSpawnInfrastructure syncs chunk registry only; final local patch built after actual spawn. Shared IO may finish after cancellation; no stale scene construct. Tests chunk-ram-cache.ts and spawn-preparation.ts; no permanent data mutation. Runtime/owner acceptance pending.


## v0.1.21 deferred verified chunk mirror
v0.1.20 exact SHA 4161fd4a, run 46125938663 attempt 1: engineering/knowledge PASS, deployed identity verified; core local 25/4/1, deployed 28/2/0; flight 11/0/0 each; world 10/2/0 each; queue 10 issues. Local core trace artifact 15256296206: deadline pending bz_r82_c42, bz_r78_c28/c29, bz_r90_c60. Pack HTTP 200 in 17–34 ms; exact stalled internal stage not established. Hotel threshold/cycle still fail in both worlds. Optional IndexedDB write was awaited before verified RAM publication; v0.1.21 defers serialization and mirror write behind a task boundary, checks generation before starting, logs mirror failure without rejecting RAM. This removes a proven critical-path dependency, not proof of deadline root cause. No source or acceptance changes; exact-SHA smoke pending.

