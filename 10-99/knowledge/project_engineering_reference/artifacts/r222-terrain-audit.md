# R222 terrain joins and coastline ownership

[Hub](../README.md) · [R221](r221-door-audit.md) · [R183 topology](r183-terrain-topology-audit.md) · [R213 repository record](r213-worker-lifecycle-audit.md) · [Roadmap](physical-world-roadmap.md) · [Quality](quality-register.md) · [Reconstruction](world-reconstruction.md) · [Operations](operations.md)

## R222 · Terrain joins · 15 December 2026 America/Belize · uncommitted 2/2

R220 remains live at 7ed38b8341b5d991730eb37937e0c6724b36c51e. R221 door ownership and R222 terrain changes are cumulative. R222 resolves competing coastline sources, rebuilds five architecture packets under v2 and refines mixed edges on the shared local render and support mesh. CPU validation includes 680 matched waterfront observations and 5,382 world records. Maximum measured shoreline offset 1.068 m. Browser, GPU, narrow unresolved features, distant LOD and performance remain open. R223 is the cumulative commit round. Recheck branch, validate, update release identity and all three changelogs, then verify CI and deployment.

[Audit](r222-terrain-audit.md) · [Evidence](r222-validation-evidence.txt) · [Comparison](r222-shoreline.png) · [Map](r222-map.md) · [Full register](milestone-1-master-repair-register-r222.txt)

### Historical reconciliation

The supplied 108.87 s recording displays v0.1.152-alpha. The opening view at Fuller’s Lane and the Barrack Road pass around 11–22 s show offshore strips and repeated sawteeth. Marine Parade around 33–44 s shows irregular margins. The later streets and water crossings around 78–100 s need a separate road and channel acceptance pass. A recording of this earlier build cannot verify the current candidate. The supplied R213 terrain notes differ from the canonical R213 worker lifecycle record. All three reported false-sea values reproduced on the R220 sources plus R221. The broader shoreline work, architecture v2 keys and editor described there could not be assumed present. No administrator editor or reporter work is claimed here.

### Root causes and decision

**D1 · Source ownership.** The nearest segment could be an obsolete startup chord across an inlet, even after the detailed way loaded. Older overview polylines also competed. The corrected startup chain uses 12 directed archived ways, keeping only the uncovered extension provisional. For any world region, CoastCoverage tracks source precedence per directed interval. Different IDs require an ordered simplification including exact endpoints. An independently identified detailed revision may update the intermediate nodes. Never supersede by proximity alone. Closed rings and revised endpoints require additional evidence. At a shared finite endpoint the directed ECEF turn resolves the outside wedge. Complex junctions and polar coverage remain open.

**D2 · Triangulation.** The 620 m local grid has 9.6875 or 4.84375 m original spacing. Interpolating from land to the bed across an entire face lets relative heights displace the visible intersection. All active patches use the same edge admission, without coordinate exceptions. Tag wet, ordinary dry and lowered support vertices. Preserve the 8 cm seating policy. Subdivide mixed faces, sharing midpoints with their neighbors before the final crossing search. Reuse the two bracketing vertices on either side of every crossed edge. The unrefined chart remains the native review input. Use the refined mesh for rendering and the dry triangle BVH. Decline mixed and masked support as before. A failed chart, candidate, BVH or revision check withdraws the patch. Disposal follows geometry ownership.

**D3 · Persisted architecture.** Changed terrain alters derived foundations and openings. Rebuilt at 17.4956, −88.1864 after switching the global context to architecture-v2. Five active keys, 18 content-addressed compressed files and 862 distinct door IDs, versus 840 in v1. Keys include source snapshots and masks. Prior binaries remain available for rollback. The active catalog excludes stale keys. Reverting requires restoring code and the v1 catalog together. No geographic downloads during gameplay. No new runtime package.

### Measured behavior

![Same source, original and refined CPU contours](r222-shoreline.png)

[Matched transects](r222-transects.json) are local metres. Each key identifies latitude and the software-grid flag. Each row gives south offset z, reference east x and the nearest mesh east coordinates before and after refinement. The comparison isolates geometry on corrected sources. It does not compare two live releases. North is up. Chart excerpt uses the Barrack Road software grid between −105 and +36 m south.

| Focus and segments | Matched | Excluded | Original p95 m | Refined p95 m | Refined worst m |
|---|---:|---:|---:|---:|---:|
| 17.502, −88.1865 · 64 | 139 | 62 | 13.781 | 0.260 | 1.068 |
| Same · 128 | 139 | 62 | 6.492 | 0.150 | 1.017 |
| 17.496, −88.18125 · 64 | 201 | 0 | 4.444 | 0.032 | 0.178 |
| Same · 128 | 201 | 0 | 2.346 | 0.032 | 0.178 |

The 680 observations repeat the same 340 lines at two resolutions. The test excludes lines without a single west-land/east-sea crossing or consistent adjacent samples. All eligible crossings existed. Errors measure horizontal offset against mapped classification at local tangent height zero, not surveyed dimensions. The 5.36 cm search interval bounds a sampled edge bracket only. Curvature and source detail between crossings can yield larger errors. Synthetic tests verify two resolutions, dry seating and water boundaries, shared incidence, area, winding, projection and three-way joins. An initial collapsed-corner triangle failed orientation. A diagonal change eliminated it and the final tests retain the rejection.

### Performance, open work and release gate

The patch rebuild is synchronous. Marked edge, face and vertex storage is linear in the local triangulation. An entire refinement pass is skipped if estimated intermediate vertices exceed 24,576. The final candidate is bounded to 221,184 vertices. Uniform patches reuse the base. Test samples added 4,917–5,792 probes and roughly 100–153 ms per waterfront rebuild across observed runs on this host. These runs exclude real scene infrastructure load and are not frame-rate measurements. Profile traversal and move work off the critical path if visible stalls occur. No speedup or under-60-second load acceptance.

The fixed-budget distant tile builder still uses the R183 saddle policy. Features between same-class samples, very narrow channels, grade joins, exact vertical walls, the outer patch handoff and arbitrary regional boundaries remain unverified. The renderer, collision and ground offset require live checks. Verify at the two recorded anchors, Haulover Creek, Hunter’s Lane, Swing and BelCan bridges, and an elevated inland river. Walk and fly through a 110 m rebuild, alternate warm and cold cache, inspect shoreline continuity, road support, canal width, mesh hits, visible water stage, frame time and cutout transfer. Record developer coordinates and timings. Do not approve the geography from this comparison alone.

GitHub Actions returned no push runs for R220. Cloudflare build 7f397538-cf33-4576-a47e-cb5b95c96907 succeeded and Worker 1cdb131e-3e55-4054-a632-0c03670812e5 served 100%. One hourly Belize monitor enabled. No R222 commit, release or deployment. Full pinned typecheck, all 246 geometry entries, production build, browser WebGL, live player and owner acceptance pending. The earlier live browser lacked WebGL 2. The staged audit and original test output are preserved for R223. The repository enforces 10-99/knowledge through its [path gate](../../../../scripts/validateKnowledgePaths.mjs).

### Pending release note

Replace overlapping startup shorelines with archived geometry, share boundary vertices between adjacent local terrain faces and collision queries, and rebuild the architecture catalog under revised terrain ownership. Include the [R221 door isolation](r221-door-audit.md) in the cumulative [release notes](../../../../CHANGELOG.md), [frontend](../../../../CHANGELOG_FRONTEND.md) and [backend](../../../../CHANGELOG_BACKEND.md) records on R223. No backend service changes.
