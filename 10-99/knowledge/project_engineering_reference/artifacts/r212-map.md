# R212 dependency delta (candidate; full inventory regeneration pending)

[Prior full map](r211-map.md) · [Audit](r212-architecture-seam-audit.md) · [Evidence](r212-validation-evidence.txt) · [Register](milestone-1-master-repair-register-r212.txt)

| Module | Change | Verified direct consumers |
|---|---|---|
| [architectureDemand.ts](../../../../src/planet/architectureDemand.ts) | exports pure architectureLongitudeOffset(lon,reference): degrees, valid WGS84 endpoints; detailMask calls it | architectureStream.ts, tests/architecture-stream.ts; existing offline bake imports demandCell/detailMask |
| [architectureStream.ts](../../../../src/planet/architectureStream.ts) | uses helper only at existing movement overlap guard; owns worker ticket and selection | narcoChunk3dManager.ts, tests/architecture-stream.ts |
| [architecture-stream.ts](../../../../tests/architecture-stream.ts) | seam and ordinary longitude controls; existing worker fixture | scripts/validateGeometry.mjs |

No new imports outside existing demand→stream edge, packages, mesh schemas or data ownership. R211 generated inventory is historical until regenerated against the cumulative source. Exact full semantic/runtime graph remains outstanding.
