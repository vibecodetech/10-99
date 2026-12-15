# R217 — incremental dependency map

[Audit](r217-release-audit.md) · [Evidence](r217-validation-evidence.txt) · [R215 map](r215-map.md) · [R216 map](r216-map.md) · [Inventory](generated-file-map.md)

| Module | Dependencies | Consumers |
|---|---|---|
| [architectureMeshFinite.ts](../../../../src/planet/architectureMeshFinite.ts) | [architectureAsset.ts](../../../../src/planet/architectureAsset.ts) (type), [architecturePacketShape.ts](../../../../src/planet/architecturePacketShape.ts) | [architectureResultOwners.ts](../../../../src/planet/architectureResultOwners.ts), [architectureStore.ts](../../../../src/planet/architectureStore.ts) |
| architectureStream.ts | architectureResultOwners.ts, monotonic clock | narcoChunk3dManager.ts, architecture-worker-lifecycle.ts |
| [architecture-finite-admission.ts](../../../../tests/architecture-finite-admission.ts) | architectureResultOwners.ts, architectureStore.ts, architecture-packet-fixture.ts, node:assert/strict | [architecture-stream.ts](../../../../tests/architecture-stream.ts) |

Full inventory regeneration requires complete checkout. Shape and finite checks are separate. Worker path checks deadline after validation; persistent path checks shape/finite values before digest. No new scene ownership or asset format.
