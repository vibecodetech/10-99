# R200 incremental dependency delta

- chunkConstructionProfile.ts adds fixed ChunkMeshPhase and CHUNK_MESH_PHASES, private partition and enterMesh, report meshPhaseMs. New type-only consumer chunkGpuCandidate.ts; other consumers unchanged.
- chunkGpuCandidate.ts adds optional profiler type/parameter and 14 phase boundary calls; no physical reorder. narcoChunk3dManager.ts forwards existing optional profile. No normal-frame profile allocation.
- tests/chunk-construction-profile.ts extends deterministic outer/inner checks. tests/resident-building-road-context.ts adds independent real call-order/aggregate/warm checks. Parser/test same imports, new fixed MESH_PHASES constant and validation. Browser evidence consumer unchanged. docs/browser-smoke.md describes partition semantics.
- Static map seven updated code rows and manager LOC review footer; 984 rows preserved. Type-only edge added in both directions; cross-language JSON contract manually documented here. Full source scan, dynamic/semantic mapping still outstanding.

[R200 construction breakdown audit](r200-construction-breakdown-audit.md) · [R200 validation](r200-validation-evidence.txt) · [R199 hosted evidence](r200-r199-hosted-evidence.txt) · [R200 dependency delta](r200-dependency-delta.md) · [Complete R200 repair register](milestone-1-master-repair-register-r200.txt).
