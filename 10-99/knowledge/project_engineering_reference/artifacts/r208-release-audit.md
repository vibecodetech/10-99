# R208 · Shared mesh lighting and primitive construction

**Implemented in source · hosted and player acceptance tracked separately**  
14 December 2026, America/Belize. Release 0.1.151-alpha. R206 and R207 were uncommitted. R208 is the single cumulative publication. Restart the counter after verified branch advancement.

## Provenance and acceptance

The [R205 baseline](r205-release-audit.md) at 009fff95ce06684e1a64f69c9d3dfc1f46857e6e matched successful Cloudflare build 56fb4c6f-67d2-43d9-95d4-97a9e122840c. Deployment 435663d7-17e0-466a-a02c-2f6701ca5bb2 served version 52cac9e6-9cc9-4c97-b43c-117a99562efd at 100% at baseline. No GitHub push runs were returned. One active hourly monitor was found.

Recovered the R199 archive at 887b0fa and refreshed changed source, tests, scripts and release files from GitHub through R205, checking returned blob IDs. Git transport certificate validation failed. The committed tree builds on the preserved R207 staging tree e4882a9e3ae76b7c54c76f8dc0ea79c096db8125. The recovery ZIP passed all 11 listed checksums. The runner and both recovered tests and primitive matched the staged object IDs in the [receipt and reproduction material](r208-reproduction.txt). The repository path validator and R158 migration designate 10-99/knowledge as the live hub. Do not create a second, divergent legacy root.

## Decision and defect

- [R206 box construction](r206-mesh-box-audit.md) reuses horizontal corners and top/bottom heights. The five-face contract is intentional. Recovered tests passed both before and after R208. Their reference uses the same quad writer. The separate archived benchmark compares to the original R205 writer with exact position, UV and color comparisons and absolute normal tolerance below 1e-9.
- [R207 disk audit](r207-disk-normal-audit.md) corrected fan lighting. The turf in [the roundabout builder](../../../../src/planet/chunkRoundaboutBuilder.ts) has a 0.52 m rise. Flat junction pads and cylinder caps retain upward normals. The worst legacy error of 63.43 degrees comes from a synthetic stress case.
- R208 reproduced a second problem in [pushQuadUV](../../../../src/planet/meshQuadBuffer.ts). The old cross product ignored corner C. For the raised test corner the first triangle returned (0, 1, 0) instead of approximately (−0.4472, 0.8944, 0). A tapered panel with coincident corners could also lose its surviving face normal. Compute AB × AC and AC × AD independently, reusing the magnitude only for identical vectors. Keep positions, A–C diagonal, vertex order, UV and color counts, original collision surfaces and native assets. Zero-area triangles get a zero normal. Callers own finite dimensions. There is no location switch, cache migration, new gameplay input or service dependency.

## Reproduction and results

[Raw evidence](r208-validation-evidence.txt) · [Harnesses and recovery](r208-reproduction.txt) · [Source and tests](r208-map.md)

| Check | Result | Limits |
|---|---|---|
| Box, disk, quad | PASS | 4,099 boxes, 2,700 fan faces, 110 independently evaluated quad/panel triangles |
| Geometry and source | PASS 244/244 across local runs | Node 24.24.0 native strip then transform with type-only import adaptation. No test assertion changed. |
| Unit and Python diagnostics | PASS 16 and 34 | Python checks exercise browser reporting code only |
| Release, knowledge paths, world | PASS | 6 packaged files, 5,382 chunk records. Local tracked inventory was reconstructed. |
| Offscreen GLES | PASS | Mesa llvmpipe, two RGB normal probes on one synthetic quad |
| Timing | Experimental | R205 142.43 ms vs R208 138.44 ms mean per 24,594 boxes. Six noisy pairs under concurrent load. No general speedup established. |
| Pinned lint, build, browser and owner | Pending at publication | Chromium target missing. Hosted build retains full npm validation. |

## Open work and smoke

Verify exact commit in Cloudflare build and active deployment before claiming a live fix. On entry record cold/warm latency, CPU chunk timings, RAM and frame time. Inspect raised roundabout turf, flat junctions, sloped sidewalks, curbs and tapered structures under moving light. Check both sides for seams and missing faces. Repeat Swing Bridge at 17.495376, −88.186983 and BelCan center and sidewalk rays against actual actor support. Local Swing Bridge 4.15 m sample had 0.00019035 m mesh delta. That probe alone cannot close the historical owner report. Keep visual, source-authority, strict precision, terrain, water, buildings, lane continuity, clearance, vehicle and player acceptance open. No whole-milestone percentage or ETA follows from passing these suites.

[Complete register](milestone-1-master-repair-register-r208.txt) · [Continuation](continuation-state.md) · [Roadmap](physical-world-roadmap.md) · [Operations](operations.md) · [Construction](unified-construction.md) · [Hub](../README.md) · [Release](../../../../CHANGELOG.md) · [Backend](../../../../CHANGELOG_BACKEND.md) · [Frontend](../../../../CHANGELOG_FRONTEND.md)
