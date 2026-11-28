# Modularity, headers, comments and traceability register

[Knowledge hub](../README.md) · [Source inventory](source-inventory.md) · [Governance](governance.md)

Source baseline: [14d2871](https://github.com/vibecodetech/10-99/commit/14d287150e1a1f831e7986be0b46c70c928c9fed). Requirements are normative; implementation and verification are separate.

The full baseline source scan covers 114 scoped files, with 15 physical-LOC candidates. This is screening, not an automatic finding that each is a god file. Counts and exact paths in [source inventory](source-inventory.md). The user requires fewer than 500 governed lines per authored source file, with responsibility-based decomposition and truthful exceptions. Review generated-like data separately.

| Priority candidate | Baseline physical lines | Proposed review direction (not implemented) |
|---|---:|---|
| [src/planet/earthSceneScript.ts](../../../../src/planet/earthSceneScript.ts) | 902 | Separate bootstrap/lifecycle, mode/input routing, spawn/teleport, simulation orchestration, telemetry |
| [src/character/characterController.ts](../../../../src/character/characterController.ts) | 777 | Input, locomotion integration, support/horizontal collision, camera, animation/telemetry |
| [src/planet/worldCollisionSystem.ts](../../../../src/planet/worldCollisionSystem.ts) | 702 | Spatial index/registration, support selection, barrier/building movement, query contracts |
| [src/planet/chunkCorridorTopology.ts](../../../../src/planet/chunkCorridorTopology.ts) | 790 | Road/junction resolution, water/culvert conflicts, bridge abutments, shared topology contracts |
| [src/planet/terrainQuadtree.ts](../../../../src/planet/terrainQuadtree.ts) | 678 | LOD selection, build queue, cache lifecycle, rendering metrics |
| [src/planet/atmosphereSystem.ts](../../../../src/planet/atmosphereSystem.ts) | 853 | Shader/material, physical parameters, lifecycle and render integration |
| [src/planet/settlementBuilder.ts](../../../../src/planet/settlementBuilder.ts) | 1458 | Separate location-specific data, architecture emission, orchestration |
| [src/geospatial/americasAtlas.ts](../../../../src/geospatial/americasAtlas.ts) | 1801 | Data versus location query/logic; preserve source provenance |
| [src/geospatial/worldVectorData.ts](../../../../src/geospatial/worldVectorData.ts) | 1299 | Classify coordinate datasets versus authored logic |
| [src/index.css](../../../../src/index.css) | 1418 | Review cohesive style modules and cascade dependencies |
| [src/planet/chunkRoadBuilder.ts](../../../../src/planet/chunkRoadBuilder.ts) | 557 | Road, sidewalk/junction, markings, physical registration boundaries |
| [src/ui/minimapView.ts](../../../../src/ui/minimapView.ts) | 532 | Projection/render, interaction, lifecycle |
| [src/planet/chunkBuildingBuilder.ts](../../../../src/planet/chunkBuildingBuilder.ts) | 524 | Envelope, geometry emission, facade and collision contracts |
| [src/planet/narcoChunk3dManager.ts](../../../../src/planet/narcoChunk3dManager.ts) | 524 | Ownership/residency, mesh assembly, collision/disposal |
| [src/ui/hudController.ts](../../../../src/ui/hudController.ts) | 505 | UI lifecycle, telemetry presentation and event binding |

Each plan requires source-level review and acceptance fixtures, not artificial splits. Do not modify gameplay solely to satisfy documentation. Priority ordering proposed for owner review based on centrality and risk, not an approved refactor schedule.

```mermaid
xychart-beta
  title "Largest baseline physical-line candidates"
  x-axis ["Atlas","Settlement","CSS","Vectors","Scene","Atmosphere","Corridor","Character","Collision","Terrain"]
  y-axis "Physical lines" 0 --> 1900
  bar [1801,1458,1418,1299,902,853,790,777,702,678]
  line [500,500,500,500,500,500,500,500,500,500]
```

## Audit matrix and gate
| Requirement | Current disposition |
|---|---|
| Scoped file catalog and blob identity | 114/114 inspected, exact pre-expansion snapshot |
| Bidirectional literal import candidates | Lexical snapshot, 358 candidate edges |
| Named exported declarations | 328 lexical candidates; not member or semantic inventory |
| AST automated regeneration | Previous run FAIL; correction requires fresh CI |
| Complete semantic runtime call/events/data ownership | Partial; manual review open |
| Standardized headers on all source | NOT VERIFIED; known inconsistent legacy headers, audit individually |
| Meaningful comments in every block | NOT VERIFIED; audit individually |
| Governed LOC and no god files | Partial screening only; 15 candidates, decomposition outstanding |
| Actual test associations for each file/symbol | Partial; source maps detect test imports, not exhaustive coverage |
| Documentation cross-link closure | Hub and relative links; semantic cross-reference completeness open |

## Decomposition procedure
Inventory actual responsibilities, contracts and consumers. Define baseline tests and measurements. Extract cohesive modules using stable interfaces; retain exact behavior, no threshold relaxation. Run regression suite and verify dependency graph, header/consumer updates, comments, runtime and release. Record before/after physical/governed LOC, changed symbols, ownership and cycles, tests and risk. Avoid new god helpers; record exceptions with rationale and review milestone. No refactors implemented by this documentation expansion.


## v0.1.18-alpha bounded decomposition follow-up
New narrow modules buildingDoorBatch.ts and spawnPreparation.ts separate render buffer ownership from door state, and async request/lease/deadline from scene orchestration. Existing oversized earthSceneScript.ts remains a documented refactor candidate (not closed); touched integration removes inline spawn preparation block, no new subsystem embedded. No full LOC compliance or owner acceptance asserted. Map CI validates updated lexical inventory; tests and runtime evidence pending.


## Issue #1 v0.1.22-alpha scoped modularity audit
New narrow planning, slab/stair emission and slab-contact modules; no new god manager. Existing oversized chunkBuildingBuilder.ts, worldCollisionSystem.ts and characterController.ts remain refactor debt (hard gate not fully satisfied); integration touches those existing owners instead of replacing unrelated behavior. Extract facade/ground construction, spatial index/query and character integration responsibilities as follow-up. Generated dependency/LOC inventory CI pending. No claim of full header/SRP compliance or gameplay acceptance.

## v0.1.23 scoped modularity
Four narrow siblings isolate containment, exact source policy, raised mass emission and dry foundation emission. Existing oversized chunkBuildingBuilder.ts remains hard-gate refactor debt; no full compliance claim. New tests and generated map validation pending.

### v0.1.26 architecture audit
Removed obsolete decorative fallback blocks from chunkBuildingBuilder.ts rather than expanding the existing orchestrator; physical room planning/emission in sibling buildingRoomPartitions.ts. Existing oversized builder and settlementBuilder.ts still need responsibility-based decomposition; no claim of complete source-wide governance. Generated map workflow must be verified for exact revision. Legacy facade helper consumers and non-chunk settlement rendering need follow-up audit.
