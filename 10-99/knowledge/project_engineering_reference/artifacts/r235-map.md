# R235 — staged dependency and ownership delta

[Audit](r235-audit.md) · [Evidence](r235-validation-evidence.txt) · [Existing map](generated-file-map.md). This is a manually verified affected-edge delta, not complete regenerated repository inventory. All paths below relative to repository root. Existing consumers retained.

| Producer / module | New dependency | New consumer | Contract |
|---|---|---|---|
| `src/planet/bankClearanceWidth.ts` | none | `src/planet/channelRoadClearance.ts`, `tests/canal-terrain-grade.ts` | finite half-width selection, rail independence for canals |
| `src/planet/canalTerrainGrade.ts` | none | `src/planet/canalMaskSections.ts` (type), `src/planet/localCanalMask.ts`, `src/planet/localEnvironment.ts`, `tests/canal-terrain-grade.ts`, `tests/micro-terrain-seating.ts` | finite shared polygon grade index, masked sample conversion |
| `src/planet/canalMaskSections.ts` | `canalTerrainGrade.ts` (type) | `localCanalMask.ts` | graded polygon generator, compatibility ring projection |
| `src/planet/localCanalMask.ts` | `canalTerrainGrade.ts`, `canalMaskSections.ts` | `localEnvironment.ts`, `tests/local-canal-mask-transaction.ts` | detached raster + grade publication, requireMaskedGrade |
| `src/planet/localEnvironment.ts` | `canalTerrainGrade.ts` | existing scene / physical consumers | marked local patch sample only; unchanged raw physical queries |
| `src/planet/microTerrainGeometry.ts` | none new | existing consumers, `tests/micro-terrain-seating.ts` | optional hidden sample marker; ordinary samplers compatible |
| `tests/canal-bank-seams.ts` | `channelRoadClearance.ts` | `scripts/validateGeometry.mjs` | positive wall spans and actual overlap negative controls |
| `scripts/validateGeometry.mjs` | test invocation `tests/canal-terrain-grade.ts` | existing validation chain | new regression admission |

Flow: resolved source segments → shared grade polygons → staged canvas + grade field → masked hidden terrain vertex → existing terrain refinement and mesh/BVH → shader discard and physical mask. Physical source beds remain on the ordinary source path. Bank clearance → bank spans → emitted wall/coping/rail geometry and shared mask sections. Full bidirectional inventory and dynamic runtime relationships require regeneration on recovered checkout.
