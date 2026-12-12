# R196 dependency delta
- [chunkResidencyPlan.ts](../../../../src/planet/chunkResidencyPlan.ts) 94 physical lines; type-only import residentAssetSignature; exports residentChunkAssetSignature, owns exact tuple assembly.
- [narcoChunk3dManager.ts](../../../../src/planet/narcoChunk3dManager.ts) 545 physical lines, approximately 384 governed lines excluding comment/blank; import comparator/type; same transactional publication and lifecycle.
- [residentAssetSignature.ts](../../../../src/planet/residentAssetSignature.ts) 21 lines; reverse consumers plan, manager, new regression and three updated fixtures.
- [resident-asset-signature.ts](../../../../tests/resident-asset-signature.ts) 78 lines; imports comparator, plan, corridor types and registry types. Reverse edges updated.
- Three fixture maps use tuple type only: [transaction](../../../../tests/chunk-replacement-transaction.ts), [access](../../../../tests/resident-building-access-context.ts), [road](../../../../tests/resident-building-road-context.ts).
- [Runner](../../../../scripts/validateGeometry.mjs) 169 lines, dispatch registration not a literal import. 239 suites retained. [Map](generated-file-map.md) 980 rows incremental, no full scanner or semantic mapping claim.
- [R195 delta](r195-dependency-delta.md) · [R194 delta](r194-dependency-delta.md) · [R196 audit](r196-release-audit.md).
