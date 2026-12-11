# R169 — shared collision-query admission dependency delta

| Module | Ownership and contract | Direct consumers |
|---|---|---|
| [collisionQueryInput.ts](../../../../src/planet/collisionQueryInput.ts) | Pure canonical coordinate, finite signed height, finite nonnegative radius guards; no source or index ownership; exports requireCollisionPosition, requireCollisionHeight, requireCollisionRadius; standard Number/Math only | [worldCollisionSystem.ts](../../../../src/planet/worldCollisionSystem.ts) |
| [worldCollisionSystem.ts](../../../../src/planet/worldCollisionSystem.ts) | Public physical-query admission before lookup, delegates valid requests to existing geometry and horizontal resolver; no new export | Existing consumers retained, new [collision-query-admission.ts](../../../../tests/collision-query-admission.ts) |
| [collision-query-admission.ts](../../../../tests/collision-query-admission.ts) | Controlled positive/negative actual registry input fixtures, imports worldCollisionSystem and [localWgs84Metric.ts](../../../../src/geodesy/localWgs84Metric.ts), external node:assert/strict | [validateGeometry.mjs](../../../../scripts/validateGeometry.mjs) test-list execution (manual non-import edge) |
| [validateGeometry.mjs](../../../../scripts/validateGeometry.mjs) | Existing runner, adds fixture once; no literal import change | Existing npm validation/build path |

Three new literal local edges, two new authored rows. 910 rows, 3573 literal local edges. Physical LOC: helper 33, registry 469, fixture 109, runner 147. Incremental exact static-map reconciliation, no fresh full pinned AST or semantic runtime graph. Existing runtime player, vehicle, camera, developer and terrain query consumers remain wired to the registry. No native source edits or package additions. [Map](generated-file-map.md) · [Audit](r169-collision-query-audit.md) · [Evidence](r169-validation-evidence.txt) · [R168 delta](r168-dependency-delta.md).
