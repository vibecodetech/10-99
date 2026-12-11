# R166 — vertical support dependency and ownership delta
| Owner | Contract | Consumers |
|---|---|---|
| [pedestrianDeckSupport.ts](../../../../src/planet/pedestrianDeckSupport.ts) | Barycentric containment; per-face height admission then highest/lowest reduction; SurfaceElevationSelection, eligibleSurfaceElevation | surfaceTopElevation, roof and slab queries; default diagnostic highest unchanged |
| [surfaceTopElevation.ts](../../../../src/planet/surfaceTopElevation.ts) | Shared strip/disk physical top query; optional selection on triangle or legacy scalar | worldCollisionSystem |
| [buildingRoofSupport.ts](../../../../src/planet/buildingRoofSupport.ts) | Eligible roof top; unbounded volume top remains | registry, cameraObstruction |
| [buildingSlabCollision.ts](../../../../src/planet/buildingSlabCollision.ts) | Per-face camera interval, first crossed underside | registry |
| [worldCollisionSystem.ts](../../../../src/planet/worldCollisionSystem.ts) | L3 registry owns vertical reach, lowest ground seating, highest eligible support, spawn and cover exceptions | player, vehicle, camera and local terrain consumers (existing edges) |
| [layered-surface-support.ts](../../../../tests/layered-surface-support.ts) | Independent controlled geometry and actual registry grouping regression | [validateGeometry.mjs](../../../../scripts/validateGeometry.mjs) (runtime test-list edge) |
No new dependency packages, public assets, horizontal geometry or source identity changes. Map 905 authored/3564 literal edges, seven changed/new files AST scanned with local TS 5.8.3, reverse edges recomputed, unchanged source rows retained; no fresh full pinned AST or complete runtime symbol graph. [Audit](r166-layered-support-audit.md) · [Evidence](r166-layered-support-evidence.txt) · [Map](generated-file-map.md) · [Register](milestone-1-master-repair-register-r166.txt).
