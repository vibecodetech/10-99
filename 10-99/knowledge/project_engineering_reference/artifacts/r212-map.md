# R212 source and ownership delta

[Audit](r212-stream-overlap-audit.md) · [R211 runtime edges](r211-map.md) · [Generated inventory](generated-file-map.md) · [Evidence](r212-stream-overlap-evidence.txt)

| File | Responsibility | Dependencies / consumers |
|---|---|---|
| [architectureDemandOverlap.ts](../../../../src/planet/architectureDemandOverlap.ts) | Pure angular overlap guard | Type DetailCell from architectureDemand; used by ArchitectureStream.resolve and architecture-stream-overlap test |
| [architectureStream.ts](../../../../src/planet/architectureStream.ts) | Existing destination/movement worker and packet ownership | Calls guard only after validated demandCell. Existing manager and worker relationships unchanged. |
| [architecture-stream-overlap.ts](../../../../tests/architecture-stream-overlap.ts) | Independent periodic oracle and mocked lifecycle | Depends on guard, stream, NarcoChunkData type and node:assert/strict; consumed via awaited dynamic import by architecture-stream test |
| [architecture-stream.ts](../../../../tests/architecture-stream.ts) | Existing geometry/archive suite entry point | Adds awaited overlap suite after original tests. Existing validateGeometry runner remains unchanged. |

Only admission geometry (angular comparison) changes. No world, packet, archive, physical or rendering format change. Full semantic AST/runtime/native scan still pending.
