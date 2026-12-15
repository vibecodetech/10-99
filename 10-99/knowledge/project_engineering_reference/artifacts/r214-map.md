# R214 dependency and ownership delta

[Audit](r214-release-audit.md) · [R213 map](r213-map.md) · [Inventory](generated-file-map.md) · [Evidence](r214-validation-evidence.txt)

| File | Responsibility | Edges |
|---|---|---|
| [architectureResultOwners.ts](../../../../src/planet/architectureResultOwners.ts) | Pure worker-batch owner admission | Type ArchitecturePacket from architectureAsset.ts; consumer architectureStream.ts |
| [architectureStream.ts](../../../../src/planet/architectureStream.ts) | Worker lifecycle and owner-scoped result merge | Calls matchesArchitectureOwners; consumer narcoChunk3dManager.ts; regression architecture-result-owners.ts |
| [architecture-result-owners.ts](../../../../tests/architecture-result-owners.ts) | Full and incremental owner-admission regressions | Depends on stream, packet and registry types, node:assert/strict; awaited by architecture-stream.ts |
| [architecture-stream-overlap.ts](../../../../tests/architecture-stream-overlap.ts) | Existing angular and seam lifecycle tests | Mock response supplies expected packet owner markers; all original assertions retained |
| [architecture-stream.ts](../../../../tests/architecture-stream.ts) | Existing geometry and archive regression entry | Awaits all three scoped regression modules; scripts/validateGeometry.mjs unchanged |
| [releaseVersion.ts](../../../../src/releaseVersion.ts) | Version identity | Package, lock, bundled notes and three changelogs synchronized; existing preflight gate unchanged |

Incremental literal inventory only. Complete semantic function/call, native link and runtime graph still pending.
