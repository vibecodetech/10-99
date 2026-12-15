# R218 dependency delta (incremental, not a full scan)

| Owner | Dependencies | Consumers |
|---|---|---|
| `src/planet/collisionIndexAdmission.ts` | collisionQueryInput.ts; worldCollisionTypes.ts; pedestrianDeckSupport.ts (types) | worldCollisionIndex.ts; architectureCollisionRecords.ts; collision tests |
| `src/planet/architectureCollisionRecords.ts` | architectureAsset.ts (type); collisionIndexAdmission.ts | architectureResultOwners.ts; architectureStore.ts |
| `src/planet/architectureResultOwners.ts` | architectureAsset.ts (type); architecturePacketShape.ts; architectureMeshFinite.ts; architectureCollisionRecords.ts | architectureStream.ts; packet tests |
| `src/planet/architectureStore.ts` | architectureAsset.ts; architecturePacketShape.ts; architectureMeshFinite.ts; architectureCollisionRecords.ts; existing digest/DB helpers | architecture bake/archive/stream consumers; cache tests |
| `tests/architecture-collision-admission.ts` | architectureResultOwners.ts; architectureStore.ts; collisionIndexAdmission.ts; architecture-packet-fixture.ts; architectureAsset.ts (type); node:assert/strict | tests/architecture-stream.ts |
| `tests/architecture-stream.ts` | existing imports and dynamic import of architecture-collision-admission.ts | existing architecture regression runner |

[Prior generated inventory](generated-file-map.md) · [Audit](r218-collision-record-audit.md) · [Evidence](r218-validation-evidence.txt). Full global map rebuild and semantic edges remain pending.
