# Source inventory — full scoped snapshot

## R149 — staged update

889 authored files statically mapped using available JS AST parser 5.8.3; seven changed/added source/test paths. Prior inventory snapshots are historical.

[R149 audit](r149-source-archive-audit.md) · [Validation evidence](r149-validation-evidence.txt) · [Raw logs](r149-validation-raw.zip) · [Full register](milestone-1-master-repair-register-r149.txt) · [Affected dependency map](r149-dependency-delta.md) · [Static map](generated-file-map.md).

**Current staged checkpoint:** R149 (uncommitted 5/5). [Continuation state](continuation-state.md) controls status; prior evidence remains historical.

## R147 — staged update

881 authored files statically mapped; 10 source/test paths changed or added. No runtime or world asset change.

[Audit](r147-catalogue-pin-audit.md) · [Evidence](r147-validation-evidence.txt) · [Raw validation archive](r147-validation-raw.zip) · [Raw source-screening archive](r147-source-screening-raw.zip) · [Full register](milestone-1-master-repair-register-r147.txt) · [Dependency delta](r147-dependency-delta.md) · [Static map](generated-file-map.md).

## R146 — staged update

R146 (uncommitted 2/5): exact R142 tree 63c57f620a4fc3d80005c5c4de13f44df3357b15 and exact R145 tree afb22b16c4d12c030949e118a0b09bfe5c639ab4 recovered. Published R144 eb672707cdfa2aefc30fe6224df9a17bf7758a4f v0.1.132-alpha, Cloudflare build 1fbc11e5-dad1-4fcc-b1ff-d081df1c889b SUCCESS 2026-12-08T23:11:44.395Z; served SHA and live browser unverified. R145 source/test closure full npm validate PASS with consistent R142 release metadata; actual R145 PBF mutation fixture PASS. Reproduced manifest FIFO block (2s deadline); shared descriptor-bound bootstrap and matching canonical exclusive writer enforce 1 MiB schema-1 UTF-8 metadata budget. R146 canonical/identity/descriptor/manifest controls and actual PBF integration PASS; release identity, typecheck, unit, 5382 world records, production build, 210/210 geometry PASS, 15 Python tests PASS where stated. 105 locked Linux x64 payloads verified, offline npm ci PASS, Node 22.16.0 vs pinned 22.23.5. Static map 879 files regenerated using available TypeScript 5.8.3 vs prior 5.9.3; semantic/runtime/native linking not proven. Strict precision FAIL/BLOCKED (26 runtime candidates, 262144 legacy samples, 821 saturated); original PBF raw access denied, original catalogue/DEM unresolved. Native matrix historical, not rerun; actual actor/GPU/browser/owner acceptance unverified. No source geography, permanent asset, package or release version changes. Read-only hourly monitor restored, other six paused. No branch write; R147 next 3/5, R150 cumulative commit only after validation. Historical 139 requirements and 118 aliases preserved; 8 partial/139 (5.76%), 0 formally accepted; ETA unavailable.

[Audit](r146-manifest-admission-audit.md) · [Evidence](r146-validation-evidence.txt) · [Full register](milestone-1-master-repair-register-r146.txt) · [Dependency delta](r146-dependency-delta.md) · [Static map](generated-file-map.md).

## R145 — staged update

Scoped R145 dependency delta records changed and new known modules and consumers. No full repository graph regeneration.

[R145 audit](r145-file-admission-audit.md) · [Evidence](r145-file-admission-evidence.txt) · [Full register](milestone-1-master-repair-register-r145.txt) · [Affected dependency delta](r145-dependency-delta.md).

## R144 — scoped update

[R144 affected source and test dependency delta](r144-dependency-delta.md) records the four exact tested blobs and direct known consumers; historical generated inventory is not a fresh full-repository map.

[Audit](r144-commit-audit.md) · [Evidence](r144-validation-evidence.txt) · [Full register](milestone-1-master-repair-register-r144.txt) · [Affected dependency delta](r144-dependency-delta.md).

[Hub](../README.md) · [Governance](governance.md) · [Historical core map](core-dependencies.md)

Snapshot [14d2871](https://github.com/vibecodetech/10-99/commit/14d287150e1a1f831e7986be0b46c70c928c9fed). **114/114 scoped files retrieved and blob identities matched**; 358 local lexical edge candidates, 328 named exported declaration candidates, 31309 physical lines. Scope: tracked .ts/.mjs/.py/.css under src, scripts and tests. Other tracked files are catalogued separately. The mapping tool itself is revised after this snapshot; do not treat historical hashes as the current head. AST regeneration is a separate acceptance gate.

| Scope | Files | Physical lines | Source inventory |
|---|---:|---:|---|
| scripts | 13 | 2233 | [Open](source_maps/scripts.md) |
| src | 4 | 1922 | [Open](source_maps/src.md) |
| src/audio | 1 | 173 | [Open](source_maps/src_audio.md) |
| src/character | 3 | 1119 | [Open](source_maps/src_character.md) |
| src/dev | 4 | 738 | [Open](source_maps/src_dev.md) |
| src/geodesy | 2 | 456 | [Open](source_maps/src_geodesy.md) |
| src/geospatial | 7 | 4383 | [Open](source_maps/src_geospatial.md) |
| src/planet | 42 | 13461 | [Open](source_maps/src_planet.md) |
| src/ui | 9 | 3592 | [Open](source_maps/src_ui.md) |
| src/world | 11 | 2256 | [Open](source_maps/src_world.md) |
| tests | 18 | 976 | [Open](source_maps/tests.md) |

## Cross-subsystem import candidates

Arrows point importer → imported subsystem. Counts are distinct file-to-file candidates; not runtime execution.

```mermaid
flowchart LR
  G0["scripts"]
  G1["src"]
  G2["src/audio"]
  G3["src/character"]
  G4["src/dev"]
  G5["src/geodesy"]
  G6["src/geospatial"]
  G7["src/planet"]
  G8["src/ui"]
  G9["src/world"]
  G10["tests"]
  G2 -->|1| G1
  G3 -->|3| G1
  G3 -->|2| G5
  G3 -->|1| G6
  G3 -->|1| G7
  G1 -->|1| G6
  G4 -->|6| G5
  G4 -->|5| G1
  G4 -->|2| G6
  G4 -->|1| G7
  G4 -->|2| G9
  G5 -->|3| G1
  G6 -->|1| G5
  G6 -->|4| G1
  G6 -->|3| G9
  G1 -->|1| G7
  G1 -->|2| G9
  G7 -->|27| G1
  G7 -->|16| G5
  G7 -->|22| G6
  G7 -->|24| G9
  G7 -->|1| G2
  G7 -->|2| G3
  G7 -->|3| G4
  G7 -->|1| G8
  G8 -->|13| G1
  G8 -->|6| G7
  G8 -->|1| G4
  G8 -->|1| G5
  G8 -->|10| G6
  G8 -->|11| G9
  G9 -->|1| G5
  G9 -->|1| G6
  G10 -->|16| G9
  G10 -->|3| G6
  G10 -->|2| G4
  G10 -->|26| G7
  G10 -->|1| G0
  G10 -->|2| G1
  G10 -->|1| G3
```

## Physical-line screening

| Candidate | Lines | Disposition |
|---|---:|---|
| [src/geospatial/americasAtlas.ts](../../../../src/geospatial/americasAtlas.ts) | 1801 | Review responsibilities, governed LOC and decomposition plan |
| [src/planet/settlementBuilder.ts](../../../../src/planet/settlementBuilder.ts) | 1458 | Review responsibilities, governed LOC and decomposition plan |
| [src/index.css](../../../../src/index.css) | 1418 | Review responsibilities, governed LOC and decomposition plan |
| [src/geospatial/worldVectorData.ts](../../../../src/geospatial/worldVectorData.ts) | 1299 | Review responsibilities, governed LOC and decomposition plan |
| [src/planet/earthSceneScript.ts](../../../../src/planet/earthSceneScript.ts) | 902 | Review responsibilities, governed LOC and decomposition plan |
| [src/planet/atmosphereSystem.ts](../../../../src/planet/atmosphereSystem.ts) | 853 | Review responsibilities, governed LOC and decomposition plan |
| [src/planet/chunkCorridorTopology.ts](../../../../src/planet/chunkCorridorTopology.ts) | 790 | Review responsibilities, governed LOC and decomposition plan |
| [src/character/characterController.ts](../../../../src/character/characterController.ts) | 777 | Review responsibilities, governed LOC and decomposition plan |
| [src/planet/worldCollisionSystem.ts](../../../../src/planet/worldCollisionSystem.ts) | 702 | Review responsibilities, governed LOC and decomposition plan |
| [src/planet/terrainQuadtree.ts](../../../../src/planet/terrainQuadtree.ts) | 678 | Review responsibilities, governed LOC and decomposition plan |
| [src/planet/chunkRoadBuilder.ts](../../../../src/planet/chunkRoadBuilder.ts) | 557 | Review responsibilities, governed LOC and decomposition plan |
| [src/ui/minimapView.ts](../../../../src/ui/minimapView.ts) | 532 | Review responsibilities, governed LOC and decomposition plan |
| [src/planet/chunkBuildingBuilder.ts](../../../../src/planet/chunkBuildingBuilder.ts) | 524 | Review responsibilities, governed LOC and decomposition plan |
| [src/planet/narcoChunk3dManager.ts](../../../../src/planet/narcoChunk3dManager.ts) | 524 | Review responsibilities, governed LOC and decomposition plan |
| [src/ui/hudController.ts](../../../../src/ui/hudController.ts) | 505 | Review responsibilities, governed LOC and decomposition plan |

```mermaid
xychart-beta
  title "Physical LOC by source area (snapshot)"
  x-axis ["scripts", "src", "src/audio", "src/character", "src/dev", "src/geodesy", "src/geospatial", "src/planet", "src/ui", "src/world", "tests"]
  y-axis "Lines" 0 --> 14000
  bar [2233, 1922, 173, 1119, 738, 456, 4383, 13461, 3592, 2256, 976]
```

## Limits

Lexical detection is not semantic compiler resolution. Dynamic runtime calls, event subscriptions, state ownership, member signatures, actual call graphs and Python imports require separate review. Do not infer correctness from an import edge. No source-wide header or comment compliance is claimed. Keep generated maps synchronized, and use exact commit links for historical evidence.
