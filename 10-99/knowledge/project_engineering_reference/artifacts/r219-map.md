# R219 dependency delta — cumulative R218–R219 changed scope

[Audit](r219-metadata-admission-audit.md) · [Evidence](r219-validation-evidence.txt) · [R218 delta](r218-map.md) · [Generated static inventory](generated-file-map.md)

| Module | Direct dependencies | Consumers |
|---|---|---|
| [architectureMetadataRecords.ts](../../../../src/planet/architectureMetadataRecords.ts) | [architectureAsset.ts](../../../../src/planet/architectureAsset.ts) (type); producer contracts named in audit | [architectureResultOwners.ts](../../../../src/planet/architectureResultOwners.ts); [architectureStore.ts](../../../../src/planet/architectureStore.ts) |
| [architectureResultOwners.ts](../../../../src/planet/architectureResultOwners.ts) | architectureAsset.ts (type); architecturePacketShape.ts; architectureMeshFinite.ts; architectureCollisionRecords.ts; architectureMetadataRecords.ts | architectureStream.ts; admission regression suites |
| [architectureStore.ts](../../../../src/planet/architectureStore.ts) | narcoIndexedDb.ts; architectureAsset.ts; architecturePacketShape.ts; architectureMeshFinite.ts; architectureCollisionRecords.ts; architectureMetadataRecords.ts | architectureBake.ts; architectureArchive.ts; scripts/bakeArchitecture.ts; cache and metadata regression suites |
| [architecture-metadata-admission.ts](../../../../tests/architecture-metadata-admission.ts) | node:assert/strict; architectureResultOwners.ts; architectureStore.ts; architectureAsset.ts (type); architecture-packet-fixture.ts | [architecture-stream.ts](../../../../tests/architecture-stream.ts) |
| [architecture-stream.ts](../../../../tests/architecture-stream.ts) | Existing integration and dynamic regression imports; new architecture-metadata-admission.ts | scripts/validateGeometry.mjs |

Runtime path: worker response -> owner gate -> metadata scan -> existing post-validation deadline -> plan merge; stored/archived packet -> packetChecksum -> metadata scan -> unchanged digest verification -> accepted packet or existing reconstruction path. Metadata scan has no ownership or mutation side effects. Cross-owner identity and nonliteral/runtime semantic edges remain unverified. Full repository AST rescan pending.
