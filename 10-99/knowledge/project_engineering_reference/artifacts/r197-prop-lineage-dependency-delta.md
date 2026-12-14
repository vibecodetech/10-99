# R197 incremental dependency delta

- [src/planet/chunkUrbanPropsBuilder.ts](../../../../src/planet/chunkUrbanPropsBuilder.ts) 433→442 physical lines.
- [src/planet/chunkGpuCandidate.ts](../../../../src/planet/chunkGpuCandidate.ts) 315→319 physical lines.
- [tests/urban-detail-repair.ts](../../../../tests/urban-detail-repair.ts) 121→142 physical lines.
- Remove one direct runtime import edge chunkGpuCandidate.ts → propBuildingClearance.ts and reciprocal consumer edge. Candidate already imports chunkUrbanPropsBuilder.ts; result contract carries building-only closure. Existing runtime occupancy call remains unchanged. Test reads candidate source as explicit non-import relationship. No new registered suite; 239 retained. Full semantic/native and governed LOC audit remain pending.

[Map](generated-file-map.md) · [Audit](r197-shared-prop-clearance-audit.md) · [Prior delta](r196-dependency-delta.md).
