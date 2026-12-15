# R216 dependency delta

[Audit](r216-cache-admission-audit.md) · [Evidence](r216-validation-evidence.txt) · [R215 map](r215-map.md) · [Inventory](generated-file-map.md)

| File | Direct dependencies | Consumers |
|---|---|---|
| [architectureStore.ts](../../../../src/planet/architectureStore.ts) | [architecturePacketShape.ts](../../../../src/planet/architecturePacketShape.ts), [architectureAsset.ts](../../../../src/planet/architectureAsset.ts), [narcoIndexedDb.ts](../../../../src/world/narcoIndexedDb.ts), Web Crypto | [architectureBake.ts](../../../../src/planet/architectureBake.ts), [architectureArchive.ts](../../../../src/planet/architectureArchive.ts), [architecture-stream.ts](../../../../tests/architecture-stream.ts), [architecture-cache-admission.ts](../../../../tests/architecture-cache-admission.ts), [bakeArchitecture.ts](../../../../scripts/bakeArchitecture.ts) |
| [architecture-cache-admission.ts](../../../../tests/architecture-cache-admission.ts) | architectureStore.ts, architectureAsset.ts (type), [architecture-packet-fixture.ts](../../../../tests/architecture-packet-fixture.ts), node:assert/strict, node:crypto | architecture-stream.ts |
| [architecture-stream.ts](../../../../tests/architecture-stream.ts) | R215 map plus new cache regression | [validateGeometry.mjs](../../../../scripts/validateGeometry.mjs) |

Store read → checkedPacket → packetChecksum → shared shape gate → legacy digest or explicit error → existing per-owner bake fallback. Archive decode follows checkedPacket too. Worker admission retains R215 gate independently. Full dependency regeneration not executed.
