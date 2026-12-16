# R236 — staged dependency and ownership delta

[Audit](r236-audit.md) · [Evidence](r236-validation-evidence.txt) · [R235 delta](r235-map.md) · [Existing full map](generated-file-map.md). Paths are repository-relative. Manually inspected affected edges; no full generated inventory claim.

| Module | Dependencies | Consumers | Contract |
|---|---|---|---|
| `src/planet/terrainConstraintIntersection.ts` | none | `canalTerrainGrade.ts`, `tests/terrain-feature-refinement.ts`; types in `localCanalMask.ts`, `terrainBoundaryMesh.ts` | finite inclusive ring edge discovery in local metres |
| `src/planet/terrainBankTransition.ts` | none | `canalTerrainGrade.ts`, `localEnvironment.ts`, `tests/terrain-feature-refinement.ts` | C1 compact weight; dry sample only, no seating bypass |
| `src/planet/canalTerrainGrade.ts` | two new pure modules | `localCanalMask.ts`, `canalMaskSections.ts` (type), `localEnvironment.ts`, tests | one finite polygon index serves hidden grade, edge discovery and dry transition |
| `src/planet/canalMaskSections.ts` | existing topology and grade section type | `localCanalMask.ts`, existing ring consumers | bank marker distinguishes open concrete from wet ribbon |
| `src/planet/localCanalMask.ts` | existing grade field, constraint triangle type | `localEnvironment.ts`, `tests/local-canal-mask-transaction.ts` | same published finite field/raster ownership; retained on mask failure |
| `src/planet/terrainBoundarySubdivision.ts` | no runtime imports | `terrainBoundaryMesh.ts`, `tests/terrain-feature-refinement.ts` | optional feature predicate, existing conforming midpoints and whole-pass cap |
| `src/planet/terrainBoundaryMesh.ts` | existing subdivision, new triangle type | `localEnvironment.ts`, existing mesh callers | finite feature discovery even with homogeneous base labels |
| `src/planet/localEnvironment.ts` | grade field via mask; bank transition helper | existing scene/physical fallback | masked grade or dry transition before ordinary seating, then refine shared mesh |
| `tests/terrain-feature-refinement.ts` | three new/patched geometry modules plus subdivision, assert | `scripts/validateGeometry.mjs` | independent positive/negative geometry and transition controls |

Data flow: resolved canal segments → finite wet and open-wall polygons → staged mask and grade index → sampled hidden grade / bounded dry transition + finite-edge query → conforming refinement → shared Float32 render and local support geometry. Raw physical water source remains separate; exact mesh/physical admission and GPU still require integration checks. Full map regeneration and dynamic relationship inventory remain pending.
