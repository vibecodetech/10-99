# R221 door ownership and validation

[Decision](r221-door-audit.md) · [Evidence](r221-validation-evidence.txt) · [Static dependency and consumer inventory](generated-file-map.md) · [R220](r220-map.md)

| File | Physical lines | Nonblank excluding comment lines | Candidate Git blob |
|---|---:|---:|---|
| [src/planet/buildingDoorRuntime.ts](../../../../src/planet/buildingDoorRuntime.ts) | 128 | 81 | 5cbdb9415e71653ee749bf718ebc51cb1b942387 |
| [src/planet/narcoChunk3dManager.ts](../../../../src/planet/narcoChunk3dManager.ts) | 589 | 413 | f13ef3e93201f73f0ecca20f18ea7b7f378c6b17 |
| [tests/building-openings.ts](../../../../tests/building-openings.ts) | 142 | 111 | 27fe256a389d47c27a181bd576b748cd1022c72b |
| [tests/chunk-replacement-transaction.ts](../../../../tests/chunk-replacement-transaction.ts) | 337 | 273 | 5acaebad6a9062425d8ef19f94421accb55d4f13 |
| [src/planet/architectureResultOwners.ts](../../../../src/planet/architectureResultOwners.ts) | 56 | 24 | 04b0dd5b23dd9751e39511122384db2a728becac |

The five edited modules retain their import lists and module exports. The inventory refresh covers these rows. Full project AST and event coverage remain unverified. The manager remains below the governed limit but coordinates several lifecycle stages. Keep validation policy in the runtime and extract the staged transaction before further growth.

[Worker result owners](../../../../src/planet/architectureResultOwners.ts) guards packets in [ArchitectureStream](../../../../src/planet/architectureStream.ts). R221 updates its ownership comment for chunk-scoped storage. The simultaneous uniqueness rule still applies. [Chunk candidate](../../../../src/planet/chunkGpuCandidate.ts) selects packet or local geometry, calls prepare and derives barriers. NarcoChunk3dManager now calls BuildingDoorRuntime.assertUniqueOwners on retained and staged instances. Duplicate IDs enter existing disposal and demand rollback before installPrepared. Direct register calls the same guard with resident chunks and additional definitions.

BuildingDoorRuntime owns closedByChunk. Interaction stages the [batch](../../../../src/planet/buildingDoorBatch.ts), replaces collision, applies the visual change, then records the new pose. unregister retains session memory, clear drops it. [Geometry](../../../../src/planet/buildingDoorGeometry.ts) owns physical endpoints. building-openings covers direct and retained claims, eviction, ray and collision parity. chunk-replacement-transaction covers failed publication and retry. Both run through [validateGeometry](../../../../scripts/validateGeometry.mjs). [Architecture suite](../../../../tests/architecture-stream.ts) exercises the upstream packet and archive paths.
