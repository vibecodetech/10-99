# R190 — world-entry CPU performance

R190 / v0.1.145-alpha cumulative R188–R190. Owner reports fast title, 5–10 minute world entry; defect OPEN. R187 exact 1549-file tree, R189 20/20 source overlay and locked Three.js 0.186.1 verified. Seven actual R189 integration suites PASS. Shared physical-only DEM projection and bounded 32768-entry LRU remove redundant work without changing tested terrain height, hydrology or physical geometry. Physical parity 2062/2062. Paired 600 archived buildings, identical full neighborhood context: 13428.858972 to 8748.583636 ms, evaluations 640882 to 317122, 599 colliders each, identical SHA256 06a130e0ff2b3e41d53ff99ab2ba81bc6dadc3b007d0e1a367be1d95ab21e8ea. Single CPU experiment, not end-to-end browser timing. Alternate-loader broad replay 229/235 PASS, five missing three-mesh-bvh, one bridge-parity timeout. Scoped strict tsc PASS; full pinned app/build not locally run. Six world artifacts, 5382 records zero failures. Release identity/ledger/notes checks PASS. Static map 974 authored files/3695 direct edges. No permanent asset or dependency version changes. Hosted full validation and actual player entry remain separate gates. Historical precision FAIL/BLOCKED, 8/139 partial, 0 formal, 118 aliases; source registry last 5/20.

## Root cause
Six populated Swing Bridge source chunks: 12686 buildings, 1755 road records, 1652 unique roads. Instrumented old builder took 160995 ms for bz_r89_c57 (6254 buildings) and 70580 ms for bz_r89_c58 (1718 buildings); run intentionally interrupted before full neighborhood completed. Physical construction is synchronous before handoff. DEM-backed elevation queries redundantly computed presentation mask/noise; saturated memo bypassed new samples.

## Source and tests
- [Shared sampler](../../../../src/geospatial/terrainSampleCore.ts)
- [Physical API routing](../../../../src/geospatial/geospatialPipeline.ts)
- [Bounded memo](../../../../src/planet/constructionElevationMemo.ts)
- [Physical parity](../../../../tests/terrain-physical-projection.ts)
- [Memo dependency regression](../../../../tests/construction-elevation-dependencies.ts)
- [Actual archived building benchmark](../../../../scripts/benchmarkWorldEntry.ts)
- [Regression runner](../../../../scripts/validateGeometry.mjs)

## Next gate
Profile complete physical entry, topology, mesh/collider publication, GPU upload and first playable frame. Investigate deterministic persistent compiled construction packets keyed by source/build/dependency identity, preserving exact geometry and collision parity and L2 provenance. If incremental preparation needed, retain actor-support and generation ownership gates. No skipped physical support or permanent data deletion. Measure cold/warm actual browser entry and hardware. This next architecture is planned, not implemented.

[Evidence](r190-validation-evidence.txt) · [Dependency delta](r190-dependency-delta.md) · [Register](milestone-1-master-repair-register-r190.txt) · [Prior reconciliation](r189-continuity-reconciliation.md) · [Handoff](continuation-state.md)
