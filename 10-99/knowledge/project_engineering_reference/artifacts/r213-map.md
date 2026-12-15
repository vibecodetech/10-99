# R213 dependency and ownership delta

[Audit](r213-worker-lifecycle-audit.md) · [R212 map](r212-map.md) · [Inventory](generated-file-map.md) · [Evidence](r213-worker-lifecycle-evidence.txt)

| File | Responsibility | Edges |
|---|---|---|
| [architectureStream.ts](../../../../src/planet/architectureStream.ts) | Monotonic worker admission, destination/movement ticket lifecycle | Existing demand, overlap, source snapshots, job and packet interfaces unchanged; consumer narcoChunk3dManager.ts; new lifecycle regression consumes stream |
| [architecture-worker-lifecycle.ts](../../../../tests/architecture-worker-lifecycle.ts) | Deterministic deadline, supersession and cleanup tests | node:assert/strict, architectureStream.ts, architectureAsset.ts (type), worldRegistryTypes.ts (type); invoked by architecture-stream.ts |
| [architecture-stream.ts](../../../../tests/architecture-stream.ts) | Existing paired architecture geometry/archive regression entry | Awaits lifecycle test after R212 overlap test; existing geometry runner unchanged |

No additional runtime imports or package dependencies. Clock and timer are existing browser globals. Full AST and semantic/native mapping remains pending; incrementally maintained literal map only.
