# 10-99 — Player-visible frontend and in-game world changelog

Companion to [overall release history](CHANGELOG.md) and [backend/engine changelog](CHANGELOG_BACKEND.md). Record only actual shipped or staged changes to playable world assets, rendering, controls, UI, character, vehicles, collision, streaming behavior or other observable mechanics. Each new entry must identify status (staged, deployed, runtime verified, owner accepted), actual affected locations/mechanics and reproducible smoke steps where applicable. Backend-only work must be explicitly labeled, never described as a new visual fix.

## [0.1.181-alpha] — 2026-12-17

- Regenerated foliage has brighter narrow midribs and lateral veins, more rounded coastal blades and tapered woody ends. Shared Pocket and Earth foliage use the revised generator.
- Default forest 3,187,016 triangles under the existing 3,200,000 budget. Three instead of four retained shoots per fork; visual density, frame time, fork union and collision still require acceptance. Static exports retain their original geometry.

[Audit](10-99/knowledge/project_engineering_reference/artifacts/r265-leaf-detail.md)

## [0.1.180-alpha] — 2026-12-17

- Regenerated Pocket Dimension specimens and Earth vegetation now use anatomically shaped leaves attached by petioles to supporting twigs.
- Canopy shoot density was reduced to stay within the forest triangle budget. Fine surface traits remain stylized; fused junctions, visual acceptance and frame-time performance are pending. Static exports retain their original geometry.

[Audit](10-99/knowledge/project_engineering_reference/artifacts/r264-leaf-anatomy.md)

## [0.1.179-alpha] — 2026-12-17

- Regenerated Pocket trees and Earth vegetation use continuous bark surfaces along multi-span bends.
- Independent woody paths intersect at forks. Fused branching solids, collision and owner close-up acceptance remain open. Previously exported static meshes retain their original vertices.

[Audit](10-99/knowledge/project_engineering_reference/artifacts/r263-woody-paths.md)

## [0.1.178-alpha] — 2026-12-17

- Detailed generated leaves now connect their surface triangles to the intended midrib and margins in Pocket specimens and shared Earth vegetation.
- Topology is verified locally. Hosted rendering, visual fidelity, woody junctions and collision require separate evidence.

[Audit](10-99/knowledge/project_engineering_reference/artifacts/r262-blades.md)

## [0.1.177-alpha] — 2026-12-17 (R259–R261)

- New release identity and changelog entry only; no new player-visible vegetation geometry or gameplay mechanics in this build.
- The sweep is experimental and not wired into the vegetation renderer. Fused trunk/root/branch junctions, collision, visual acceptance and hosted validation remain separate gates.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r261-versioned-build.md)

## [0.1.176-alpha] — 2026-12-16 (R256)

- Open a Pocket forest and choose View tidal shore. Pick a plant, save it as an individual asset or set a local Earth destination. The coastal catalogue includes red, black and white mangroves and buttonwood.
- Habitat and anatomy are procedural approximations. Forest regeneration changes the western shelf. Local placements require matching terrain, have no physical collision and do not publish to other players.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r256.md)

## [0.1.175-alpha] — 2026-12-16 (R255)

- Staged for Pocket Dimension. Export a forest with a rotated, scaled box using Export complete scene JSON. Load the snapshot with Three.js ObjectLoader and inspect the solid scene. The live editor stays editable.
- Static authored transforms use local matrices with automatic updates disabled. Camera controls remain available. Browser visuals, owner acceptance and Earth placement remain unverified.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r255-release.md)

## [0.1.174-alpha] — 2026-12-16 (R254)

- Staged separate Export editable recipe JSON and Export complete scene JSON buttons. The complete .scene.json snapshot is loaded directly with the matching Three.js ObjectLoader rather than regenerating a scene from counts. FAQ documents exact loading, camera and renderer settings.
- R253 hosted geometry 264/264 and forest geometry 169 rays passed. Five existing local CPU regressions rerun PASS; new actual Three.js snapshot round-trip registered for hosted validation. Static solid snapshot excludes editor helpers and does not guarantee pixel-identical rendering across renderers; unsupported textured/animated assets reject explicitly. GLB fidelity, arbitrary external scene import, physical traversal and Earth publication remain separate gates.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r254-export-fidelity.md)

## [0.1.173-alpha] — 2026-12-16 (R253)

- Staged first full-layer creative environment template: winding trail, terrain, oak/birch botanical geometry, bamboo, stumps, rocks, grass and puddles. New forest workspace, direct preview, root transform and density/seed controls, free flight, trail entry, grid toggle and in-game code generation FAQ with JSON/source examples.
- Local exact recipe/layout/model and five CPU regression suites passed. Actual Three.js geometry suite and hosted build pending at commit; WebGL, GLB round-trip, instance color fidelity, animation, LOD, physical collision and Earth placement not accepted. Forest is fictional; one generated environment per workspace; no arbitrary code execution or authenticated server publication.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r253-forest.md) · [Asset generation FAQ](10-99/knowledge/project_engineering_reference/artifacts/pocket-asset-generation-faq.md)

## [0.1.172-alpha] — 2026-12-16 (R250–R252)

- Staged Pocket Dimension release recovery: reliable inspector rollback, aspect-aware framing, return-to-Earth startup recovery, asynchronous saves and selection protection against orbit drags and multi-pointer gestures. Smoke: create, edit, save, reopen, publish a local snapshot, export and return to Earth.
- Scoped strict TypeScript and four CPU regression suites passed; native IndexedDB browser smoke blocked by managed browser policy. Full hosted build, runtime GLB/WebGL and owner acceptance remain separate gates. Browser-local data is not durable server storage or authenticated Earth publication; previous terrain acceptance remains open.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r252-pocket-release.md)

## [0.1.171-alpha] — 2026-12-16 (R249)

- Staged Pocket Dimension title entry, independent 3D workspace, primitive creation, orbit/pan/zoom, selection, numerical transforms and materials, undo/redo, save/reopen and local asset-library reuse.
- Full integrated and browser validation pending. Local sandbox is not authenticated admin publication; Earth placement, collision/physics simulation, arbitrary mesh editing and durable server storage remain planned. R248 terrain acceptance remains open.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r249-pocket-dimension.md)

## [0.1.170-alpha] — 2026-12-16 (R248)

- Engineering candidate: inspect residual grass-to-coping notches, underwater soil protrusions, and bridge approaches in the same recording route. Compare exact HUD versions.
- Exact isolated topology modules passed strict TypeScript and 63 synthetic configurations (478 emitted faces) plus shared-edge and invalid/remote controls. Integrated grade, archived river projection, production build, performance and owner acceptance pending. This is not yet a full constrained interior triangulator or a survey. No added concealment assets.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r248-breakline-audit.md)

## [0.1.169-alpha] — 2026-12-16 (R247)

- Staged: inspect small bank notches, water-side soil spikes, riverbed and retaining-wall joints, and the cyan waterway boundary overlay. Repeat the R246 route with overlays disabled and enabled separately.
- 3960 isolated bracket cases plus one invalid control passed; registered two-sided mesh rays and emitted river seam/overlay tests await hosted execution. Exact constrained triangulation, independent cross-way intersections, raster ocean boundaries, building/ground seams, wet collision parity and owner acceptance remain open. No new concealment assets or surveyed precision claim.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r247-surface-precision-audit.md)

## [0.1.168-alpha] — 2026-12-16 (R246)

- Staged for all eligible retained canals and tidal river banks. Reinspect the repeating triangular depressions and blue strips on North Front Street and West Canal Street, including both terrain quality modes and bridge approaches.
- Exact isolated dimension-policy modules passed 1008 local checks. New full-mesh landward grade regression, complete hosted build, visual acceptance and wet collision parity remain pending; no additional concealment assets or survey claim.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r246-bank-contact-audit.md)

## [0.1.167-alpha] — 2026-12-16 (R243–R245)

- Staged for all local waterways. Inspect raised canal banks and river junctions above and below water in both quality modes, then leave and return. Check for abrupt ground steps and missing terrain.
- Synthetic terrain checks do not establish surveyed depths, wet collision parity, deployment or owner acceptance.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r245-audit.md)

## [0.1.166-alpha] — 2026-12-16 (R242)

- Engineering candidate: inspect river mouths and canal junctions from above and below water. Terrain must remain present without depending on walls or floor meshes to conceal missing ground.
- Exact scoped scalar modules passed 1661 local cases. Registered ground-only mesh, foundation and shader regressions, complete build, deployed runtime and owner acceptance are pending. Bed depths and local taper dimensions remain provisional.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r242-terrain-integrity-audit.md)

## [0.1.165-alpha] — 2026-12-16 (R240–R241)

- Engineering candidate: connected river and canal openings, visible tidal beds and retained coastal support. Recheck Southern Foreshore, Carl Lindberg Rogers Street and Zietown Street.
- Scoped geometry algorithm and raw outlet fixtures passed; full integration, hosted validation, underwater views, performance and owner acceptance remain open. Provisional widths and bed elevations are not surveys.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r241-waterway-junction-audit.md)

## [0.1.164-alpha] — 2026-12-15 (R238–R239)

- Canal edges follow diagonal banks without the old grid steps. Check low flyovers and walking or sprinting alongside railings.
- Tight corners and openings below texture resolution remain approximate. Full route and owner acceptance remain open.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r239-audit.md)

## [0.1.163-alpha] — 2026-12-15 (R235–R237)

- Check both canal walls at bends and crossings, including grassy strips between nearby walls. Compare walking support and low-angle views on both terrain quality settings.
- Bank transitions use a provisional 2 m falloff. Subcell coverage, true wall placement, GPU performance and owner acceptance remain open.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r237-audit.md)

## [0.1.162-alpha] — 2026-12-15 (R234)

- Candidate correction for repeating green triangles beside constructed canals. Inspect both banks, bridge approaches and water-level views after deployment.
- Scoped numeric fixture passed. Full integration, browser/GPU, collision acceptance, terrain deformation, road gaps, parcel geometry and performance remain open.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r234-audit.md)

## [0.1.161-alpha] — 2026-12-15 (R233)

- Check green terrain slivers along concrete canals and inspect wall joins on both sides of bends.
- Visual confirmation pending. Road openings, narrow walls, terminal contours and building clearances remain under review.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r233-audit.md)

## [0.1.160-alpha] — 2026-12-15 (R232)

- Inspect Northside Canal at Eve, Daly and North Front. Narrower estimated water footprints leave more land beside mapped buildings.
- Engineering estimates only. Bank ends, property boundaries, building support and road conflicts remain under review.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r232-audit.md)

## [0.1.159-alpha] — 2026-12-15 (R231)

- Check both approaches to the North Front and Eve Street footbridges on foot. The short canal decks now meet the paths without highway-height ramps or guessed support columns.
- Engineering candidate. Player traversal, bank walls, canal ends, parcel alignment and overseas terrain remain open.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r231-audit.md)

## [0.1.158-alpha] — 2026-12-15 (R228–R230)

- Vehicle bridges follow mapped finishes. Narrow decks no longer receive automatic center stripes. Check Barrack Road, Eve Street, New Road and North Front Street from road level and above.
- Engineering candidate. Parcel dimensions, canal bank support, complete street traversal and player acceptance remain open.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r230-audit.md)

## [0.1.157-alpha] — 2026-12-15 (R224–R227)

- Mapped water is intended to retain its footprint when entering or leaving the water, with a shared marine color palette. Existing mapped coverage is retained; this is a candidate pending GPU and player acceptance.
- Pinned Three.js CPU material and lifecycle, scoped typecheck, terrain palette, free-flight stage, scene presentation and packaged world checks passed. Full application validation and build need the hosted locked dependency graph; local WebGL context creation failed. No verified visual or FPS improvement.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r227-release-audit.md)

## [0.1.156-alpha] — 2026-12-15 (R221–R223)

- Local terrain follows sampled shorelines and ground-level infrastructure more closely. A streamed door no longer inherits another chunk’s saved pose.
- CPU checks matched 680 shoreline observations at two resolutions. The largest remaining measured offset was 1.068 m. Narrow channels, distant transitions, frame time and visual acceptance remain open.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r223-release-audit.md)

## [0.1.155-alpha] — 2026-12-14 (R218–R220)

- Architecture packets with invalid physical or display metadata, or conflicting door pose identifiers across packet owners, are rejected before worker publication. This is admission hardening, not a new visual reconstruction or control change.
- Fresh scoped checks passed 549 assertions and 200,000 angular comparisons, with strict scoped TypeScript using isolated adapters. Full pinned application, real historical archive integration, geometry, production build and browser/GPU/player validation were not run locally; the mandatory hosted pipeline is unchanged.
- No geographical asset or dependency change, no verified entry-time, FPS or visual gain. Synchronous fallback ownership, physical reconstruction and owner acceptance remain open. R217 is the last independently verified deployed baseline at preparation.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r220-release-audit.md).

## [0.1.154-alpha] — 2026-12-14 (R215–R217)

- Invalid architecture packets now fall back to the existing reconstruction path instead of being accepted into a streaming plan. Player coordinates, building geometry, permanent collision assets and controls are unchanged.
- Fresh scoped regressions passed 200,000 angular comparisons, 10 explicit boundary controls, 28 seam checks, 46 deadline checks, 80 owner checks, 61 shape checks, 69 cache checks and 27 finite-attribute checks; scoped strict TypeScript passed with test adapters. Full pinned application, production build and actual browser/GPU/IndexedDB gameplay were not executed locally; mandatory hosted validation remains unchanged.
- No verified loading-time, FPS or visual improvement; semantic record validation, under-60-second entry, physical accuracy and owner acceptance remain open. R214 is the last independently confirmed hosted release at preparation.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r217-release-audit.md).

## [0.1.153-alpha] — 2026-12-14 (R212–R214)

- The streaming policy preserves existing detail during within-overlap seam crossings and rejects expired or misrouted worker results. Player coordinates, geometry, collision assets and controls are unchanged.
- Scoped replay passed 200,000 angular comparisons, 10 boundary controls, 26 seam and 40 deadline/lifecycle assertions, 65 owner-admission assertions, and strict TypeScript with test adapters. Full pinned local validation and actual worker/mesh/GPU gameplay were not run; the unchanged hosted build gate remains mandatory.
- No verified loading-time, FPS or visual improvement. Live entry under 60 seconds, geographical authority, strict numerical precision and owner acceptance remain open. R211 is the last independently confirmed hosted release at preparation.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r214-release-audit.md).

## [0.1.152-alpha] — 2026-12-14 (R209–R211)

- Keep any player-selected destination. Stream detailed interiors and exterior features on approach while retaining distant building shells and physical support.
- Initial static packets cover one measured Belize City context. Other selections can build on demand. Projection, roads and collision indexing still cost main-thread time. Live entry under 60 seconds remains unverified.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r211-release-audit.md).

## [0.1.151-alpha] — 2026-12-14 (R206–R208)

- Sloped disks and bent panels now use their actual face directions for lighting. The same rule covers curb, road, building and tapered landmark meshes using the shared builders.
- Triangle positions, UVs, asset versions and collision rules are unchanged. Player-visible quality, loading time and frame rate still require independent smoke testing.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r208-release-audit.md).

## [0.1.150-alpha] — 2026-12-14 (R203–R205)

- Final R205 isolated 200,000-query benchmark (1,718 synthetic footprints, eight pairs) averaged 106.523 to 57.702 ms versus R202, 45.83% lower query time with identical result bytes. Actual archived Belize City 1,718-building replay: 120,616 queries and 120,616 reverse-order comparisons matched.
- No verified new visual or live player-entry/FPS improvement; the owner-reported 5–10 minute entry remains open. R202 v0.1.149-alpha is the last verified deployed version at source publication.
- Recovered R204 17/17 and embedded R203 7/7 checksums; fresh 11 diagnostic tests, 90 transition controls, 50,646 synthetic clearance comparisons and 310 additional bounded-index controls passed. Scoped strict TypeScript passed with exact distance excerpt and structural type adapter. No full local pinned application, production build, or interactive browser/GPU validation.
- 241 geometry/source suites registered; unchanged Cloudflare full predeployment gate mandatory. Exact archive query replay is not full scene or collision validation. No permanent asset or dependency version changes. Strict precision, geographical authority, full dependency mapping and owner acceptance remain open.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r205-release-audit.md).

## [0.1.149-alpha] — 2026-12-14 (R200–R202)

- Controlled local CPU construction of complete archived Belize City chunk bz_r89_c58 (1,718 buildings, 373 roads) averaged 10.824 to 9.711 seconds over two runs per variant (10.3% reduction); building construction averaged 7.086 to 5.989 seconds. All four physical-output digests matched across 6,094,140 owned vertices, collision/trace/inspection records and other measured data. Flat terrain and CPU material/canvas fixtures, not live gameplay.
- No verified new visual fix or live player-entry/FPS improvement. Owner-reported slow entry remains open. R199 v0.1.148-alpha passed all 240 hosted geometry suites and is the last verified active deployment at publication.
- Authenticated exact R199 Git tree and pinned Three/BVH tarballs, reconstructed exact cumulative source. Ten targeted real CPU geometry/engine suites, 69,345 LRU oracle checks plus 10 adaptive controls, 275,000 trace operations, Python diagnostics and packaged-world 5,382 records passed; scoped strict TypeScript passed. Two complete timing pairs; an additional pair did not finish. No full local application typecheck, all-suite pinned run, production build or browser execution.
- Local TypeScript 5.8.3 execution adapter replaces unavailable pinned tsx only for scoped validation; unchanged hosted validation chain required before deployment. Strict precision, geographical authority, full dependency mapping and owner acceptance remain open. No permanent world asset or dependency-version changes.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r202-release-audit.md).

## [0.1.148-alpha] — 2026-12-14 (R197–R199)

- Historical profile-lineage local Chromium reached the player at 190.818 seconds; 172.583 of 185.557 CPU seconds were complete chunk construction. Historical shared-clearance synthetic index construction averaged 389.569 to 117.658 ms. Neither is an end-to-end comparison of the combined release.
- No new verified visual, physical, FPS or player-entry improvement; the owner-reported 5–10 minute loading delay remains open. R196 v0.1.147-alpha is the last verified deployed version.
- Fresh exact profiler 20,000 transitions and scoped strict TypeScript passed. Fresh Python diagnostics: six distinct test methods passed (ten discovery executions including duplicated imported methods); 40,000 count-state controls passed. Historical 240/240 geometry applies only to the profiling lineage; merged pinned application, geometry, production build and browser remain unverified.
- Full local exact checkout and pinned dependencies remain inaccessible. Source release uses the unchanged hosted validation gate before deployment, not a waiver of that gate. Strict precision, geographical authority, complete dependency mapping and owner acceptance remain open. No permanent asset or dependency-version changes.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r199-release-audit.md).

## [0.1.147-alpha] — 2026-12-12 (R194–R196)

- Scoped synthetic recorder replay shows 55.0–75.2% lower recording time with identical snapshot digests. Six paired nine-chunk synthetic signature builds averaged 200.03 to 32.87 ms (83.6% lower), with exact reconstruction of every old signature. Distinct serialized content falls from 39,558,844 to 6,224,581 UTF-16 code units, not measured heap memory.
- No geographical asset changes or new verified visual or player-entry improvement. Owner-reported slow world entry remains open. R193 v0.1.146-alpha previously passed 237/237 hosted geometry suites and deployed successfully.
- Fresh R194 275,000 reference operations; R195 117,992 exact string equality comparisons; R196 1,024 actual signature comparisons and 32 local-field/sampler-order controls passed. Intentional omission of road context fails, restored exact source passes. Scoped source checks only; full R196 pinned application, 239-suite hosted geometry and browser/GPU validation outstanding at source publication.
- Full local pinned archive/dependencies unavailable. Unchanged hosted build gates required before deployment. Strict precision, geographical authority, civil realism, whole-entry measurement and full semantic/runtime mapping remain open. No permanent world asset or dependency-version changes.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r196-release-audit.md).

## [0.1.146-alpha] — 2026-12-12 (R191–R193)

- Scoped world-entry CPU improvements preserve source records, geometry and colliders. R191 archived 600-building paired mean 8.163 to 5.780 seconds; R192 synthetic metric 55 m and 550 m mean reductions about 41% and 16%. These are not player loading times.
- No verified new visual reconstruction, FPS gain or end-to-end entry improvement. Owner-reported slow world entry remains open; prior deployed build R187 v0.1.144-alpha.
- R190 hosted build failed 233/235 geometry suites (two constructor-bypassing terrain fixtures); R191 historical pinned Three/BVH scoped repairs passed. R193 fresh 69,345 LRU controls and 618,730 metric comparisons passed using native TypeScript transform and archived geodesy excerpts. Scoped strict source checks passed.
- Full local pinned source archive and dependencies inaccessible; unchanged hosted application/typecheck/unit/world/237-suite geometry/build gates must pass before deployment. Browser/GPU and owner acceptance separate. Strict precision, geographical authority, civil realism and semantic mapping remain open. No permanent world asset or dependency version change.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r193-release-audit.md).

## [0.1.145-alpha] — 2026-12-11 (R188–R190)

- Title and world entry have separate bottlenecks. The archived paired 600-building CPU workload fell from 13.43 s to 8.75 s with identical mesh/physical-record digest; source elevation calls fell from 640,882 to 317,122. No source records, terrain dimensions, colliders or L2 assets were removed.
- Owner reports the live title loads fast but world entry takes 5–10 minutes. Full end-to-end speedup, GPU and player acceptance remain unverified; further staged/compiled physical construction work is required.
- Exact R187 tree and Three.js 0.186.1 authenticated. Seven reconciled targeted suites and 2,062 exact terrain height/stage parity probes passed; retained physical terrain and construction checks passed. Local pinned full application/production build unavailable; hosted full validation remains a separate gate.
- Strict precision, source authority, detailed civil reconstruction, full static semantic/runtime mapping and owner acceptance remain open. No dependency version or persistent world asset change.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r190-entry-performance-audit.md).

## [0.1.144-alpha] — 2026-12-11 (R185–R187)

- World-engine-wide terrain residency and recovery hardening; inactive coarse tiles can be reclaimed under cache pressure. No new measured geography, mesh-detail increase or verified FPS gain.
- Exact uploaded R184 source tree and pinned Three.js 0.186.1 authenticated; actual CPU terrain admission, disposal faults, 280-frame route, tile buffer and topology tests passed. Full pinned application build, hosted validation, browser/GPU and owner acceptance are separate gates.
- Strict precision, measured DEM/bathymetry/landcover, source-constrained coastlines, seams, collision and historical civil defects remain open. No permanent world assets or dependency versions changed.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r187-release-audit.md).

## [0.1.143-alpha] — 2026-12-11 (R182–R184)

- Provisional land colors transition more gradually across terrestrial climate regions; sampled mixed land/water cells connect the diagonal consistent with their center classification. These are world-engine-wide presentation and mesh-topology changes, not verified satellite land cover or a surveyed coastline.
- R184 fresh exact scoped tests: climate 36,744/36,744; topology 607/607; isolated strict source typecheck passed. Full pinned application and actual Three.js mesh test are required in the hosted build; GPU and owner acceptance remain unverified.
- Measured global DEM/bathymetry/landcover, source-constrained coastlines, LOD seams, streaming performance, historical civil defects and strict precision remain open. No permanent world data or dependency change.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r184-release-audit.md).

## [0.1.142-alpha] — 2026-12-11 (R179–R181)

- Planetary terrain now requests finer detail according to display resolution and camera projection. The estimated split/merge targets are 12/10.25 pixels; actual visual detail remains bounded by data and streaming budgets.
- Remove synthetic seabed-depth-derived planetary ocean color bands; use a neutral provisional open-sea palette while preserving physical terrain, inland water and ice.
- Fresh local R179 numerical controls 1218/1218, R180 baseline 61/61 and R181 expanded terrain controls 69/69 passed; coverage regression and isolated strict TypeScript checks passed. Full pinned application, hosted build and browser/GPU acceptance remain separate gates.
- Regular-grid coastline loss, DEM seams, measured global elevations, bathymetry, land cover, high-speed swept collision, streaming timeouts and strict precision remain open. The legacy browser reference is not a completed native engine.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r181-release-audit.md).

## [0.1.141-alpha] — 2026-12-11 (R178)

- Double maximum playable flight targets to 12 km/s normal and 24 km/s boosted per horizontal/vertical axis. Preserve near-ground precision and existing Q/Space/Shift controls.
- Third-person flight camera retains a 0.22 m near plane and follows the actor-relative arm instead of trailing hundreds of metres at high speed; actual rendered character visibility awaits browser verification.
- Remove the fabricated orbital skin; orbit and ground now use the same terrain source classification. Natural Earth is generalized coastline data, not complete measured elevations or exact canal geometry.
- R177 hosted build passed 219/219 geometry suites and deployed v0.1.140-alpha. R178 fresh local exact-source flight 40/40 and camera policy 23/23 passed; independent source-index parity 317/317 passed. Full hosted release, generated archive reproducibility, shader execution, actor frustum and user smoke must pass separately.
- Global measured relief/bathymetry, narrow inland waterways, coarse mesh shoreline interpolation, high-speed swept collision, streaming timeouts and strict numeric precision remain open. Provisional fallback elevations are explicitly classified as synthetic.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r178-orbit-audit.md).

## [0.1.140-alpha] — 2026-12-11 (R176–R177)

- Playable character accelerates progressively above 15 m local clearance. Press Q to toggle, Space to ascend, Ctrl/C to descend, WASD to move and hold Shift for faster high-altitude flight. Developer camera unchanged.
- Flat 60 Hz policy simulation reaches 100 km clearance in 32.8 simulated seconds normally and 19.1 with Shift; actual browser timing and owner acceptance require testing.
- R176 scoped 62/62 and R177 altitude policy 40/40 passed locally. Full pinned application, integrated actor and registry fixtures, world integrity and production build must pass hosted validation; owner acceptance separate.
- Strict physical precision, high-speed swept collision, streaming performance, source qualification and world reconstruction remain open; no permanent world asset changes.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r177-player-flight-audit.md).

## [0.1.139-alpha] — 2026-12-11 (R171–R175)

- Global collision preparation and physical query reliability improvements. Title version and bundled changelog updated; no new permanent world geometry, dimensions, controls or vehicle assets.
- Smoke after hosted validation: title/changelog, repeated chunk residency and replacement, bridge and sidewalk traversal, roof/slab camera and ordinary vehicle movement.
- Exact source application typecheck, unit tests, production build and packaged-world integrity passed. Full geometry/native evidence is recorded in the R175 engineering audit; hosted release identity and interactive owner acceptance are separate.
- Strict planetary precision, source qualification, geometry envelope consistency, query-radius coverage, snapshot performance and real-world visual acceptance remain open.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r175-release-audit.md).

## [0.1.138-alpha] — 2026-12-11 (R166–R170)

- Layered road/deck/roof support and slab contacts select eligible surfaces before reduction; malformed physics requests fail explicitly rather than returning false clearance.
- Title version and bundled changelog updated. No permanent world geometry, source dimensions, controls or vehicle asset changes.
- Smoke after hosted validation: title/changelog, bridge and pedestrian deck traversal, roof/slab camera and ordinary walking/vehicle movement; owner acceptance pending.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r170-release-audit.md).

## [0.1.137-alpha] — 2026-12-10 (R161–R165)

- Engineering release checkpoint: title version and bundled changelog updated. No new legacy gameplay, control, collision, building, road, terrain, vehicle or permanent world geometry changes. Hosted release and owner acceptance remain separate gates.
- Smoke after hosted validation: check title version 0.1.137-alpha, open Changelog, select the new release, dismiss it and verify Enter World remains available. No new physical-world acceptance claimed.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r165-release-audit.md).

## [0.1.136-alpha] — 2026-12-10 (R156–R160)

- Updated title version and bundled changelog; Knowledge Base navigation now uses the project-branded path. No new legacy gameplay, collision geometry or permanent world changes.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r160-release-audit.md).

## [0.1.135-alpha] — 2026-12-10 (R153–R155)

- Canonical development address verified on v0.1.134-alpha; new version and bundled changelog. No physical-world, collision or gameplay change.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r155-publication-audit.md).

## [0.1.134-alpha] — 2026-12-10 (R151–R152)

- Release version and locally bundled Changelog entry updated. No new playable-world geometry, collision, controls, vehicle or movement mechanics. Actual hosted title and owner acceptance separate. [Audit](10-99/knowledge/project_engineering_reference/artifacts/r152-release-audit.md).

## [0.1.133-alpha] — 2026-12-10 (R145–R150)

- **R149:** No new intentional player-visible changes. R148 main-screen changelog included in R150 candidate; actual gameplay/geometry/vehicle/terrain acceptance remains open.

- **R148, included in R150 release candidate:** Main title screen adds a Changelog button for recorded releases, with backend/engine and frontend/playable-world sections. No new world geometry, collisions, vehicles or gameplay mechanics. At the title screen, open the dialog, switch release, then dismiss and confirm Enter World remains available.

**R145–R147 catalogue work: no new player-visible changes.** These continuations change offline source admission, validation and construction metadata, not gameplay modules, permanent constructed world assets, controls, visuals, terrain meshes, collisions or vehicle mechanics. No new player smoke requested. This is not a claim that the existing game is defect-free.

## [0.1.132-alpha] — 2026-12-08 (R143–R144)

- Release identity updated; no new intended playable geometry or gameplay behavior. Hosted engineering build success verified; served release identity and actual browser/owner acceptance not verified.

## Open visible acceptance targets (not a release-change list)

- Actual divided-road lane continuity and roundabout geometry; road/sidewalk edge continuity, non-pedestrian median fills and canal rail placement.
- Swing Bridge, BelCan Bridge and Manuel Esquivel Overpass: actual road/sidewalk dimensions and collision parity; accurate river, canal, coast and seawall adjacency.
- Building scale, entrances and clearances; correct flat Belize District and real hills/mountains in Cayo, Stann Creek and Toledo; player and vehicle dimensions, movement and performance.
- No item above is credited as resolved by R145–R147. The complete [Master Repair Register](10-99/knowledge/project_engineering_reference/artifacts/milestone-1-master-repair-register-r149.txt), [roadmap](10-99/knowledge/project_engineering_reference/artifacts/physical-world-roadmap.md) and [current handoff](10-99/knowledge/project_engineering_reference/artifacts/continuation-state.md) control status.

Earlier frontend history remains in [CHANGELOG.md](CHANGELOG.md). At the next cumulative commit, record actual visible differences from the published baseline and separate any proposed but unverified changes.
