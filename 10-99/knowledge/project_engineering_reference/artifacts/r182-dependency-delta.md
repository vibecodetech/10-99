# R182 scoped bidirectional dependency map

| Module | Direct dependencies | Consumers/runtime linkage | Public surface |
| --- | --- | --- | --- |
| [provisionalClimate.ts](../../../../src/geospatial/provisionalClimate.ts) | [noise.ts](../../../../src/geospatial/noise.ts) smoothstep | [biomeClassifier.ts](../../../../src/geospatial/biomeClassifier.ts), [provisional-climate.ts](../../../../tests/provisional-climate.ts) | sampleProvisionalMoisture |
| [terrestrialBiomePalette.ts](../../../../src/geospatial/terrestrialBiomePalette.ts) | noise.ts smoothstep | biomeClassifier.ts, provisional-climate.ts | TerrestrialBiome, TerrestrialBiomePresentation, terrestrialBiomePresentation |
| biomeClassifier.ts | [types.ts](../../../../src/types.ts) BiomeType type, noise.ts, provisionalClimate.ts, terrestrialBiomePalette.ts | [geospatialPipeline.ts](../../../../src/geospatial/geospatialPipeline.ts), provisional-climate.ts | BiomeResult, classifyBiome |
| provisional-climate.ts | node:assert/strict, provisionalClimate.ts, terrestrialBiomePalette.ts, biomeClassifier.ts | [validateGeometry.mjs](../../../../scripts/validateGeometry.mjs) child-process suite name | regression entry |
| validateGeometry.mjs | node:child_process; suite registry | package.json test:geometry, Cloudflare build:pages via validate | CI runner |

Existing geospatialPipeline.sampleTerrain supplies shared physical sample and climate noise, then biomeClassifier; presentation consumers include terrainTile, local terrain and foliage. samplePhysicalTerrain/sampleElevation bypass classifier. Height, hydrology, geometry and collision code unchanged. No new external packages/assets. R182 code sparse tree 46291aed3ceed5a44aeca78de09b4931ce9587f7, not full tree. Full AST regeneration not performed; exact full checkout/dependency environment unavailable. Historical map preserved; scoped delta supersedes affected rows, unresolved semantic/runtime relationships not inferred. [Audit](r182-climate-audit.md) · [Evidence](r182-validation-evidence.txt) · [R181 delta](r181-dependency-delta.md).
