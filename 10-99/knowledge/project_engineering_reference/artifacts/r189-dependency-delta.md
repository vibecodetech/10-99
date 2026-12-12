# R189 — bootstrap ownership and static dependency map

[Regenerated static map](generated-file-map.md): 967 authored paths, 3672 direct edges, six changed rows, two additions, zero removed; exact Git blob be2222623aa9ccfac020d400199eb4e670287238. AST parser TS5.8.3, semantic/native/dynamic and Python/CI runtime edges manual. Preserve [R188 delta](r188-dependency-delta.md) and [R187 delta](r187-dependency-delta.md).

| File / symbol | Depends on | Consumers |
|---|---|---|
| [bootstrapMirrorBatch.ts](../../../../src/world/bootstrapMirrorBatch.ts) / BootstrapMirrorBatch, StageBootstrapMirror | ECMAScript timers/promises | [narcoWorldRepo.ts](../../../../src/world/narcoWorldRepo.ts), [narcoRepoStorage.ts](../../../../src/world/narcoRepoStorage.ts), [bootstrap-mirror-readiness.ts](../../../../tests/bootstrap-mirror-readiness.ts) |
| narcoRepoStorage.ts / loadCachedJson, loadCachedBinary, loadCachedRaster | existing narcoIndexedDb, artifactIntegrity, worldRegistryTypes; stage type | narcoWorldRepo.ts |
| narcoWorldRepo.ts / bootstrap | prior dependencies plus BootstrapMirrorBatch | [index.ts](../../../../src/index.ts), geospatialPipeline.ts, existing repository consumers, new test |
| bootstrap-mirror-readiness.ts | node:assert/strict, node:fs, actual repository/batch, record types, archived world bytes | [validateGeometry.mjs](../../../../scripts/validateGeometry.mjs) |
| validateGeometry.mjs | existing 230 suites plus new regression | package.json test:geometry, validate, hosted build |

Runtime: overlap manifest transport and fallback pointer read → verify six immutable artifacts and parse/decode → publish coherent runtime world → schedule optional versioned mirror batch → if every write succeeds advance offline pointer, otherwise keep prior pointer and report. No runtime wait on optional writes; no physical readiness or L1/L2 deletion. See [audit](r189-bootstrap-mirror-audit.md) · [evidence](r189-validation-evidence.txt) · [raw](r189-raw-validation.txt).
