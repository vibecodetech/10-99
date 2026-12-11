# R187 — Current legacy terrain ownership contracts

R185 only root LOD0 unconditionally pinned; frame-protected tiles excluded, detail-first LRU then inactive coarse fallback. R186 publish reachable replacement and mesh ownership before irreversible retirement. R187 full flush detaches cache/mesh ownership and metadata before callbacks, runs all cleanup actions, preserves errors, rejects clear-time reentry; material retirement still attempted. Logical bytes only, not GPU/heap lifetime or native binary64 acceptance. Actual CPU integration and prior route PASS, hosted full gate separate. [Audit](r187-release-audit.md) · [Raw evidence](r187-raw-validation.txt) · [Dependency map](r187-dependency-delta.md) · [Handoff](continuation-state.md).

## Preserved history

# Global hierarchical world representation and streaming

**Current checkpoint:** [R142 continuation state](continuation-state.md) controls current status, open gates, source authority and next-task order. Earlier dated evidence is historical; do not treat prior validation as fresh R142 evidence.

## R142 — scoped update

Direct L3 empty chunk addition/replacement rejects transactionally, preserving support. [Audit](r142-release-audit.md) · [Evidence](r142-release-evidence.txt).

## R141 — current scoped update

Persistent chunk preparation now requires exact asset digest and extent before staging; failed byte admission preserves existing resident snapshot. Concurrent staging and retained memory accounting still outstanding. [Audit and tests](r141-asset-admission-audit.md).

## R140 — current scoped update

L3 owner is now noncopyable/nonmovable; prepared R64CHK1 chunks stage only after full structural admission. Eviction does not delete the file. Concurrent publication, staged/leased memory and runtime scheduler remain open. [Audit](r140-chunk-audit.md) · [Evidence](r140-chunk-evidence.txt) · [Full register](milestone-1-master-repair-register-r140.txt).

## R114 — current native binary64 migration contract

GOV-005 is supporting work tied to physical roadmap. The existing byte budgets below describe legacy Float32/Uint32 layouts only; do not carry them into native binary64 buffers without independently measuring actual resident/staged/retired allocations and validating new leases. Standard WebGPU is not a strict FP64 backend. Vulkan compute is conditional on device capability and CPU/GPU precision/performance parity. Retain rollback and source identities. Read [native renderer ADR](native-renderer64.md), [precision audit](numeric-precision-audit.md), [terrain storage](native-terrain64.md) and [controlling roadmap](physical-world-roadmap.md). Earlier revision-specific evidence below remains historical; it does not describe a compliant native game.

**Decision:** GOV-005 — owner-directed scope; Partially Implemented (R97 count-admission foundation only). 2026-12-04 America/Belize.
**Baseline:** R96 uncommitted tree `dfb152c505ab0dfa66e28551b9cdeaf8ceec8473`; committed R92 `d3731d460617b93892f55dde84d858a995b10f93` (0.1.124-alpha), engineering/smoke-remediation. This is a documentation-only design overlay, not a new validated gameplay candidate. Source inspected locally after exact patch reconstruction. Original video backend not verified; design follows the owner's requested coarse-to-fine world loading behavior, not a claim of duplicating proprietary techniques.

## Normative scope

Every geographic asset class participates: terrain, bathymetry, oceans, inland water, vegetation, geological features, buildings and interiors, engineered infrastructure, utilities, street furniture, vehicles, wildlife, NPCs and other gameplay entities. Render representations, physical support and persistent identity are distinct concerns. True WGS84 coordinates and native 1:1 geometry, source provenance, measured/estimated dimensions, and geographic density remain invariant. LOD must not erase permanent world records. Missing geographic coverage is explicit; procedural representations cannot be represented as measured fact.

L1: archive lawful source material and provenance. L2: persist versioned canonical features, spatial indices, representation manifests, generated meshes/aggregates, physics assets and authoritative state separately. Generate expensive representations during construction wherever feasible. L3: load, decode, construct transient buffers, publish, stream, cache, evict only transient copies. No external geographic API dependency in gameplay. Resident state is not a replacement for durable state. Device limits govern representations, not real-world scale.

## Current source inventory (R96; inspection, not a fresh performance test)

| Existing owner | Current contract / gap |
|---|---|
| `src/planet/terrainQuadtree.ts` | Terrain tile hierarchy, frustum checks, distance/span refinement with split history, bounded synchronous tile work; per-tile latency may exceed the budget. |
| `src/planet/localEnvironment.ts` | Local patch radius up to 290 m, terrain/foliage/settlement/chunk ownership, ground-relative patch shrink and foliage visibility; no global asset hierarchy. |
| `src/planet/biomeFoliageLayer.ts` | Local deterministic vegetation, 260 m radius, ten instanced mesh classes totaling 3,160 component slots; not a count of distinct trees or surveyed flora. |
| `src/planet/foliageInstanceTransaction.ts` | Staged CPU instance-buffer publication; retain as adapter contract. |
| `src/planet/narcoChunk3dManager.ts`, `src/planet/chunkResidencyPlan.ts` | Existing bounded 3x3 ready infrastructure neighborhood, paired mesh/physical support, actor demand bypasses camera threshold; Belize coverage only. |
| `src/world/chunkRamCache.ts`, `src/world/sectorPackCache.ts` | Existing data caches; inspect accounting, key identity and eviction before adapting. |
| `src/world/terrainStreamingBudget.ts` | Bounded FIFO reads, caches and in-flight payload leases for experimental terrain sessions, explicitly not a production GPU/gameplay scheduler. Reuse principles, not blindly substitute. |
| `src/planet/sceneWorldPresentation.ts` | Existing frame sequencing; preserve R95 stable terrain sample and R96 cutout/surface authority. |
| `src/planet/earthSceneScript.ts`, `src/planet/xrSessionBridge.ts` | Current renderer integration uses Three.js WebGLRenderer. This is legacy-only; standard WebGPU is not selected for the strict native target. |

## Target ownership and data contract

```mermaid
flowchart TD
  A[L1 source archive] --> B[Offline reconstruction and validation]
  B --> C[L2 canonical feature and state store]
  B --> D[L2 representation and physics manifests]
  C --> E[Spatial demand and admission]
  D --> E
  F[Camera and actor predictions] --> E
  E --> G[Bounded asynchronous read and decode]
  G --> H[Stage and validate replacement]
  H --> I[Render residency]
  H --> J[Physical residency]
  H --> K[Simulation residency]
  I --> L[Budget and diagnostics]
  J --> L
  K --> L
  L --> E
  K --> C
```

Canonical feature IDs remain stable across LODs, chunk borders, rebases and sessions. Each representation manifest identifies content hash, canonical revision, bounds, geographic cell, representation kind, geometric error in metres, dependencies, byte estimates, provenance, and compatible physical support contract. Bounds must conservatively contain represented features; parent coverage maps enumerate owned child coverage to prevent duplicate draws or holes. A tile tree can be a quadtree, octree or other bounded spatial hierarchy appropriate to the asset; all use WGS84/ECEF coordinates with local ENU for precision, not a flat global grid. Partition rules must handle antimeridian, poles and negative elevations. Physical revisions and render revisions are explicit, not inferred from camera altitude.

### Representation selection

Use conservative frustum/horizon culling, projected geometric error and optional occlusion. For a perspective camera, a starting screen-error metric is `errorMetres * viewportHeightPx / (2 * tan(verticalFov/2) * conservativeViewDistanceMetres)`; validate positive finite inputs, use distance to nearest conservative bound, refine when inside bounds, account for orthographic/XR separately. Establish split/merge hysteresis, minimum residency, bounded in-flight work and cancellation. The visible parent remains until required child coverage is resident; coarsen only after replacement is ready. Dither/crossfade only where coverage is well defined and compatible. No parent/child double physical support, z-fighting or holes. Visibility culling never culls authoritative collision or gameplay state. Distance thresholds are fallback policy, not proof of real-world dimensions or final calibrated budgets.

| Asset class | Representation progression | Physical / persistent invariant |
|---|---|---|
| Terrain, cliffs, bed | Regional mesh -> refined mesh -> local triangulated surface | Admitted physical support follows accepted geometry; hydrology and terrain seams independently tested. |
| Water, canals, ocean | Aggregate mask/mesh -> constrained banks/bed/stage and local rendering | Wet/dry class, stage, bathymetry and bank topology preserved. |
| Vegetation, rock, reefs | Density/canopy/cluster -> impostor or voxel -> simplified mesh -> detailed instances | Deterministic stable IDs and habitat; preserve source density; collision near interaction, explicit estimates. |
| Buildings, interiors | Skyline/block HLOD -> envelope -> facade/detail -> accessible interior cells | Footprint, surveyed/estimated dimensions, doors, storeys, connectivity and persistent state unchanged. |
| Roads, bridges, rails, sidewalks, drains | Regional network -> corridor mesh -> exact deck/curb/marking/structure | Graph connectivity, widths, clearances and physical traversal not simplified away near actors. |
| Utilities, signs, furniture | Cluster/batch -> shared instances -> individual interactive mesh | Stable object identity and gameplay state. |
| Vehicles, NPCs, wildlife | Far coarse visual or no visual -> simplified instance -> animated detail | Authoritative state, simulation transitions and persistence independent of graphics; occupied actors never culled from physics. |

Voxels are optional for vegetation/irregular volumes. Mesh simplification, instancing, material batching, impostors, texture mipmaps and hierarchical mesh clusters are appropriate elsewhere. No requirement to convert every asset to voxels, to adopt a new engine, or to load every physical body globally. Interior streaming follows portals and actor demand; maintain usable entrances and collision. Underlying authored/constructed feature identities survive aggregation.

## Residency and budget policy

Separate demand owners: camera-visible detail, actor physical safety, route/velocity prefetch, network/AI relevance, persistent state synchronization. Actor support and pending spawn/teleport admission outrank visual refinement. Pin conservative swept actor neighborhoods and occupied vehicle support; no eviction until safe handoff. Do not conflate camera distance with physics eligibility. If required support cannot be admitted, explicitly defer entry or preserve safe resident support; never silently fall through. During detached flight, maintain required actor safety and bounded camera demand; no arbitrary unbounded duplicate loading.

Scheduler owns admission, not asset geometry, transport, renderer or simulation. Prefer parent coverage, bounded queues, byte leases charged through settlement, cancellation and generation IDs. Prepare dependencies in workers where supported; time-slice decode, GPU uploads and mesh publication; measure individual nonpreemptible costs. Track actual and estimated CPU/GPU bytes separately; account for replacement overlap, staging, pinned resources and noncooperative work. Shared resources ref-counted; stale results disposed and not published. Eviction affects only unpinned L3 resources. L2 deletion forbidden to runtime. Offline/transport failure must be observable. Enforce explicit finite hard caps and fallback paths; tune against measured device tiers rather than promise a fixed number of trees/FPS. Never weaken dimensional/collision acceptance for performance.

## Proposed module boundaries (names provisional)

`src/world/streaming/representationContracts.ts` (manifest/contracts), `spatialDemand.ts` (actor/camera demand), `lodPolicy.ts` (pure error and hysteresis), `residencyBudget.ts` (leases/accounting), `streamQueue.ts` (priority/cancellation), `representationHandoff.ts` (transactional publication), `streamingDiagnostics.ts` (telemetry). Asset-specific adapters own terrain, civil, buildings, vegetation, water, props and entities; construction-only asset generators separate from runtime. No new catch-all manager. Reuse existing owners and tests; retire redundant code only after production wiring and independent equivalent-or-better checks. 150–500 governed lines target, 500 hard gate. Detailed standardized headers, meaningful comments, bidirectional dependency map and knowledge links required on implementation.

## Migration and acceptance gates

0. Keep Task 17 open: finish R96 mixed shoreline topology, road-edge seating, cross-component rollback and async actor admission. Audit baseline and obtain representative browser performance/coverage traces where capability allows; do not bypass scientific gates.
1. Establish shared manifests, conservative screen-error selection, bounded leases and deterministic handoffs. Prove no missing coverage on failure, stale revision, cancellation, antimeridian, rebasing or cache pressure. Integrate existing terrain and chunk adapters without regressing physical safety.
2. Vegetation pilot: preserve density and identities across persistent forest cells, detailed instancing, mesh/impostor and canopy HLOD; evaluate voxels as measured alternative. Validate tree/rock/coral habitat, occupancy, shadow changes and CPU/GPU costs. Keep prior R91 transaction, R94 ground-relative and R95 actor safety regressions.
3. Extend to settlements/building envelopes/interiors, urban furniture, utilities, geological objects; preserve dimensions and interactive state. Extend engineered networks and water only with explicit physical/visual seam and topology tests. Respect current construction sequencing; do not close Task 17 or advance solely because of this ADR.
4. Extend vehicle, NPC and wildlife render/simulation relevance with explicit authoritative state lifecycle. Backend/state authority and networking remain separate acceptance gates.
5. Evaluate native Vulkan FP64 compute behind device capability and CPU-reference parity; preserve legacy WebGL as noncompliant comparison until native compatibility and visual/physical acceptance. No vendor/hardware purchase implied.

Mandatory tests: deterministic feature and cell IDs; cross-LOD cardinality/density/coverage; independently raycast physical meshes; parent retention during failure; safe actor pinning with separated camera; no duplicate collider after handoff; seam/geographic dimension continuity; cancellation; cold and warm cache; burst movement, teleport, repeated revisits; stale revisions and memory-pressure recovery; resource leak/disposal; browser/GPU and owner smoke. Measure frame p50/p95/p99, CPU build/upload time, draw calls, visible triangles/instances, unique features, GPU and RAM estimated/measured bytes, cache hit rate, queue depth, stalls, cancellation, time to coarse and detailed coverage. Use Belize City, Macal River, Maya Mountains and flight/orbital routes plus synthetic global latitude, antimeridian and negative-elevation controls. Baseline hardware profiles and numerical budgets require measurement, not arbitrary guarantees. No formal milestone credit until all applicable gates pass.

## Historical R96 design-overlay status and limitations

Owner-directed: global architectural scope. Proposed: concrete module contracts, migration order, error metric, representation choices, scheduling design. R96 source restored and exact tree verified; no runtime source, release version, dependency, geographic assets, commit or deployment changed. No new runtime validation executed for this documentation-only overlay; existing R96 evidence remains historical and unaffected. Do not claim this architecture implemented or the referenced video's exact method verified. Next engineering continuation: recover this overlay and R96, continue the unresolved physical construction gates and prepare the measured shared-streaming foundation. Related: [architecture](architecture.md), [planetary continuity](planetary-continuity.md), [persistence](persistence.md), [unified construction](unified-construction.md), [validation](validation.md), [decision log](decision-log.md).

## R97 — bounded work and terrain representation admission (Partially Implemented)

The R96 documentation overlay is incorporated into the cumulative candidate. Re-audit reproduced two runtime defects: 20 generation resets admitted 20 chunk and 20 pack operations with configured counts 3 and 2; actual quadtree update across 35 locations / 280 frames reached 784 resident entries against the declared 760 cap before post-frame eviction. Source evidence is in the R97 external archive.

- [`workLeasePool.ts`](../../../../src/world/streaming/workLeasePool.ts) owns finite operation admission, idempotent release and detached count diagnostics. `chunkRamCache.ts` and `sectorPackCache.ts` hold independent pools (36/12 production operations) because chunk loads may await pack loads; one nested semaphore could deadlock. A flush invalidates publication, not outstanding admission. Dispatch checks generation; stale noncooperative operations remain charged until settlement. Denial returns the existing null contract; repository retains the independent chunk fallback for optional packs. Pending transport can stall capacity; no abort guarantee or byte-level budget.
- [`residentVictim.ts`](../../../../src/world/streaming/residentVictim.ts) selects an eligible oldest resident without sorting. Chunk demand/reservations and terrain draw/coverage pins remain owner-specific. `terrainQuadtree.ts` now selects an eligible victim before building, stages the replacement, removes that inactive victim only after successful construction, and publishes within the 760-entry cap. Six roots and existing low levels remain protected; all consulted ready siblings/ancestors and old/new draw entries remain protected through the frame. Capacity pressure defers optional detail; never evicts current coverage. Current split history owns branch metadata; deterministic unrequested branches are pruned. One detached geometry may overlap during construction; actual CPU/GPU bytes not bounded by this count.
- `narcoWorldRepo.getStorageStats()` exposes operation counts and denial totals, displayed as last samples in `worldBuildTab.ts`; `terrainQuadtree.getStats()` exposes actual built count, count capacity and frame denials, forwarded by `sceneDiagnostics.ts` to developer and HUD telemetry.
- `tests/world-streaming-leases.ts` reproduces the same 20 generations and proves 3/2 admissions, zero stale publications, settlement recovery, pre-dispatch invalidation, dedup, nested fallback and demand retention. `tests/terrain-cache-admission.ts` uses actual Three.js mesh objects and a fixed synthetic scheduling clock: 280 frames/35 locations, 760 maximum map entries, no structural frontier failures or selected ancestor overlap, root-only 6-slot pressure defers 24 builds, metadata count bound and flush recovery. The baseline route used the real clock; the fixed-clock regression deliberately drives the full build quota. Neither is a browser FPS or memory benchmark.

R97 implements only scoped GOV-005 count admission and metadata lifecycle, not shared byte leases, screen-error manifests, aggregated asset representations, GPU-driven culling or independent full simulation residency. Current geographic assets, terrain source authority, mixed shoreline topology, road-edge seating, cross-component rollback and asynchronous admission remain separate Task 17 gates. No release or deployment change; actual validation/replay evidence is recorded in the complete R97 register.

## R98 — scoped owned-byte admission and exact transport invalidation (Partially Implemented)

The R97 count-admission regression remains intact. R98 reproduces pending sector-pack invalidation rejoining and publishing an obsolete request; flushed failed transport also escapes as an obsolete rejection. `src/world/sectorPackCache.ts` now checks both generation and promise identity at dispatch, publication, failure and cleanup. Unconditional invalidation retires a key, keeping live leases until settlement. Conditional invalidation withdraws only the exact ready object inspected by the verifier. `src/world/narcoWorldRepo.ts` retains source pack identity for integrity rejection; a failed direct chunk does not retire unrelated pack data. Current errors propagate unchanged.

`src/world/streaming/byteLeasePool.ts` is a reusable logical byte-extent lease pool, with safe integer admission, idempotent release and peak counters. `src/planet/terrainBufferStorage.ts` adapts it to the actual fixed cube-sphere tile format: five Float32 attributes (525 vertices × 3 components × 4 bytes × 5), a full Uint32 index (2,880 × 4 bytes) = 43,020 retained bytes; temporary main-grid indices = 9,600 bytes. Reserve retained and scratch bytes before synchronous construction; check the actual unique backing-buffer total before publishing. Reserve one 52,620-byte staging allowance in addition to resident capacity. Default 760 slots imply 32,695,200 resident bytes and 32,747,820 total logical capacity. An explicit lower total byte cap reduces effective count while retaining six mandatory roots; insufficient capacity throws. Release on failed construction, retirement and flush. Keep existing protected coverage/eviction policy. No layout change or external asset IO. Unknown builder allocations, GPU/texture allocations, JS object overhead, renderer driver storage, actual garbage collection and per-class unified byte budgeting remain outside this scoped guarantee.

`TerrainQuadtree.getStats()` reports charged, capacity and lifetime peak buffer bytes, forwarded by `sceneDiagnostics.ts` through `StreamingDiagnostics`, developer diagnostics and HUD telemetry. `tests/terrain-buffer-budget.ts` independently measures real tile arrays, exercises failure/duplicate/mismatch, low byte cap, staging and flush; `tests/terrain-cache-admission.ts` compares retained accounting on 280 frames. `tests/sector-pack-invalidation.ts` exercises stale successes/errors, generation and key retirement, delayed verifier identity, current error propagation and lease protection. See complete R98 register for validation outcomes. This is not a universal world byte scheduler or global HLOD implementation.


## R99 — bounded optional work and request-local map residency (Partially Implemented)

R98 committed source and exact Cloudflare build passed 200/200 geometry/source regressions; fresh targeted re-audit preserved the previous read/terrain contracts. Two actual runtime gaps were reproduced. Sequential reads through a three-record cache could start 64 stalled optional IndexedDB mirrors. Both shared map renderers could replace the active 3D actor demand: the archived Belize City actor directory had eight ready active chunks; inspecting a disjoint 23-record footprint changed all eight to inactive. Initial map isolation also revealed optional cache churn when the requested map footprint exceeded remaining residency (32 total reads, including two required records, in twelve redraws).

`src/world/deferredChunkMirror.ts` replaces unbounded callback scheduling with `DeferredChunkMirror`: reserve a `WorkLeasePool` slot before scheduling; charge deferred and started copies until actual settlement, recheck current identity immediately before invoking the write, skip stale undispatched work, report omitted/failed work without rejecting verified RAM reads. Production limit 12; no extra queue. Already-started immutable browser mirrors may finish after eviction/flush. Denied copies can be reacquired from native permanent artifacts; this is not a change to the required L2 construction/persistence pipeline. Controlled 64-read fixture with three slots: three starts, 61 explicit denials, every verified read completes, 20 further flushes retain leases; settlement recovery and failure controls pass.

`src/world/streaming/chunkInspectionView.ts` owns optional map admission, separate from active actor demand and destination reservations. Both minimap and atlas call `narcoWorldRepo.getInspectionChunksAround`, which reads warm records without changing active demand and offers missing detail through the existing verified loader. Four optional read leases; optional admission leaves 18 free slots in the shared 36-read pool (two 3×3 required neighborhoods), not an unconditional guarantee against unrelated stalled required IO. `ChunkRamCache.canAdmitWithRetention` and `load(..., retainedDuringAdmission)` protect only the current optional footprint while admitting that request; required loads pass no optional retention and may evict map-only entries. No persistent pin or new cache. If no eligible victim, preserve ready detail and overview rather than thrash. Counters separate work-cap, read-headroom and residency deferrals. `getStorageStats` and `worldBuildTab.ts` expose sampled optional mirror and inspection work. Actual source map and registered `tests/chunk-inspection-demand.ts` verify ownership; real directory IDs and actual repository/cache methods with controlled reads, not actual browser draw. Pressure fixture now stabilizes at six total reads (two required, four optional), preserves actor and destination pins, allows required eviction and replacement after pan. Simultaneous different view footprints, complete priority preemption, source-hydrology revision costs, universal resource byte accounting and hardware budget calibration remain open.

No new L1/L2 assets, region coverage, HLOD representation, GPU or visual acceptance. See complete R99 register and evidence archive for execution outcomes. Task 17 remains open.


### R105 — staged physical residency and deadline ownership (uncommitted)
R105 — partially implemented: staged RAM demand with one-use generation/revision admission, reserved candidate plus old actor protection, and a synchronous mesh/physics publication guard. Real cache/repository and Three.js production manager fixture reproduces old-demand loss during construction failure and superseded attachment; verifies retained old physical support, optional eviction pressure and successful handoff. Expired source loads/permits cannot outrun timer callbacks. Shared engine foundation only; regional detail coverage unchanged, unified byte/CPU/GPU accounting, HLOD representations and hardware acceptance remain open.


### R106 — postcommit retirement and callback generation ownership (uncommitted)
R106 advances L3 lifecycle isolation: one pending retired neighborhood batch, drained before another reconcile or cache flush, with explicit attempted/failed cleanup counters. RAM cache rechecks generation and record identity after synchronous publication and readiness notifications. Observer exceptions cannot delete verified records. This is not a unified byte-budget scheduler or hierarchical representation; resource byte accounting and full cross-component rollback remain open.


### R107 — immutable retirement ownership and failure reporting (uncommitted)
R107 hardens cleanup and failure callbacks across shared L3 owners; no new unified scheduler is claimed. Read-only native directory sizing (all 5,382 archived Belize chunk records, declared serialized bytes): min 265, median 11,438, nearest-rank p95 74,565, max 1,762,809; largest 36 records total 20,465,455; largest 3x3 grid neighborhood 5,038,667 bytes (8 records, row 90/col 57). These are declared source payload extents only, not parsed object heap, geometry, network transfer, texture or GPU bytes. The variable size distribution supports a separate measured byte-accounting model; do not use these figures as a universal hardware cap. Next scoped implementation should distinguish serialized source extents from unique physical typed-array backing allocations and staged/retired ownership; all other GOV-005 gates remain open.

### R108 recovery / R109 — measured physical chunk buffer lifecycle (partial GOV-005)
The interrupted R108 export was unavailable; R109 independently reconstructs its reported scope from the exact R107 tree. `src/world/streaming/ownedBufferLedger.ts` owns allocation-identity snapshots and staged/resident/retired classification, with a cached read-only stats object. `src/planet/chunkBufferAccounting.ts` collects actual full CPU backing stores from returned owned geometry (including index, morph and interleaved attributes), sign/diagnostic geometry and instance-specific arrays. Manager-wide shared base geometry/materials, texture canvases, JS object heap, unreturned builder allocations and GPU-driver memory are excluded. Multiple owners can share an allocation: phase totals may overlap, unique total counts once. Peak measures observed registered allocations only. No hardware byte cap, HLOD, priority scheduler, GC or GPU upload measurement is claimed. Production ownership starts when each returned bundle is staged, transfers at publication, retains deferred retirement obligations, and releases in cleanup finally. `LocalEnvironment` -> `SceneDiagnostics` -> `StreamingDiagnostics` -> F2 diagnostic display / HUD JSON `chunk_buffers` provide actual telemetry. Tests `owned-buffer-ledger.ts`, `chunk-replacement-transaction.ts`, `scene-simulation-routing.ts`; no permanent geography changes. Existing terrain byte pool remains separate; unified admission and cross-resource deduplication remain open.

### R110 priority clarification
The [owner-approved physical-world roadmap](physical-world-roadmap.md) now controls work ordering. Shared budgets, HLOD and scheduling remain required, but pursue them in support of physical reconstruction and continuous flight rather than making complete scheduler implementation a prerequisite to all visible world work. Existing obligations and tests are preserved.


## R139 — resident geometry and diagnostic frame shape

Experimental bounded single-writer residency owner builds a complete replacement BVH before publication; staging/retained lease RAM and performance are unmeasured. [Audit](r139-residency-audit.md) · [Evidence](r139-residency-evidence.txt) · [Full register](milestone-1-master-repair-register-r139.txt).
