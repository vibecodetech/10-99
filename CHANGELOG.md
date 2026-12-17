# 10-99 game changelog

## [0.1.181-alpha] — 2026-12-17

- R265 reconstructs the lamina with surface-conforming vascular marks, a narrow petiole collar, finer coastal outlines and tapered terminal woody paths. Independent vascular and twig-tip fixtures enter the unit gate.
- Regenerated foliage has brighter narrow midribs and lateral veins, more rounded coastal blades and tapered woody ends. Shared Pocket and Earth foliage use the revised generator.
- Default forest 3,187,016 triangles under the existing 3,200,000 budget. Three instead of four retained shoots per fork; visual density, frame time, fork union and collision still require acceptance. Static exports retain their original geometry.

[Audit](10-99/knowledge/project_engineering_reference/artifacts/r265-leaf-detail.md)

## [0.1.180-alpha] — 2026-12-17

- R264 introduces shared species-specific leaf profiles and twig-relative opposite or alternate nodes, with petioles, curved blades, midribs, lower surfaces and diagnostic features. Integrated the leaf anatomy regression into the unit gate.
- Regenerated Pocket Dimension specimens and Earth vegetation now use anatomically shaped leaves attached by petioles to supporting twigs.
- Canopy shoot density was reduced to stay within the forest triangle budget. Fine surface traits remain stylized; fused junctions, visual acceptance and frame-time performance are pending. Static exports retain their original geometry.

[Audit](10-99/knowledge/project_engineering_reference/artifacts/r264-leaf-anatomy.md)

## [0.1.179-alpha] — 2026-12-17

- Tree construction now sweeps each full trunk, main limb, curved root and prop-root fork through shared cross-sections. One radius and frame at each bend replaces separate segment rims.
- Regenerated Pocket trees and Earth vegetation use continuous bark surfaces along multi-span bends.
- Independent woody paths intersect at forks. Fused branching solids, collision and owner close-up acceptance remain open. Previously exported static meshes retain their original vertices.

[Audit](10-99/knowledge/project_engineering_reference/artifacts/r263-woody-paths.md)

## [0.1.178-alpha] — 2026-12-17

- PlantMesh.blade now records actual blade-row offsets across interleaved vein geometry. The production unit gate checks emitted connectivity for eight leaf shapes.
- Detailed generated leaves now connect their surface triangles to the intended midrib and margins in Pocket specimens and shared Earth vegetation.
- Topology is verified locally. Hosted rendering, visual fidelity, woody junctions and collision require separate evidence.

[Audit](10-99/knowledge/project_engineering_reference/artifacts/r262-blades.md)

## [0.1.177-alpha] — 2026-12-17

- R259–R260 archive a native continuous sweep kernel with shared rings, capped ends, sparse-input rejection and finite-output admission. R261 registers its topology and rejection regression in the standard unit-test gate.
- New release identity and changelog entry only; no new player-visible vegetation geometry or gameplay mechanics in this build.
- The sweep is experimental and not wired into the vegetation renderer. Fused trunk/root/branch junctions, collision, visual acceptance and hosted validation remain separate gates.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r261-versioned-build.md)

## R260 — experimental input integrity checkpoint — 2026-12-16

- Reject sparse sweep inputs and non-finite mesh output; add negative controls. Validation pending; no production integration or release increment.

## R259 — experimental recovery checkpoint — 2026-12-16

- Archive native continuous sweep reference and standalone regression tests (246 assertions PASS). No production integration or version increment. [Audit](10-99/knowledge/project_engineering_reference/artifacts/r259-recovery.md)

## [0.1.176-alpha] — 2026-12-16

- R256 introduces seeded tree architecture, four coastal profiles, dry and wet habitat checks, selectable forest members and conditional browser-local Earth overlays.
- Open a Pocket forest and choose View tidal shore. Pick a plant, save it as an individual asset or set a local Earth destination. The coastal catalogue includes red, black and white mangroves and buttonwood.
- Habitat and anatomy are procedural approximations. Forest regeneration changes the western shelf. Local placements require matching terrain, have no physical collision and do not publish to other players.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r256.md)

## [0.1.175-alpha] — 2026-12-16

- R255 preserves static scene matrices through ObjectLoader, checks finite snapshot data and compares JSON numbers exactly with equivalent signed zeros.
- Staged for Pocket Dimension. Export a forest with a rotated, scaled box using Export complete scene JSON. Load the snapshot with Three.js ObjectLoader and inspect the solid scene. The live editor stays editable.
- Static authored transforms use local matrices with automatic updates disabled. Camera controls remain available. Browser visuals, owner acceptance and Earth placement remain unverified.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r255-release.md)

## [0.1.174-alpha] — 2026-12-16

- R254 adds native resident-scene JSON serialization, preserving actual displaced vertex buffers, indices, instance matrices and colors, materials, authored transforms and view metadata. Generic raw buffer geometry prevents parametric serialization from losing terrain or rock deformation. No new dependencies or Earth asset changes.
- Staged separate Export editable recipe JSON and Export complete scene JSON buttons. The complete .scene.json snapshot is loaded directly with the matching Three.js ObjectLoader rather than regenerating a scene from counts. FAQ documents exact loading, camera and renderer settings.
- R253 hosted geometry 264/264 and forest geometry 169 rays passed. Five existing local CPU regressions rerun PASS; new actual Three.js snapshot round-trip registered for hosted validation. Static solid snapshot excludes editor helpers and does not guarantee pixel-identical rendering across renderers; unsupported textured/animated assets reject explicitly. GLB fidelity, arbitrary external scene import, physical traversal and Earth publication remain separate gates.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r254-export-fidelity.md)

## [0.1.173-alpha] — 2026-12-16

- R253 registers the reviewed one-acre procedural forest generator with deterministic seeded layout, bounded recipe admission, native terrain/vegetation/detail mesh assembly and resource ownership. Generated scenes persist through existing workspace revisions and share static export geometry. No real Earth placement or permanent world asset mutation.
- Staged first full-layer creative environment template: winding trail, terrain, oak/birch botanical geometry, bamboo, stumps, rocks, grass and puddles. New forest workspace, direct preview, root transform and density/seed controls, free flight, trail entry, grid toggle and in-game code generation FAQ with JSON/source examples.
- Local exact recipe/layout/model and five CPU regression suites passed. Actual Three.js geometry suite and hosted build pending at commit; WebGL, GLB round-trip, instance color fidelity, animation, LOD, physical collision and Earth placement not accepted. Forest is fictional; one generated environment per workspace; no arbitrary code execution or authenticated server publication.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r253-forest.md) · [Asset generation FAQ](10-99/knowledge/project_engineering_reference/artifacts/pocket-asset-generation-faq.md)

## [0.1.172-alpha] — 2026-12-16

- R250–R252 restore strict stylesheet admission, preserve workspace precision, replace creative localStorage writes with native IndexedDB transactions and non-destructive migration, and reconcile viewport resources by object identity. No permanent Earth asset changes.
- Staged Pocket Dimension release recovery: reliable inspector rollback, aspect-aware framing, return-to-Earth startup recovery, asynchronous saves and selection protection against orbit drags and multi-pointer gestures. Smoke: create, edit, save, reopen, publish a local snapshot, export and return to Earth.
- Scoped strict TypeScript and four CPU regression suites passed; native IndexedDB browser smoke blocked by managed browser policy. Full hosted build, runtime GLB/WebGL and owner acceptance remain separate gates. Browser-local data is not durable server storage or authenticated Earth publication; previous terrain acceptance remains open.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r252-pocket-release.md)

## [0.1.171-alpha] — 2026-12-16

- R249 adds a validated local metric workspace schema, revisioned browser-local saves, immutable local asset-library snapshots, portable JSON and GLB export without modifying Earth construction.
- Staged Pocket Dimension title entry, independent 3D workspace, primitive creation, orbit/pan/zoom, selection, numerical transforms and materials, undo/redo, save/reopen and local asset-library reuse.
- Full integrated and browser validation pending. Local sandbox is not authenticated admin publication; Earth placement, collision/physics simulation, arbitrary mesh editing and durable server storage remain planned. R248 terrain acceptance remains open.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r249-pocket-dimension.md)

## [0.1.170-alpha] — 2026-12-16

- R248 introduces finite-ring intersection discovery and shared-edge partitioning before the existing terrain label transition pass; real channel footprint corners use the original construction metric rather than approximate tangent rotation.
- Engineering candidate: inspect residual grass-to-coping notches, underwater soil protrusions, and bridge approaches in the same recording route. Compare exact HUD versions.
- Exact isolated topology modules passed strict TypeScript and 63 synthetic configurations (478 emitted faces) plus shared-edge and invalid/remote controls. Integrated grade, archived river projection, production build, performance and owner acceptance pending. This is not yet a full constrained interior triangulator or a survey. No added concealment assets.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r248-breakline-audit.md)

## [0.1.169-alpha] — 2026-12-16

- R247 narrows finite-feature terrain edge brackets from 53.6 mm to 2 mm, excludes adjacent same-way exterior excavation at surviving dry contacts, and reconciles compatible river water, bed and retaining joint sections. Waterway diagnostics follow actual visible owned wet ribbons.
- Staged: inspect small bank notches, water-side soil spikes, riverbed and retaining-wall joints, and the cyan waterway boundary overlay. Repeat the R246 route with overlays disabled and enabled separately.
- 3960 isolated bracket cases plus one invalid control passed; registered two-sided mesh rays and emitted river seam/overlay tests await hosted execution. Exact constrained triangulation, independent cross-way intersections, raster ocean boundaries, building/ground seams, wet collision parity and owner acceptance remain open. No new concealment assets or surveyed precision claim.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r247-surface-precision-audit.md)

## [0.1.168-alpha] — 2026-12-16

- R246 separates surviving retaining-bank land contact from the ocean mask. The finite contact suppresses its own exterior bed fade and supplies a distinct dry terrain refinement label; wet overlaps and crossing openings retain their existing ownership.
- Staged for all eligible retained canals and tidal river banks. Reinspect the repeating triangular depressions and blue strips on North Front Street and West Canal Street, including both terrain quality modes and bridge approaches.
- Exact isolated dimension-policy modules passed 1008 local checks. New full-mesh landward grade regression, complete hosted build, visual acceptance and wet collision parity remain pending; no additional concealment assets or survey claim.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r246-bank-contact-audit.md)

## [0.1.167-alpha] — 2026-12-16

- R243–R245 restore publication and rollback tests with the production mask. The shared terrain sampler now preserves deeper source elevations under raised banks and fades that constraint across the existing 0.8 m transition.
- Staged for all local waterways. Inspect raised canal banks and river junctions above and below water in both quality modes, then leave and return. Check for abrupt ground steps and missing terrain.
- Synthetic terrain checks do not establish surveyed depths, wet collision parity, deployment or owner acceptance.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r245-audit.md)

## [0.1.166-alpha] — 2026-12-16

- R242 replaces destructive channel terrain masking with finite downward bed constraints on the continuous terrain mesh. Retained foundations grade to adjoining deeper waterway beds without reintroducing transverse barriers.
- Engineering candidate: inspect river mouths and canal junctions from above and below water. Terrain must remain present without depending on walls or floor meshes to conceal missing ground.
- Exact scoped scalar modules passed 1661 local cases. Registered ground-only mesh, foundation and shader regressions, complete build, deployed runtime and owner acceptance are pending. Bed depths and local taper dimensions remain provisional.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r242-terrain-integrity-audit.md)

## [0.1.165-alpha] — 2026-12-16

- R240–R241 recover finite canal lining and introduce a shared local wet-boundary plan for coastal structures, channel banks and tidal terrain-mask admission.
- Engineering candidate: connected river and canal openings, visible tidal beds and retained coastal support. Recheck Southern Foreshore, Carl Lindberg Rogers Street and Zietown Street.
- Scoped geometry algorithm and raw outlet fixtures passed; full integration, hosted validation, underwater views, performance and owner acceptance remain open. Provisional widths and bed elevations are not surveys.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r241-waterway-junction-audit.md)

## [0.1.164-alpha] — 2026-12-15

- R238–R239 share a native linear distance field across channel cutouts and terrain support. Blocked character motion now checks tangent travel against active colliders.
- Canal edges follow diagonal banks without the old grid steps. Check low flyovers and walking or sprinting alongside railings.
- Tight corners and openings below texture resolution remain approximate. Full route and owner acceptance remain open.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r239-audit.md)

## [0.1.163-alpha] — 2026-12-15

- R235–R237 use constructed canal grades, refine finite boundaries between equal terrain labels and blend overlapping dry bank transitions. Parallel canal wall clearance now uses pavement width independently of railing evidence.
- Check both canal walls at bends and crossings, including grassy strips between nearby walls. Compare walking support and low-angle views on both terrain quality settings.
- Bank transitions use a provisional 2 m falloff. Subcell coverage, true wall placement, GPU performance and owner acceptance remain open.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r237-audit.md)

## [0.1.162-alpha] — 2026-12-15

- R234 separates local masked canal terrain vertices from the source excavation; ordinary elevation and physical water/bed queries are unchanged. Base and refinement probes use the same immutable chart.
- Candidate correction for repeating green triangles beside constructed canals. Inspect both banks, bridge approaches and water-level views after deployment.
- Scoped numeric fixture passed. Full integration, browser/GPU, collision acceptance, terrain deformation, road gaps, parcel geometry and performance remain open.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r234-audit.md)

## [0.1.161-alpha] — 2026-12-15

- R233 shares bounded bend sections across canal walls, coping, rails and terrain cutouts. Ground-level canals use vertex bank grades.
- Check green terrain slivers along concrete canals and inspect wall joins on both sides of bends.
- Visual confirmation pending. Road openings, narrow walls, terminal contours and building clearances remain under review.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r233-audit.md)

## [0.1.160-alpha] — 2026-12-15

- R232 uses independent transverse bridge spans to constrain unmeasured canal widths across native packs. Detailed and overview hydrology share the estimated profile.
- Inspect Northside Canal at Eve, Daly and North Front. Narrower estimated water footprints leave more land beside mapped buildings.
- Engineering estimates only. Bank ends, property boundaries, building support and road conflicts remain under review.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r232-audit.md)

## [0.1.159-alpha] — 2026-12-15

- R231 derives canal footbridge grades from connected pedestrian paths and preserves separate highway and river profiles. Compatible open channel bends share water and bed endpoints.
- Check both approaches to the North Front and Eve Street footbridges on foot. The short canal decks now meet the paths without highway-height ramps or guessed support columns.
- Engineering candidate. Player traversal, bank walls, canal ends, parcel alignment and overseas terrain remain open.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r231-audit.md)

## [0.1.158-alpha] — 2026-12-15

- R228 and R229 validate the current mapped water footprint before publishing terrain cutouts during warmup and active rendering.
- R230 clips same-grade pavement and junction fill against vehicle decks. Ground paths respect building footprints. Mesh, paint and collision use the surviving surfaces.
- Vehicle bridges follow mapped finishes. Narrow decks no longer receive automatic center stripes. Check Barrack Road, Eve Street, New Road and North Front Street from road level and above.
- Engineering candidate. Parcel dimensions, canal bank support, complete street traversal and player acceptance remain open.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r230-audit.md)

## [0.1.157-alpha] — 2026-12-15

- R224–R226 correct polar ocean topology, share mapped marine material and finite tangent clipping, and retain the same terrain-anchored geometry above and below the water surface.
- R227 verifies the exact R223 tree and pinned Three.js packages, exercises the actual stock material shader hooks and adds an isolated WebGL readback fixture.
- Mapped water is intended to retain its footprint when entering or leaving the water, with a shared marine color palette. Existing mapped coverage is retained; this is a candidate pending GPU and player acceptance.
- Pinned Three.js CPU material and lifecycle, scoped typecheck, terrain palette, free-flight stage, scene presentation and packaged world checks passed. Full application validation and build need the hosted locked dependency graph; local WebGL context creation failed. No verified visual or FPS improvement.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r227-release-audit.md)

## [0.1.156-alpha] — 2026-12-15

- R221 scopes saved door poses to their owning chunk and checks duplicate leaf identities before attaching reconstructed architecture.
- R222 resolves competing coastline sources, refines mixed terrain triangles for both rendering and collision, and rebuilds five architecture packets with v2 cache keys.
- Local terrain follows sampled shorelines and ground-level infrastructure more closely. A streamed door no longer inherits another chunk’s saved pose.
- CPU checks matched 680 shoreline observations at two resolutions. The largest remaining measured offset was 1.068 m. Narrow channels, distant transitions, frame time and visual acceptance remain open.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r223-release-audit.md)

## [0.1.155-alpha] — 2026-12-14

- R218 shares the physical collision record contract across architecture worker admission, cache checksum generation and persistent reads; R219 rejects invalid door, sign and inspection metadata using one shared validator.
- R220 rejects duplicate door pose IDs across incoming and retained architecture packets before atomic worker-batch admission. Valid historical checksum layout and the existing reconstruction fallback are unchanged.
- Architecture packets with invalid physical or display metadata, or conflicting door pose identifiers across packet owners, are rejected before worker publication. This is admission hardening, not a new visual reconstruction or control change.
- Fresh scoped checks passed 549 assertions and 200,000 angular comparisons, with strict scoped TypeScript using isolated adapters. Full pinned application, real historical archive integration, geometry, production build and browser/GPU/player validation were not run locally; the mandatory hosted pipeline is unchanged.
- No geographical asset or dependency change, no verified entry-time, FPS or visual gain. Synchronous fallback ownership, physical reconstruction and owner acceptance remain open. R217 is the last independently verified deployed baseline at preparation.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r220-release-audit.md).

## [0.1.154-alpha] — 2026-12-14

- R215–R216 enforce exact structural packet admission for workers and persistent checksums, preserving valid historical digest ordering and the native per-owner rebuild path.
- R217 rejects nonfinite Float32 mesh attributes at both admission boundaries and rechecks the absolute worker deadline after validation; no coordinate or source mutation.
- Invalid architecture packets now fall back to the existing reconstruction path instead of being accepted into a streaming plan. Player coordinates, building geometry, permanent collision assets and controls are unchanged.
- Fresh scoped regressions passed 200,000 angular comparisons, 10 explicit boundary controls, 28 seam checks, 46 deadline checks, 80 owner checks, 61 shape checks, 69 cache checks and 27 finite-attribute checks; scoped strict TypeScript passed with test adapters. Full pinned application, production build and actual browser/GPU/IndexedDB gameplay were not executed locally; mandatory hosted validation remains unchanged.
- No verified loading-time, FPS or visual improvement; semantic record validation, under-60-second entry, physical accuracy and owner acceptance remain open. R214 is the last independently confirmed hosted release at preparation.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r217-release-audit.md).

## [0.1.153-alpha] — 2026-12-14

- R212 uses periodic longitude separation for the shared architecture overlap guard. R213 enforces the existing absolute monotonic worker deadline and retires superseded destination tickets before cancellation or claim.
- R214 admits only complete requested occupied-owner batches before changing the architecture plan; incomplete or misrouted responses fall back without overwriting retained packets.
- The streaming policy preserves existing detail during within-overlap seam crossings and rejects expired or misrouted worker results. Player coordinates, geometry, collision assets and controls are unchanged.
- Scoped replay passed 200,000 angular comparisons, 10 boundary controls, 26 seam and 40 deadline/lifecycle assertions, 65 owner-admission assertions, and strict TypeScript with test adapters. Full pinned local validation and actual worker/mesh/GPU gameplay were not run; the unchanged hosted build gate remains mandatory.
- No verified loading-time, FPS or visual improvement. Live entry under 60 seconds, geographical authority, strict numerical precision and owner acceptance remain open. R211 is the last independently confirmed hosted release at preparation.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r214-release-audit.md).

## [0.1.152-alpha] — 2026-12-14

- R209–R211 move building construction to a worker and reuse verified geometry and collision records from project archives or IndexedDB. Nearby terrain samples reuse conservative water and coastline candidate lists.
- Keep any player-selected destination. Stream detailed interiors and exterior features on approach while retaining distant building shells and physical support.
- Initial static packets cover one measured Belize City context. Other selections can build on demand. Projection, roads and collision indexing still cost main-thread time. Live entry under 60 seconds remains unverified.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r211-release-audit.md).

## [0.1.151-alpha] — 2026-12-14

- R206 removes temporary corner arrays and a closure from oriented box construction while retaining five exposed faces.
- R207 derives sloped disk normals from the emitted fan triangles. R208 computes a separate normal per quad triangle and isolates collapsed faces.
- Sloped disks and bent panels now use their actual face directions for lighting. The same rule covers curb, road, building and tapered landmark meshes using the shared builders.
- Triangle positions, UVs, asset versions and collision rules are unchanged. Player-visible quality, loading time and frame rate still require independent smoke testing.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r208-release-audit.md).

## [0.1.150-alpha] — 2026-12-14

- R203: reject contradictory spawn diagnostic event, phase and reason combinations; preserve the raw console artifacts and distinguish evidence from player admission.
- R204: replace string spatial cell keys and per-query deduplication sets with numeric rows and exact canonical cell ownership in the shared building-clearance index.
- R205: cap derived cell work per ring, per index and per query; oversized finite footprints and broad queries retain exact polygon scan fallback. Iterate vertex bounds without spread and reject invalid coordinates. No physical geometry is removed.
- Final R205 isolated 200,000-query benchmark (1,718 synthetic footprints, eight pairs) averaged 106.523 to 57.702 ms versus R202, 45.83% lower query time with identical result bytes. Actual archived Belize City 1,718-building replay: 120,616 queries and 120,616 reverse-order comparisons matched.
- No verified new visual or live player-entry/FPS improvement; the owner-reported 5–10 minute entry remains open. R202 v0.1.149-alpha is the last verified deployed version at source publication.
- Recovered R204 17/17 and embedded R203 7/7 checksums; fresh 11 diagnostic tests, 90 transition controls, 50,646 synthetic clearance comparisons and 310 additional bounded-index controls passed. Scoped strict TypeScript passed with exact distance excerpt and structural type adapter. No full local pinned application, production build, or interactive browser/GPU validation.
- 241 geometry/source suites registered; unchanged Cloudflare full predeployment gate mandatory. Exact archive query replay is not full scene or collision validation. No permanent asset or dependency version changes. Strict precision, geographical authority, full dependency mapping and owner acceptance remain open.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r205-release-audit.md).

## [0.1.149-alpha] — 2026-12-14

- R200: partition complete CPU chunk construction into 15 bounded subphases without changing physical construction order, aggregate timing or ordinary-frame profiler allocation.
- R201: share strict JSON admission across both browser diagnostic streams; reject duplicate decoded keys, non-JSON constants, inconsistent partial timing and impossible successful zero-build reports.
- R202: reduce exact elevation-cache allocation by storing singleton latitude rows directly and promoting only for distinct longitudes. Preserve the exact coordinate key, LRU order, capacity, invalidation and source-evaluation contracts.
- Controlled local CPU construction of complete archived Belize City chunk bz_r89_c58 (1,718 buildings, 373 roads) averaged 10.824 to 9.711 seconds over two runs per variant (10.3% reduction); building construction averaged 7.086 to 5.989 seconds. All four physical-output digests matched across 6,094,140 owned vertices, collision/trace/inspection records and other measured data. Flat terrain and CPU material/canvas fixtures, not live gameplay.
- No verified new visual fix or live player-entry/FPS improvement. Owner-reported slow entry remains open. R199 v0.1.148-alpha passed all 240 hosted geometry suites and is the last verified active deployment at publication.
- Authenticated exact R199 Git tree and pinned Three/BVH tarballs, reconstructed exact cumulative source. Ten targeted real CPU geometry/engine suites, 69,345 LRU oracle checks plus 10 adaptive controls, 275,000 trace operations, Python diagnostics and packaged-world 5,382 records passed; scoped strict TypeScript passed. Two complete timing pairs; an additional pair did not finish. No full local application typecheck, all-suite pinned run, production build or browser execution.
- Local TypeScript 5.8.3 execution adapter replaces unavailable pinned tsx only for scoped validation; unchanged hosted validation chain required before deployment. Strict precision, geographical authority, full dependency mapping and owner acceptance remain open. No permanent world asset or dependency-version changes.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r202-release-audit.md).

## [0.1.148-alpha] — 2026-12-14

- R197: add bounded CPU construction phase profiling to destination preparation, with separate browser diagnostics and no change to physical publication or actor admission rules.
- R197–R198: reuse the existing local-frame building-only prop clearance index for resident physical occupancy, preserve native ground as a separate predicate, and reconcile both exact unpublished source lineages without discarding their tests or evidence.
- R199: reject incomplete returned chunk-count reports in the shared browser diagnostics parser; preserve valid partial failure reports, zero-ready and all-retained returns. Fresh four negative controls and 40,000 enumerated count states passed.
- Historical profile-lineage local Chromium reached the player at 190.818 seconds; 172.583 of 185.557 CPU seconds were complete chunk construction. Historical shared-clearance synthetic index construction averaged 389.569 to 117.658 ms. Neither is an end-to-end comparison of the combined release.
- No new verified visual, physical, FPS or player-entry improvement; the owner-reported 5–10 minute loading delay remains open. R196 v0.1.147-alpha is the last verified deployed version.
- Fresh exact profiler 20,000 transitions and scoped strict TypeScript passed. Fresh Python diagnostics: six distinct test methods passed (ten discovery executions including duplicated imported methods); 40,000 count-state controls passed. Historical 240/240 geometry applies only to the profiling lineage; merged pinned application, geometry, production build and browser remain unverified.
- Full local exact checkout and pinned dependencies remain inaccessible. Source release uses the unchanged hosted validation gate before deployment, not a waiver of that gate. Strict precision, geographical authority, complete dependency mapping and owner acceptance remain open. No permanent asset or dependency-version changes.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r199-release-audit.md).

## [0.1.147-alpha] — 2026-12-12

- R194: replace per-sample decimal-string dependency keys with exact adaptive numeric rows and ordered snapshots; retain original bounds, overflow, signed-zero, consistency and invalidation behavior.
- R195: retain local and shared construction context as three exact serialized strings rather than repeatedly nesting and escaping the complete neighborhood. Preserve every existing physical dependency and access-road scope; no hashes or approximate equality.
- R196: centralize production signature assembly and extend the independent legacy-equality regression to actual source records, road ownership and elevation sample order. An omitted shared-road component is rejected by the new regression; recover and reconcile interrupted R195 evidence.
- Scoped synthetic recorder replay shows 55.0–75.2% lower recording time with identical snapshot digests. Six paired nine-chunk synthetic signature builds averaged 200.03 to 32.87 ms (83.6% lower), with exact reconstruction of every old signature. Distinct serialized content falls from 39,558,844 to 6,224,581 UTF-16 code units, not measured heap memory.
- No geographical asset changes or new verified visual or player-entry improvement. Owner-reported slow world entry remains open. R193 v0.1.146-alpha previously passed 237/237 hosted geometry suites and deployed successfully.
- Fresh R194 275,000 reference operations; R195 117,992 exact string equality comparisons; R196 1,024 actual signature comparisons and 32 local-field/sampler-order controls passed. Intentional omission of road context fails, restored exact source passes. Scoped source checks only; full R196 pinned application, 239-suite hosted geometry and browser/GPU validation outstanding at source publication.
- Full local pinned archive/dependencies unavailable. Unchanged hosted build gates required before deployment. Strict precision, geographical authority, civil realism, whole-entry measurement and full semantic/runtime mapping remain open. No permanent world asset or dependency-version changes.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r196-release-audit.md).

## [0.1.146-alpha] — 2026-12-12

- R191: replace prototype-only terrain regression fixtures with constructed lifecycle owners; retain original physical and shader assertions. Replace decimal-string construction memo lookup with an exact bounded numeric-coordinate LRU.
- R192: conservatively reject out-of-range finite hydrology chords before full projection; preserve exact distance, side, interpolation, width-aware eligibility and source precedence.
- R193: independently compare both bounded and unbounded metrics with the frozen R190 projection; a reversed-side mutation passes the prior self-comparison but fails the repaired regression. Reconcile the engineering archive, dependency map and release ledgers.
- Scoped world-entry CPU improvements preserve source records, geometry and colliders. R191 archived 600-building paired mean 8.163 to 5.780 seconds; R192 synthetic metric 55 m and 550 m mean reductions about 41% and 16%. These are not player loading times.
- No verified new visual reconstruction, FPS gain or end-to-end entry improvement. Owner-reported slow world entry remains open; prior deployed build R187 v0.1.144-alpha.
- R190 hosted build failed 233/235 geometry suites (two constructor-bypassing terrain fixtures); R191 historical pinned Three/BVH scoped repairs passed. R193 fresh 69,345 LRU controls and 618,730 metric comparisons passed using native TypeScript transform and archived geodesy excerpts. Scoped strict source checks passed.
- Full local pinned source archive and dependencies inaccessible; unchanged hosted application/typecheck/unit/world/237-suite geometry/build gates must pass before deployment. Browser/GPU and owner acceptance separate. Strict precision, geographical authority, civil realism and semantic mapping remain open. No permanent world asset or dependency version change.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r193-release-audit.md).

## [0.1.145-alpha] — 2026-12-11

- R188: enforce exclusive planetary terrain lifecycle ownership through streaming, cleanup and terminal disposal; retain complete ready coverage while deferring optional entry refinement.
- R189: reconcile terrain scene membership around throwing attachment/removal callbacks, initialize transforms before notifications, and defer optional verified bootstrap mirrors until runtime readiness.
- R190: use the shared corrected physical DEM projection without redundant global coastline-distance and presentation noise; keep exact construction samples in a bounded least-recently-used memo. Add exact parity regression and archived entry CPU benchmark.
- Title and world entry have separate bottlenecks. The archived paired 600-building CPU workload fell from 13.43 s to 8.75 s with identical mesh/physical-record digest; source elevation calls fell from 640,882 to 317,122. No source records, terrain dimensions, colliders or L2 assets were removed.
- Owner reports the live title loads fast but world entry takes 5–10 minutes. Full end-to-end speedup, GPU and player acceptance remain unverified; further staged/compiled physical construction work is required.
- Exact R187 tree and Three.js 0.186.1 authenticated. Seven reconciled targeted suites and 2,062 exact terrain height/stage parity probes passed; retained physical terrain and construction checks passed. Local pinned full application/production build unavailable; hosted full validation remains a separate gate.
- Strict precision, source authority, detailed civil reconstruction, full static semantic/runtime mapping and owner acceptance remain open. No dependency version or persistent world asset change.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r190-entry-performance-audit.md).

## [0.1.144-alpha] — 2026-12-11

- R185: retain the six root faces and frame-protected terrain while allowing dormant level 1–3 tiles to yield slots when no safe detail victim exists.
- R186: publish replacement cache and mesh ownership before obsolete geometry retirement; propagate disposal failures without orphaning logical buffer leases.
- R187: detach cache ownership before full cleanup, attempt every retirement, preserve single or aggregate errors, reject cleanup reentry and retire the material even when tile retirement fails.
- World-engine-wide terrain residency and recovery hardening; inactive coarse tiles can be reclaimed under cache pressure. No new measured geography, mesh-detail increase or verified FPS gain.
- Exact uploaded R184 source tree and pinned Three.js 0.186.1 authenticated; actual CPU terrain admission, disposal faults, 280-frame route, tile buffer and topology tests passed. Full pinned application build, hosted validation, browser/GPU and owner acceptance are separate gates.
- Strict precision, measured DEM/bathymetry/landcover, source-constrained coastlines, seams, collision and historical civil defects remain open. No permanent world assets or dependency versions changed.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r187-release-audit.md).

## [0.1.143-alpha] — 2026-12-11

- R182: replace abrupt rectangular provisional humidity regions with continuous bounded climate envelopes and blend terrestrial albedo across legacy classification boundaries. Discrete biome labels and vegetation density retain their prior rules at fixed climate inputs.
- R183: resolve ambiguous wet/dry terrain-grid diagonals using the shared physical center classification; retain vertex coordinates, source heights, skirts, fixed buffer layout and collision authority.
- Provisional land colors transition more gradually across terrestrial climate regions; sampled mixed land/water cells connect the diagonal consistent with their center classification. These are world-engine-wide presentation and mesh-topology changes, not verified satellite land cover or a surveyed coastline.
- R184 fresh exact scoped tests: climate 36,744/36,744; topology 607/607; isolated strict source typecheck passed. Full pinned application and actual Three.js mesh test are required in the hosted build; GPU and owner acceptance remain unverified.
- Measured global DEM/bathymetry/landcover, source-constrained coastlines, LOD seams, streaming performance, historical civil defects and strict precision remain open. No permanent world data or dependency change.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r184-release-audit.md).

## [0.1.142-alpha] — 2026-12-11

- R179: preserve binary64 longitude and near-pole precision in the archived Natural Earth land-mask query; prioritize nearby edge buckets without changing the stored coastline.
- R180: replace the altitude/distance-only terrain refinement policy with framebuffer-aware projected grid spacing. Retain atomic coverage, existing tile grid and memory budgets.
- R181: retain the last valid viewport height during transient zero-height canvas states; reject malformed dimensions. No new external dependency or persistent terrain modification.
- Planetary terrain now requests finer detail according to display resolution and camera projection. The estimated split/merge targets are 12/10.25 pixels; actual visual detail remains bounded by data and streaming budgets.
- Remove synthetic seabed-depth-derived planetary ocean color bands; use a neutral provisional open-sea palette while preserving physical terrain, inland water and ice.
- Fresh local R179 numerical controls 1218/1218, R180 baseline 61/61 and R181 expanded terrain controls 69/69 passed; coverage regression and isolated strict TypeScript checks passed. Full pinned application, hosted build and browser/GPU acceptance remain separate gates.
- Regular-grid coastline loss, DEM seams, measured global elevations, bathymetry, land cover, high-speed swept collision, streaming timeouts and strict precision remain open. The legacy browser reference is not a completed native engine.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r181-release-audit.md).

## [0.1.141-alpha] — 2026-12-11

- R178: replace hand-authored global land polygons and coastline perturbation with archived Natural Earth 5.1.1 1:10m source coordinates, native binary64 indexed land/water queries, deterministic offline reconstruction and project-owned generated payload. Preserve detailed Belize DEM/hydrology precedence.
- R178: remove the procedural orbital texture baker and satellite-style albedo/normal/specular/night overrides. Render streamed WGS84 terrain geometry using sampled vertex colors and geometry normals; retain local water handoff and physical patch cutout.
- R178: separate physical camera projection from detached inspection, remove high-speed chase lag, release forced street-chunk residency for airborne actors at 18 km clearance, and preserve actor focus and descending re-admission.
- Double maximum playable flight targets to 12 km/s normal and 24 km/s boosted per horizontal/vertical axis. Preserve near-ground precision and existing Q/Space/Shift controls.
- Third-person flight camera retains a 0.22 m near plane and follows the actor-relative arm instead of trailing hundreds of metres at high speed; actual rendered character visibility awaits browser verification.
- Remove the fabricated orbital skin; orbit and ground now use the same terrain source classification. Natural Earth is generalized coastline data, not complete measured elevations or exact canal geometry.
- R177 hosted build passed 219/219 geometry suites and deployed v0.1.140-alpha. R178 fresh local exact-source flight 40/40 and camera policy 23/23 passed; independent source-index parity 317/317 passed. Full hosted release, generated archive reproducibility, shader execution, actor frustum and user smoke must pass separately.
- Global measured relief/bathymetry, narrow inland waterways, coarse mesh shoreline interpolation, high-speed swept collision, streaming timeouts and strict numeric precision remain open. Provisional fallback elevations are explicitly classified as synthetic.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r178-orbit-audit.md).

## [0.1.140-alpha] — 2026-12-11

- R176: reject wall rings outside their collision envelope before index allocation, retaining conservative bounds and separately indexed roof eaves.
- R177: local-clearance adaptive playable character flight, bounded descent and lateral velocity reset on flight exit; preserve existing WGS84 and collision integration.
- Retain R176 regression controls and add flight-policy, actual controller and registry transaction tests.
- Playable character accelerates progressively above 15 m local clearance. Press Q to toggle, Space to ascend, Ctrl/C to descend, WASD to move and hold Shift for faster high-altitude flight. Developer camera unchanged.
- Flat 60 Hz policy simulation reaches 100 km clearance in 32.8 simulated seconds normally and 19.1 with Shift; actual browser timing and owner acceptance require testing.
- R176 scoped 62/62 and R177 altitude policy 40/40 passed locally. Full pinned application, integrated actor and registry fixtures, world integrity and production build must pass hosted validation; owner acceptance separate.
- Strict physical precision, high-speed swept collision, streaming performance, source qualification and world reconstruction remain open; no permanent world asset changes.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r177-player-flight-audit.md).

## [0.1.139-alpha] — 2026-12-11

- R171–R172: shared direct and analytic physical-query admission rejects invalid coordinates, heights, intervals, metric scales and used geometry operands before returning a hit or miss.
- R173–R174: validate detached collider bundles and bound cell enumeration; publish independent immutable collision snapshots with authenticated preparation and typed read-only query views. Rejected replacements preserve previous physical support.
- R175: recover exact application/native/build inputs and all locked dependencies, reconcile stale recovery files, and synchronize release metadata and engineering continuity.
- Global collision preparation and physical query reliability improvements. Title version and bundled changelog updated; no new permanent world geometry, dimensions, controls or vehicle assets.
- Smoke after hosted validation: title/changelog, repeated chunk residency and replacement, bridge and sidewalk traversal, roof/slab camera and ordinary vehicle movement.
- Exact source application typecheck, unit tests, production build and packaged-world integrity passed. Full geometry/native evidence is recorded in the R175 engineering audit; hosted release identity and interactive owner acceptance are separate.
- Strict planetary precision, source qualification, geometry envelope consistency, query-radius coverage, snapshot performance and real-world visual acceptance remain open.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r175-release-audit.md).

## [0.1.138-alpha] — 2026-12-11

- R166–R167: shared native terminal stream admission rejects failed reads and trailing bytes while accepting clean EOF with caller-enabled exceptions; structural, authenticated, scene and terrain readers retain exact wire formats.
- R166–R169: global physical support eligibility before reduction, finite ordered vertical intervals, and canonical coordinate, height and radius admission at public collision-query boundaries. Preserve valid reach, spawn and signed-height semantics.
- R170: cumulative publication checkpoint; Fresh scoped browser-source regressions (1,247 admission and 378 layered checks, six adjacent suites), supplemental strict TypeScript and six optimized native runners passed. Full pinned application and hosted build must be verified separately.
- Strict physical precision, original geographical source qualification, live caller recovery and owner gameplay acceptance remain open.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r170-release-audit.md).

## [0.1.137-alpha] — 2026-12-10

- R161–R162: shared payload-backed native decode capacity for structural chunks, authenticated input, diagnostic scenes and terrain. Preserve exact formats, role identity, digest verification and rollback; 18/18 native compiler/sanitizer configurations passed during R162.
- R163–R164: persistent SHA-512 payload store, strict JSON inventory, portable partial archives and offline complete assembly; seven exact tarballs preserved; 98 of 105 remain unavailable locally. R164 full native renderer and 5,382 packaged-world records passed.
- R165: scheduled cumulative engineering publication, previous recovery archive and regression re-audit, synchronized version and all release ledgers. Local full application gate blocked; hosted locked build is a separate gate. No new browser gameplay or permanent world assets.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r165-release-audit.md).

## [0.1.136-alpha] — 2026-12-10

- R156–R157: native residency transaction capacity and revision admission before geometry staging or borrowed-input copying. Preserve physical/visible identity, rollback and immutable leases.
- R158–R159: relocate the Knowledge Base to `10-99/knowledge/`; migrate active references, validate tracked regular paths and preserve exact historical source backup identities. Four-round publication cadence.
- R160: exact published archive verified; optimized native renderer/residency, support, terrain, civil, corridor and evidence runners pass; source registry and world integrity pass. Full hosted application gate separate. No new legacy gameplay or permanent world assets.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r160-release-audit.md).

## [0.1.135-alpha] — 2026-12-10

- R153–R154: primary cutover and retirement of preview routes, verified against exact R152 hosted build and owner screenshots. R155: publish accumulated hosting configuration, synchronized release identity and repository landing documentation. No new gameplay or permanent world assets.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r155-publication-audit.md).

## [0.1.134-alpha] — 2026-12-10

### R151–R152 owner-authorized engineering checkpoint
- Backend: shared release heading admission rejects ambiguous stale headings, ignores fenced examples and enforces strict UTF-8; repair README and knowledge-base continuity. No dependency or permanent world asset changes.
- Frontend: updated release identity and bundled changelog only; no new physical geometry or gameplay mechanics.
- Validation: scoped regression and release metadata checks; full hosted build and physical acceptance separate. [Audit](10-99/knowledge/project_engineering_reference/artifacts/r152-release-audit.md).

## [0.1.133-alpha] — 2026-12-10

### R145–R150 cumulative engineering release candidate
- Backend: shared bounded descriptor verification for source archives and catalogue, externally pinned construction manifest, strict release history and specialized ledger parity.
- Frontend: locally bundled title-screen Changelog, version selector, separate backend and playable-world sections, limitations. No new physical geometry or gameplay mechanics.
- Scope: engineering preview, not physical-world acceptance. See [R150 audit](10-99/knowledge/project_engineering_reference/artifacts/r150-release-audit.md), [backend](CHANGELOG_BACKEND.md) and [frontend](CHANGELOG_FRONTEND.md).


## R149 — staged source archive repair (5/5)

- Engine: recover the complete reconciled source tree and 105 exact locked dependencies. Unify L1 snapshot, content-addressed reuse and pinned local OSM verification with shared bounded descriptor and SHA-256 admission. No source or runtime geometry change. [Audit](10-99/knowledge/project_engineering_reference/artifacts/r149-source-archive-audit.md).
- Frontend: no additional intentional visible world changes; retain the integrated R148 main-screen changelog candidate.

## R148 — staged release history and title UI (4/5)

- Engine: preserve published release history; reject malformed UTF-8 and duplicate or noncanonical notes before build. Retain the full R147 catalogue manifest pin and descriptor bounds.
- Frontend: staged main-screen Changelog with separate backend and playable-world sections; no new playable-world assets or mechanics. Not published. [Integration evidence](10-99/knowledge/project_engineering_reference/artifacts/r148-full-tree-integration.md).

## R147 — staged engineering continuation (3/5)

- Require separately retained manifest SHA-256 at construction admission; reject rehashed substitutions and invalid CLI pins before artifact IO. Importer emits validated observation. Repair reviewed-ground fixture dependency closure after first full run 209/210; final full application and synthetic PBF gates pass; strict precision still fails. No new player-visible changes. See [backend changelog](CHANGELOG_BACKEND.md), [frontend changelog](CHANGELOG_FRONTEND.md) and [R147 audit](10-99/knowledge/project_engineering_reference/artifacts/r147-catalogue-pin-audit.md).

## R146 — staged engineering continuation (2/5)

- R146 (uncommitted 2/5): exact R142 tree 63c57f620a4fc3d80005c5c4de13f44df3357b15 and exact R145 tree afb22b16c4d12c030949e118a0b09bfe5c639ab4 recovered. Published R144 eb672707cdfa2aefc30fe6224df9a17bf7758a4f v0.1.132-alpha, Cloudflare build 1fbc11e5-dad1-4fcc-b1ff-d081df1c889b SUCCESS 2026-12-08T23:11:44.395Z; served SHA and live browser unverified. R145 source/test closure full npm validate PASS with consistent R142 release metadata; actual R145 PBF mutation fixture PASS. Reproduced manifest FIFO block (2s deadline); shared descriptor-bound bootstrap and matching canonical exclusive writer enforce 1 MiB schema-1 UTF-8 metadata budget. R146 canonical/identity/descriptor/manifest controls and actual PBF integration PASS; release identity, typecheck, unit, 5382 world records, production build, 210/210 geometry PASS, 15 Python tests PASS where stated. 105 locked Linux x64 payloads verified, offline npm ci PASS, Node 22.16.0 vs pinned 22.23.5. Static map 879 files regenerated using available TypeScript 5.8.3 vs prior 5.9.3; semantic/runtime/native linking not proven. Strict precision FAIL/BLOCKED (26 runtime candidates, 262144 legacy samples, 821 saturated); original PBF raw access denied, original catalogue/DEM unresolved. Native matrix historical, not rerun; actual actor/GPU/browser/owner acceptance unverified. No source geography, permanent asset, package or release version changes. Read-only hourly monitor restored, other six paused. No branch write; R147 next 3/5, R150 cumulative commit only after validation. Historical 139 requirements and 118 aliases preserved; 8 partial/139 (5.76%), 0 formally accepted; ETA unavailable.

## R145 — staged engineering continuation (1/5)

- Pin absolute archive root, validate path at open time, admit one regular-file descriptor, bound reads to expected extent plus EOF probe, verify exact SHA-256 and close on cancellation. Focused controls PASS; PBF integration fixture corrected but full run pending. No release or dependency version change. No new playable geometry.

## [0.1.132-alpha] — 2026-12-08

### R143–R144 — pinned catalogue admission identity
- Snapshot expected file path, byte count and SHA-256 before lazy iteration; verify exact consumed bytes without mutable caller reauthorization. Registered canonical JSON and focused substitution controls pass on Node 22.16.0. R144 repeats the failing R142 baseline and validates exact repaired blobs. No dependency, permanent world asset or playable geometry change. Owner-authorized scoped commit; full hosted build, integration and owner acceptance remain separate gates. See 10-99/knowledge/project_engineering_reference/artifacts/r144-commit-audit.md.

## [0.1.131-alpha] — 2026-12-08

### Owner-authorized cumulative R131–R142 engineering release candidate
- R131–R141 retain the accumulated source admission, terrain and spatial numerical contracts, role-aware geometry persistence and authenticated native residency. R142 rejects empty resident chunk replacement; explicit eviction remains distinct. Exact local and hosted validation recorded separately. No new production world assets or playable browser geometry.

## R141 — uncommitted engineering continuation

- Require independently expected persistent chunk byte identity before native residency preparation. Reject valid altered geometry without losing previous support. Preserve R64CHK1 and diagnostic formats; shared format constants and native SHA256 oracle. No release, gameplay, permanent asset or dependency changes. See `10-99/knowledge/project_engineering_reference/artifacts/r141-asset-admission-audit.md`.

## R140 — uncommitted engineering continuation

- Prevent resident-owner revision reset; add experimental R64CHK1 role-aware L2 geometry codec and staged L3 admission; validate exact temporary-file reload and constructed civil fixture. Repair stale knowledge metadata. No release, dependency, permanent asset or browser gameplay change. See `10-99/knowledge/project_engineering_reference/artifacts/r140-chunk-audit.md`.

## R139 — uncommitted engineering continuation

- Reject malformed diagnostic frame shape before serialization. Add experimental revision-checked L3 resident chunk snapshots with shared render/support index. No release, dependency, permanent asset or gameplay change. See `10-99/knowledge/project_engineering_reference/artifacts/r139-residency-audit.md`.

The latest heading is the exact version displayed in the game title and HUD and in release.json. Each gameplay-affecting update increments the version. Commit SHA distinguishes exact builds, including documentation-only commits. No entry implies owner acceptance.

## [0.1.130-alpha] — 2026-12-08

### R138 — uncommitted spatial rounding and role-aware interchange
- R138 audited exact R137 tree `031cff43683e6d4c8c2108da6f24d0e856ced1f9` (75 package and 1,182 source checksums PASS). Fresh R137 terrain suite PASS. Reproduced 18 unsupported-rounding admissions across TriangleIndex construction, trace, traceSurface, tracePhysicalSurface, physics64::probe and render under three non-nearest modes; all reject after shared spatial and render-entry guard integration, preserving caller mode. Added role-aware diagnostic R64SCN2 scene serialization: exact binary64 geometry and uint64 IDs/roles, legacy R64SCN1 read remains explicitly all-solid, unknown roles reject before publication; independent octet round-trip and actual visibility 2 m versus solid support 4 m at four coordinate offsets, 28 malformed controls per configuration. All 21 native configurations PASS, 54 new rounding checks, 84 packet negative controls, 407,304 orientation comparisons, 15 Python methods, 14 dependency-free JS fixtures, release and 5,382 world records PASS. Census, retained extracts and source registry byte-identical to R137. Strict precision FAIL: 26 runtime lexical candidates, 262,144 legacy elevation samples, 821 saturated. Original PBF/catalogue raw authorization denied; no original DEM recovery. No permanent assets, browser gameplay, dependency or release changes. Full locked app/typecheck, GPU, actor, browser and owner acceptance NOT RUN. No phase advancement; historical partial 8/139 (5.76%), formal 0/139; ETA unavailable. GitHub R130 SHA unchanged, exact Cloudflare build SUCCESS; seven reporting automations paused. No candidate commit or deployment.

### R137 — uncommitted native terrain and geodesy rounding admission
- R137 independently audited exact R136 tree `c6bffee90f6dc8b140b6562a86a81c37e189a14b` (72 package and 1,178 source checksums PASS). Fresh R136 codec/terrain/mesh/support regression PASS. The new negative regression against R136 reproduced 16 unsupported-rounding admissions: Grid::read, coordinates, sample, WGS84 toEcef and buildPatch under each of FE_DOWNWARD, FE_UPWARD and FE_TOWARDZERO, plus a datum callback leaking FE_DOWNWARD. Shared `native/math64/roundingMode.hpp` requires FE_TONEAREST, never changes caller state; terrain grid, projection and patch boundaries enforce it, and patch assembly checks the mode immediately after each callback. All 16 reject and preserve caller mode in each of GCC, Clang and nonrecovering ASan/UBSan (48 checks). Ordinary exact-node sampling, collapsed-axis rejection, 458,752 synthetic baker samples and physical mesh/support parity preserved; independent ECEF error unchanged at 1.6308535968561075e-9 m. All 21 native configurations, 407,304 orientation comparisons, 15 Python methods, 14 dependency-free JS fixtures, release and 5,382 world records PASS. Census, retained roads and registry byte-identical to R136. Strict precision FAIL: 26 lexical runtime candidates, 262,144 legacy samples, 821 saturated. Original PBF/catalogue raw authorization denied again; no original DEM recovery. No new permanent assets, browser gameplay, version or dependency changes. Full locked application build/typecheck, GPU, actor, browser and owner acceptance NOT RUN. No formal phase advancement; historical partial 8/139 (5.76%), formal 0/139; ETA unavailable. Published R130 exact SHA unchanged; Cloudflare exact build SUCCESS; all seven historical reporting automations paused. No candidate commit or deployment.

### R136 — uncommitted represented native terrain axes
- R136 audited the exact R135 tree `9afdc492aeddcef957afbec5c45d5515868dc06b` (70 outer checksums and 1,174 source checksums). Fresh R135 PBF spatial/semantic/identity controls PASS. Reproduced two defects in native NARE v3: sampling the actual codec fixture at its represented centre node returned 2.0000000000730545 m instead of stored 2.0000000000020002 m; a three-node latitude axis spanning one binary64 ULP was admitted. Shared `native/terrain64/gridAxis.hpp` preserves historical coordinate arithmetic, rejects non-strictly monotonic represented axes before payload allocation, and brackets lookup using bounded binary search of those same represented nodes. Exact node matches return stored values; off-node interpolation remains bilinear source sampling, not triangle support. Regression: 18 exact node queries across normal and two-ULP valid grids, both collapsed axes rejected, existing independent WGS84 vertex error 1.6308535968561075e-9 m, 458,752 synthetic baker nodes and patch/render/support tests PASS. All 21 native configurations, 407,304 orientation comparisons, 15 Python methods, 14 dependency-free JS fixtures, release and 5,382 world records PASS; census, retained road and registry outputs byte-identical to R135. Strict precision FAIL (26 runtime candidates; 262,144 legacy samples, 821 saturated). Original PBF/catalogue bytes remain blocked after renewed authorized retrieval; no original elevation recovery. No permanent assets, browser gameplay, version, dependency or published changes. No formal phase advancement; historical partial 8/139 (5.76%), formal 0/139. Full locked app/typecheck/browser/GPU/actor/owner NOT RUN.

### R135 — uncommitted spatial source membership
- R135 audited exact R134 candidate tree `eab33f20b2fb2b8c3e3a7d439568052217b0efe6` (78 outer checksums, 1,170 source checksums). Reproduced a rehashed wrong-cell cycleway assignment with unchanged aggregate memberships; R134 admitted it. Shared `catalogueSpatialMembership.mjs` now replays source-grid ownership at writer and reader, including selected loads: exact road/waterway/civil/site coverage, legacy building-center/natural-area midpoint single ownership, POI cardinality only; validates named cell bounds against the schema-1 grid. Schema-1 remains Belize-specific configuration, no new regional catalogue schema. No coordinates or stored source assets changed. Raw/zlib round-trip and ten new corruption controls per encoding (wrong-cell writer/full/selected reader, five other exact-coverage families, bounds writer/reader) PASS. Fresh 21 native configurations and 407,304 orientation permutations, 15 Python methods, 10 source-only geometry and 4 other dependency-free JS fixtures, release and 5,382 world records PASS. Census, retained-road and source registry outputs byte-identical to R134. Original PBF/catalogue raw retrieval denied again; full national coverage/memory and original identity not verified. Strict precision FAIL (26 candidates, 262,144 legacy samples, 821 saturated); prior offline install ENOTCACHED, current full app/typecheck/browser/GPU/actor/owner NOT RUN. No runtime geometry, dependency, version or permanent asset change; no commit or formal phase advancement.

### R134 — uncommitted consumed-byte admission and acyclic provenance
- R134 reproduces two R133 defects: a canonical road table replaced after its separate checksum read admits an unverified record, and the source registry admits cyclic provenance. Replace the hash/reopen path with shared `catalogueArtifactBytes.mjs`: NDJSON hashes the consumed stream and admits only after complete digest/size validation; membership/overview/search parse their verified resident buffer. `auditSourceRegistry.py` now validates acyclic provenance iteratively. Actual prior failure and repaired raw/zlib integration, four exact-byte mismatch controls, two cycle controls and an acyclic forward-reference control pass. All 21 native configurations, 407,304 orientation permutations, 15 Python methods, 10 source-only geometry and 4 additional dependency-free JS fixtures, 5,382 world records and release identity pass. Registry, 97-pack census and 634 retained-road audit replay byte-for-byte; all five pinned GitHub blobs independently match local identities. Fifteen original-source registry entries remain blocked; renewed Project/Library recovery did not yield original bytes. Strict precision FAIL (26 runtime lexical candidates; 262,144 legacy samples, 821 saturated). Locked offline install FAIL (ENOTCACHED yoga-layout 3.2.1); application typecheck/build/browser/GPU/actor/owner NOT RUN. No new runtime geometry, permanent assets, dependency versions or release changes. No phase advancement or additional milestone credit.

### R133 — uncommitted canonical catalogue admission and registry
- R133 reproduces R132 accepting rehashed NDJSON with conflicting duplicate bridge keys. Replace all schema-1 catalogue read boundaries with fatal UTF-8/canonical JSON and LF row admission; manifest, membership, overview/search and NDJSON all validated. Synthetic PBF round trips and malformed controls PASS; 634 retained roads and 97-pack census replay exactly. New 20-record source registry: 5 repository bytes verified, 15 blocked, no invented backup links. Fresh 21/21 native configurations, 407,304 orientation checks, 10 source-only geometry fixtures, manifest recovery, 14 Python audit methods, world 5,382/5,382 and release PASS. Strict precision FAIL; original-source bytes BLOCKED, locked app/browser/GPU/actor/owner NOT RUN. No permanent world/runtime/dependency/release changes or phase advancement.

### R132 — uncommitted shared source metadata admission
- R132 audited R131 exact candidate tree `4091150ca00e2036ae50b130ead8cf46dab342dc`, 40 package checksums and 1,153 source checksums; fresh nine prior Python methods PASS. R131 accepted five actual archived-record mutations (direction, bridge, sidewalk side, surface, junction). Replace width-only replay with shared `roadRecordSemantics.mjs` producer/admission used by extraction, catalogue construction, rehashed catalogue validation and retained audit. Required and optional fields, exact width provenance, classification, name/ref, bridge/surface, lane/service/direction/junction/sidewalk attributes now match the producer; no defaulting missing metadata or silent normalization. All five reproduced mutations reject, eleven new retained metadata negative controls and one positive fixture pass, 634 actual unique records/651 occurrences and the 97-pack census replay byte-identically. Synthetic raw/zlib PBF catalogue round trips and rehashed corrupt bridge rejection pass; no original source PBF decode. Fresh ten Python audit methods, source semantics/civil/site/manifest tests, 5,382 world records, release consistency, precision inventory controls, 14/14 optimized GCC/Clang native configurations and 271,536 orientation permutations PASS. Sanitizer matrix interrupted by execution timeout (not verified); strict precision FAIL (26 lexical candidates; 262,144 legacy samples, 821 saturated); full locked application build and actual browser/GPU/actor/owner acceptance NOT RUN. No physical geometry, permanent assets, dependency versions, release or remote changes. Raw PBF and catalogue retrieval again denied. No phase advancement or additional milestone credit.

### R131 — uncommitted offline evidence validation
- R131 reproduces R130 accepting a 700 m numeric road width with an unchanged two-lane estimate. The retained audit now invokes a single offline Node batch to replay the original roadSemantics.mjs and roadWidthDefaults.mjs policy for each unique record. Exact represented width, evidence basis/value, lane count and raw highway/aeroway classification must agree. Seven negative width/provenance controls and three positive width-basis controls pass; all 634 unique retained records (651 occurrences) replay unchanged. This is global source admission, not a survey or geometry reconstruction. Three original source files located in Library still fail raw-byte authorization; no replacement extract used. R130 published tree exact, 20/20 outer checksums, 971/971 frozen inputs; exact GitHub SHA and Cloudflare build success 2026-12-08T16:18:23.672Z, owner-provided release manifest matches. Fresh nine Python audit methods, manifest recovery, road semantics, release identity, 5,382 world records, 21 native configurations and 407,304 orientation oracle comparisons pass. Strict precision FAIL; full local locked web build/typecheck and runtime/owner smoke NOT RUN. No physical geometry, permanent world assets, dependency versions or release changes. No formal phase advancement.

### Owner-authorized cumulative R123–R130 engineering checkpoint
- Publish the exact accumulated native reference and source-audit changes, with synchronized release identity. R123–R127 add physical participation, finite civil geometry, full footprint/connectivity admission and bounded exact-sign orientation with rounding contract. R128–R129 add multi-band road corridors and explicit source evidence reconciliation. R130 hardens geographic JSON admission, re-audits 38,283 legacy roads, recovers 634 retained native records and restores the exact original compact catalogue manifest. The full original PBF and catalogue are listed online but raw-byte retrieval remains blocked. No new persistent world assets, runtime browser construction or dependency version changes.
- R130 evidence: 21/21 native configurations, 407,304 orientation checks, 9 source-only geometry suites, 3 prior units, 8 Python audit methods, manifest recovery and 5,382/5,382 world records passed. Strict precision remains failed; full locked web validation requires the new exact-SHA Cloudflare engineering build. Browser/native GPU/actor and owner acceptance remain outstanding. No production promotion. The preceding R123–R130 records describe their original uncommitted state; publication is governed by this release heading and the canonical continuation handoff.

## [0.1.129-alpha] — 2026-12-07

### R126 — bounded exact-sign civil topology predicate (uncommitted)
- R126 independently reconstructs R125 tree `9ef5df1df1563b89bea6d7feaf901af940e566f9`; R125 footprint validation rejects a valid thin planar strip as boundary backtracking because coordinate subtraction rounds away a 2^-55 m separation before the compensated determinant. Replace all strip orientation tests with `native/math64/orientation2d.hpp`: a conservative separated-determinant filter, then error-free two-sum and FMA product expansions of the six original-coordinate products for uncertain signs. Fixed 12-double stack storage; represented chart coordinates zero or absolute value in [2^-200, 2^200], IEEE round-to-nearest, no fast-math/reassociation/contraction. Out-of-domain values explicitly reject. Exact sign is for the represented chart, not unrounded WGS84/projection coordinates, and not a general 3D intersection predicate. No geometry, epsilon, datum, IDs, or physical-role changes. Actual R125 regression exits nonzero with `civil footprint boundary backtracks`; repaired thin-strip control passes, as do the prior 24 negative civil controls, Craig Street controlled fixture and five dateline cases. Independent Python Fraction oracle (test only) evaluates 22,628 represented triples: 9,530 negative, 3,569 collinear, 9,529 positive; C++ tests all six permutations (135,768 checks/configuration) and four domain-rejection controls. Fresh GCC, Clang and nonrecovering ASan/UBSan 15/15 across renderer, terrain, support, civil and orientation. Nine source-only geometry commands, three unit commands, 5,382 persistent world records, release version, precision controls and synthetic locked npm recovery pass. Strict precision FAIL; full R126 web/strict test/browser/GPU/actor validation NOT RUN. Published R122 commit and successful Cloudflare build verified unchanged. No production performance or live gameplay acceptance claim. No new release commit, permanent asset, dependency or release change. No phase advancement.

### R125 — actual civil face connectivity admission (uncommitted)
- R125 reproduces a public footprint validator contract defect: R124 reused presumed station endpoints without validating all actual supplied faces. A malformed repeated vertex was accepted by the expanded native test. Validate finite, exact 3D equality of both previous station endpoints and both shared diagonal endpoints before projecting each next station; no snapping, tolerance or geometry mutation. Seven new direct malformed-face controls (six independently displaced endpoints, one NaN), valid direct admission, 24 total civil negative controls, prior curved/open, overlap, seam, Craig Street, role and five dateline fixtures pass. Fresh GCC/Clang/nonrecovering ASan/UBSan 12/12; nine source-only geometry commands, three unit commands, 5382 world records, release version, precision negative controls and synthetic npm recovery PASS. Strict precision FAIL; full R125 locked web/strict test/browser/native GPU/actor acceptance NOT RUN. Published R122 SHA 57d5cabdccf89a516f74733121d1928305e3bc59 and Cloudflare build 2d7bd07d-37c4-4f03-af16-1e73f580b1ad success verified unchanged. No new commit, permanent asset, dependency or release change; no phase advancement. Direct connectivity is not a cross-feature topology, grade, source survey or exact-predicate guarantee.

### R124 — uncommitted civil topology admission
- R124 reproduces an R123 open strip whose final cell duplicates its first despite all cells having locally outward winding. New `native/civil64/stripFootprint.hpp/.cpp` validates the emitted open strip in one bounded tangent chart: positive projected face orientation, simple perimeter, adjacent backtrack rejection, deterministic x-sorted edge sweep with explicit comparison budget. `buildStrip` now requires `FootprintLimits` (radius in metres, uint64 max_pairs); no geometry modification or tolerance widening. A nonidentical overlapping revisit, coincident closed ring, radius and work exhaustion reject; valid curved strip, five dateline fixtures, independently generated seam, archived Craig Street controlled dimensions and visual/solid separation pass. GCC/Clang/nonrecovering ASan/UBSan 12/12; 17 invalid civil controls; nine source-only geometry commands, three unit commands, 5382 world records, release identity, precision negative controls and synthetic npm recovery pass. Strict precision FAIL; full R124 web/strict test/browser/native GPU/actor acceptance not run. Published R122 SHA 57d5cabdccf89a516f74733121d1928305e3bc59 and Cloudflare successful build 2d7bd07d-37c4-4f03-af16-1e73f580b1ad verified unchanged. Reference open strips only; closed rings, grade-separated or cross-feature topology and source truth require separate admission; no universal exact-predicate or performance claim. No new commit, permanent asset, dependency or release change.

### R123 — uncommitted physical-participation and civil-strip work
- R123 verifies the exact published R122 tree `9190b624b60c09d2d908a85970e20522e4f2dddf` at GitHub SHA `57d5cabdccf89a516f74733121d1928305e3bc59`, v0.1.129-alpha. Cloudflare engineering build `2d7bd07d-37c4-4f03-af16-1e73f580b1ad` succeeded at 2026-12-07T23:16:53.610Z: pinned Node 22.23.5, 105 locked dependencies, application typecheck, 12 unit commands, 209/209 geometry, 5382/5382 world records, production build and preview release checks. Owner-supplied manifest matches the actual build log. Hosted evidence applies to R122 only. R123 reproduces the absent physical participation contract: a visible nonsolid overlay is classified as supporting geometry in the unclassified R122 index. Explicit solid/visual-only roles now filter before physical ray depth/ties; render visibility and genuine solid blockers remain. One immutable triangle/BVH owner; terrain bed explicitly solid; R64SCN1 render packet remains solid-only legacy transport. Native finite civil strip constructor accepts explicit WGS84 boundary stations, ellipsoid heights, required role, source feature key and SHA-256 provenance, primitive ID range and caller edge/triangle budget. No inferred width, global footprint reconciliation or persistent civil asset claims. Archived Craig Street width fixture (7 m, not independently surveyed), five global dateline controls, exact shared seams, outside rejection and 12 invalid controls pass. Fresh 12/12 native compiler/sanitizer configurations, 9/9 source-only geometry, 3/3 dependency-free unit, world integrity, release identity, precision controls and synthetic recovery pass. R123 whole-engine precision FAIL; local complete web validation unavailable, native actor/GPU and owner acceptance open. R123 uncommitted; no permanent assets, version/lock or deployment changes.

### R122 — published engineering preview (historical pre-publication notes follow)
- R122 replaces cancellation-sensitive 2x2 determinants in shared native vector cross products and projected triangle edge weights with symmetric explicit binary64 FMA residual compensation for close finite products. R121 rejected a valid near-parallel camera and a nonzero-area face (exact determinant 2^-54); independently retaining R121 projected weights returned 1 m instead of 2.5 m for an exact dyadic sloped interior fixture. R122 passes positive/negative controls, preserves winding, collinear rejection, exact shared edge, near/far and prior regressions. Not a general exact-predicate or production performance claim. R121 recovery followed a redirected URL before rejection; R122 denies redirects before the second request. Loopback and synthetic offline npm ci pass. All nine native configurations, nine source-only geometry commands, three dependency-free unit commands, 5382 world records and release preflight pass. Full locked web validation remains blocked by unavailable registry/cache; strict precision FAIL. Cloudflare exact R109 preview build a4df85ec-178e-459f-b87b-21162dfd222a succeeded; no R122 cloud build, commit, deployment or next phase. Owner cannot download to PC; use an online file/runner route only, no local collector requirement.

### R121 — uncommitted continuation
- R121 repairs the native reference camera basis: construct the cross product from independently power-of-two-scaled source directions before unit normalization, explicitly reject zero/nonrepresentable directions and a collapsed perspective scale. R120 accepted proportional vectors (1,2,3) and (11,22,33) and a smallest-positive binary64 FOV; both now reject. Six collinear cases, three scaling cases, valid camera and two malformed packet controls pass; existing R120 depth and other native regressions retained. The actual locked package inventory is 199 entries, 105 Linux x64/glibc payloads, 94 incompatible optional entries excluded. Default cache contains none; alternate system cache contains only seven exact payloads across the full lock. Registry DNS/proxy unavailable. New optional locked-payload recovery utility verifies SHA-512 and exact lock identity; synthetic collect and offline npm install pass, real acquisition NOT RUN. Nine native configurations, nine source-only commands, three unit commands, world integrity and release preflight pass. Strict precision and full legacy gates remain blocked; no publication or phase advancement.

### R120 — uncommitted continuation
- R120 replaces projected depth evaluation to make identical face permutations and exact-on-edge sloped depth deterministic within the reference build. Original winding, exact constant depth, strict clipping, stable ID policy and prior slope/normal fixes retained. Both new regressions fail R119 and pass R120. Nine native configurations, nine source-only commands, three unit commands and all 5,382 world records pass. Full legacy validation and strict precision still blocked. No commit, deployment or next phase.

### R119 — local engineering checkpoint; publication gate blocked
- Accumulate R110–R118 work and correct shared native triangle depth clipping: equal active barycentric depths are returned directly, including constant-depth shared edges/vertices. Preserve the existing oblique interpolation, edge functions, winding, exact uint64 tie policy and strict clip bounds. Reproduce prior renderer and support false misses, then pass 20 translated plane cases and 40 one-ULP outside controls, plus physical max-drop controls.
- All nine native compiler/sanitizer combinations, nine source-only geometry commands and 5,382 persistent world records pass. Locked npm acquisition remains unavailable, strict whole-engine binary64 compliance fails, and production/browser/GPU/player acceptance remains open. This version identifies the local candidate, not a deployed release. No permanent geographical data or dependency versions changed. No next phase admitted.

## [0.1.128-alpha] — 2026-12-07

### R118 — uncommitted full-source replay and physical threshold correction
- Reconstruct exact R109, R116 and R117 trees. Replace inverse-trigonometric slope comparison with a positive-alignment cross/dot inequality; retain R117 subnormal normalization and strict parallel fixtures. Add actual near-perpendicular hit threshold controls.
- Nine native compiler/sanitizer gates, nine source-only regressions and packaged world integrity pass. Locked npm install, full legacy gate and strict binary64 compliance remain unresolved. No publication or gameplay acceptance.

### R117 — uncommitted physical support and vector normalization
- Correct strict zero-slope classification and subnormal vector normalization; R118 supersedes the angle comparison while preserving the regression fixtures.

### R116 — uncommitted shared binary64 spatial/physical probe and handled batch rollback
- Repair actual elevation baker non-file destination partial publication; stage all changed targets, preserve prior copies and roll back handled synchronous replacement failures. Recovery copies retained on rollback failure; crash atomicity and concurrent-reader isolation not claimed.
- Move native reference BVH to shared spatial64 geometry/index; keep original compact renderer Hit/frame packet. Add bounded physics64 support using same triangles, exact ray depth/ID and on-demand winding normal; reject malformed face normal extent. Actual frame/support and terrain-probe tests. No native player collision, civil source reconstruction, original elevation recovery or deployment.

### R115 — uncommitted native binary64 terrain ingestion and construction staging
- Repair elevation baker publication ordering: complete both grids and encoded rasters before first write; registered actual failure-preservation, successful replacement and idempotence regression. No multi-file IO atomicity claim.
- Add strict native NARE v3 grid reader, independent shared binary64 vector math and WGS84 forward projection, explicit-datum terrain patch triangulation and headless Scene integration. Test actual writer and both full synthetic baker grids; reject original legacy v1 assets. No actual source acquisition, permanent terrain replacement, collision/GPU/desktop or owner acceptance.

### R114 — uncommitted native binary64 seam and elevation codec; documentation reconciliation
- Repair a reproduced double-miss at a shared triangle edge using common ray-aligned edge functions; preserve binary64 depth and stable tie handling.
- Introduce NARE v3 with binary64 bounds/extrema/samples and uint64 dimensions, wire construction baker and production parser, retain legacy reads and original assets unchanged. Strict whole-engine precision gate remains failed; no GPU, desktop or native gameplay deployment.
- Update living engineering documentation and operational instructions; classify historical documents in the applicability index, retain all historical registers unchanged.

### R108 recovery / R109 — cumulative R103–R107 lifecycle and resource accounting release candidate
- Recover R107 exact source; reconstruct missing R108 work independently, not byte-identical to the interrupted candidate. Guard diagnostic attachment against reentrant cache flush. Track unique returned chunk-owned CPU backing allocations across staged, resident and retired states; expose observed peak and combined bytes in developer telemetry. No hardware GPU-memory claim or new universal memory cap.
- Preserve R103–R107 destination, RAM demand, physical publication, retirement and cache invalidation corrections. R107 snapshots all owned Three.js resources before callback-capable cleanup, and isolates diagnostic failure observers from source failure/cooldown results. No geography or dependency changes. Scope remains subject to the release validation and live owner acceptance.

## [0.1.127-alpha] — 2026-12-07

### R106 — uncommitted postcommit retirement and cache callback ownership (release identity unchanged)
- Isolate old Three.js resource disposal in a bounded one-batch retirement queue after synchronous actor admission. Keep precommit rollback synchronous and expose cleanup errors/counts independently of committed physics.
- Revalidate RAM request identity after publication and readiness callbacks; log observer exceptions without deleting verified current records. Reproduce both failures against R105; expand actual manager and cache regressions. No permanent geography or dependency changes; arbitrary actor/prop rollback and physical/GPU acceptance remain open.

### R105 — uncommitted physical residency admission (release identity unchanged)
- Replace eager actor RAM demand with one-use reserved staging, generation/revision checks and demand commit at physical publication. Failed or cancelled staging retains old demand and visible/collision ownership; the existing candidate cleanup retires detached geometry.
- Forward destination generation/control predicate to the actual physical manager before publication. Enforce absolute monotonic required-load and permit deadlines even when synchronous work blocks timers. Expand actual repository/cache/manager and deadline negative controls. No persistent geography or package changes; post-publication rollback, GPU and live gameplay acceptance remain open.

### R104 — uncommitted destination publication replacement (release identity unchanged)
- Defer infrastructure publication until the synchronous one-use permit claim, retain its live reservation through construction and dependent prop restoration, and bound abandoned permit lifetime. Reject stale/denied claims and discard changed parked poses.
- Cancel outstanding destination entry before runtime cache invalidation or title XR termination; recheck active managed XR and occupied-vehicle eligibility. Expand negative controls and real ChunkRamCache integration. No permanent world assets or package changes; no cross-component rollback or physical gameplay acceptance claimed.
- Complete the interrupted R103 serial validation and independently run every R104 registered geometry/source suite. See full register and validation evidence; no release increment or publication without owner authorization.

### R103 — uncommitted continuation (release identity unchanged)
- Reproduce and repair reentrant destination reservation retirement, cancellation during successful release, and stale readiness across the await boundary.
- Require a generation-bound one-use authorization for actor entry/reset/teleport and parked-actor return; reject retired or already-consumed claims. Preserve world asset data and existing source authority. No synchronous geometry/prop rollback or physical gameplay acceptance claimed.
- Expand spawn and flight-return regressions, regenerate static source map and preserve the complete R102 register as the R103 prefix. Final validation evidence in R103 register.

### R102 — audited in-world search and destination lifecycle release (owner-authorized candidate)
- Publish R101 shared title/atlas destination search, preserving street search, exact coordinates, physical preparation, map-demand isolation and failure/retry.
- Reject repeated, composed and already-consumed discrete scene shortcuts; ensure destination reservation release exactly once and reject superseded construction results. Retire atlas listener/frame ownership and suppress late travel callbacks on disposal.
- Desktop/XR title entry now shares an immutable target and busy gate; use the locked XR Blocks session manager rather than bypassing its event lifecycle. Managed-session ownership prevents duplicate entry; headset and live physical acceptance remain unverified.
- Permanent world assets and dependency versions unchanged. Physical reconstruction and GOV-005 acceptance remain open.

## [0.1.126-alpha] — 2026-12-07

### R101 — in-world destination search (uncommitted candidate, release identity unchanged)
- Reuse the title destination catalogue in the existing M atlas search bar: searchable country selector, categories, paging, exact/manual coordinates, Show on map and Travel here. Preserve native street search, inspector and camera action. Independent DOM namespaces and form state; one shared catalogue.
- Keep atlas controls and underlying HUD blocked during asynchronous travel, retain target on refusal/error, and close only after explicit success from existing safe destination preparation. No external geographic IO, new constructed assets, release or deployment change. CPU/DOM evidence is not live physical or GPU acceptance.

### R100 — title destination selection and accumulated R99 repairs
- Add searchable country/territory/region dropdown, country-scoped destination search, Cities/Towns/Villages/POIs/Vistas/Other places filter, and 60-record paging of the existing offline atlas and verified native index. Preserve exact WGS84 source coordinates and manual entry; label atlas versus mapped records and cross-border membership. Exclude orbital and linear-way entries other than named bridges. Native detailed coverage remains Belize; other regions may have atlas anchors only.
- Route ordinary and XR title entry through the same validated coordinate selection and existing destination preparation, reject invalid inputs, freeze during ordinary entry, and preserve native keyboard actions. No external geographical requests or changes to permanent world assets. DOM fixture/CPU validation is distinct from live physical spawn acceptance.
- Include the previously validated R99 bounded optional storage work and actor/map demand isolation. Historical R99 register retained; full scientific, terrain and GOV-005 acceptance gates remain open.

## [0.1.125-alpha] — 2026-12-07

Owner-authorized R98 cumulative engineering checkpoint (R93–R98). Includes stage-relative camera, detail and collision fixes, bounded streaming admission, resident terrain support, and terrain buffer accounting. R98 immutable-source 200/200 regression evidence retained; release preflight and deployment are separate gates. No scientific, browser or owner acceptance implied.

### R99 — uncommitted engineering candidate (release identity unchanged)
- Replace unbounded deferred optional browser mirrors with settlement-held work leases. Separate map inspection/warm prefetch from required actor demand, with explicit read headroom and admission-local footprint retention to avoid repeated optional evictions; required loads retain precedence. Extend sampled work diagnostics and actual-cache regression coverage. No permanent assets, release identity, browser or deployment acceptance change. See R99 register.

### R98 — cumulative engineering repair
- Retire obsolete sector-pack request identities, suppress stale errors and preserve work leases until settlement; conditional integrity rejection cannot invalidate a newer same-key pack. Add reusable byte leases and fixed-layout terrain backing-buffer accounting including detached staging/scratch; expose logical byte telemetry and test pressure without reducing mandatory root coverage. Default count and permanent assets unchanged; not process RAM/GPU, universal streaming or visual acceptance. See R98 register.

### R97 — cumulative engineering repair
- Incorporate owner-directed GOV-005 specification. Bound actual outstanding chunk/sector-pack operations across cache generation flushes; shared idempotent work leases and protected deterministic eviction. Admit planetary terrain within its existing 760 resident count before publication, retain current coverage and prune unrequested hierarchy metadata. Expose operation and terrain count pressure diagnostics. Register two actual-cache/quadtree CPU regressions; no new geographical asset, HLOD representation, surveyed terrain, byte/GPU budget or release/deployment claim. Task 17 remains open.

### R96 — cumulative engineering repair
- Reconcile eligible dry local mesh terrain and physical fallback with a bounded exact-triangle index. Preserve registered infrastructure precedence and raw wet/mixed/masked/outside-core support; do not admit unresolved shoreline topology. Share ground fallback with truck chase camera and require current terrain/chunk revision.
- Stage canal mask drawing/readback before texture publication, retain a packed CPU mask, and replace absolute-height coarse cutout ceiling with geodetic local footprint. Three registered CPU suites and expanded wiring/lifecycle tests. No whole-world surface authority, permanent asset, surveyed terrain, release or deployed change. See R96 register.

### R95 — cumulative engineering repair
- Separate explicit physical actor demand from camera-only chunk admission without splitting paired visible geometry/collision or enlarging the 3×3 resident radius. Title uses its own camera focus. Preserve parked vehicle barrier/mesh pairing and occupied visibility.
- Reconcile a bounded stable physical terrain revision once for local detail, scene presentation, warmup and automatic flight HUD. Withdraw a stale cutout on late revision failure. Restore the parked actor through the existing generation-safe destination lease before re-enabling control. Three new registered CPU suites and expanded existing tests; no full world transaction, surveyed datum, browser or performance acceptance. No permanent asset, release or deployed change.

### R94 — cumulative engineering repair
- Use actual camera ground clearance for local terrain/foliage, chunk and settlement visibility, beacon/truck detail, texture blending and shadows. Preserve absolute physical sea-plane and atmospheric references. Automatic flight and near plane use nearest terrain/water boundary; reconcile idle camera after bed hydration without adding commanded travel. Signed beacon anchors follow dry bed or local water stage; invalid sampling preserves resident markers.
- Separate scene simulation, diagnostics, location/HUD cadence, terrain warmup and atlas-dependent teleport catalogue. Eliminate constants/atlas/geodesy initialization cycle. Four new registered CPU suites and expanded beacon anchors; see R94 register. No permanent world assets, version, commit or deployed change.

### R93 — cumulative engineering repair
- Replace absolute-zero free-flight clearance, detached HUD/measurement, atmospheric/ocean medium and audio routing with shared terrain-relative bed/stage classification; preserve signed dry elevations and mapped stages. Stage destination before publication, reject nonfinite inputs, use AGL for near-plane precision. Extract atmospheric shaders, global scene input and presentation helpers; scene lifecycle still requires decomposition. Extract ordered world presentation and add three registered CPU regressions. No permanent world asset, released version or deployed change.


## [0.1.124-alpha] — 2026-12-04

Engineering checkpoint R92: cumulative R70–R91 repairs; owner authorized commit. This checkpoint does not constitute scientific terrain admission, browser acceptance, or production promotion. Local R91 full regression evidence is preserved; release-only changes are validated separately. Deployment and exact served SHA require independent verification.

### Cumulative R70–R91 engineering history
- R91: use shared local water stage and dry classification for procedural foliage; reject dry/inland coral, deep submerged mangrove, and remove unrelated absolute altitude cut for terrestrial vegetation. Stage owned instance transforms/colors/counts before publication; preserve resident buffers on failed sampling, reject reentry and release instance resources on disposal. Actual source replay and new CPU regression; no surveyed species, whole-patch/GPU rollback, source authority, version or deployment change. See R91 register.
- R90: replace remaining absolute-elevation sign rules in coarse/detail terrain presentation, spawn search/final altitude, water-state/camera clearance and truck support with shared bed/stage validation. Detailed tile lift now reaches its actual local stage, dry terrain never lifts; include full lift in tile bound. Preserve original wheel reach/slope/obstacle and spawn ring policies. Extract camera/input lifecycle from characterController.ts. Real Macal tile replay and synthetic DOM/camera parity; no source promotion, release increment or live acceptance. See R90 register.
- R89: use shared dry/wet classification instead of absolute elevation for local terrain seating, preserving elevated submerged beds and seating mapped dry negative-height banks. Share strip/disk physical top footprint math, removing separate seating-only expansions and unbounded endpoint clamping. Reject contradictory explicit stage metadata transactionally. Existing datum, 8 cm seating policy, triangle geometry and physical support arbitration retained. No source admission, release increment or deployed acceptance. See R89 register.
- R88: share legacy bed/stage classification across terrain sampling, collision and vehicle support. Reproduce actual archived Macal positive-height bed misclassified as dry; explicit local channel stage replaces sign-only water inference, coastal channel stage matches existing mesh policy, buried channels excluded. Reject submerged truck wheel/exit support including registered decks while preserving above-water deck support. No height or source-authority change; no physical browser acceptance. See R88 register.
- R87: replace dispose-before-build detailed residency with detached mesh/door construction and prepared collision indexes; publish only complete replacement neighborhoods at one elevation revision, then retire superseded resources. Reject nonfinite/reversed collider envelopes and refresh door diagnostics only after pose/collision publication. Extract chunkGpuCandidate.ts/chunkGpuResources.ts, add production-prototype regression and actual archived CPU parity. No new terrain authority, release increment or deployed acceptance. See R87 register.
- R86: transactional local terrain mesh writer preserves resident positions, colors, normals, bounds and update versions after failed construction. Local environment invalidates the failed patch/cutout and defers revision publication until component construction succeeds. Two registered CPU regressions cover both native grid sizes and failure/retry lifecycle. No source-priority, collision authority, release increment or deployment change. See R86 register.
- R85: mirrored derived reference row contracts reject invalid geographical coordinates, negative uncertainty and reserved aggregate labels; actual regional/survey comparisons reproduced byte-for-byte. No live gameplay or source authority change. See R85 register.
- R84: independent reference audit admission now checks physical datum and units, source dependency discovery, explicit grid and geoid contracts, strict bounded descriptors and capped numerical error. Reproduced contradictory EGM96/feet admission and 100 m arithmetic corruption under excessive tolerance; both reject. Granule-balanced descriptive residual diagnostics retain conditional status. Exact prior regional/survey numerical results preserved; no authenticated HDF5 acquisition, physical authority, release or deployment change. See R84 register.
- R83: hash-pinned conditional ATL08 reference intake, complete native/raw DTM and EGM2008 comparisons, historical GNSS HAE comparison and actual Copernicus boundary replay. New offline tools only; no physical source priority or production terrain admission, version increment or deployment. See R83 register.
- R70/R71: transactional bounded native terrain demand admission and generation-qualified lifecycle/cleanup; native application regression validated with pinned dependencies.
- R72: shared bounded regional antimeridian longitude chart for compatible native terrain mosaics; strict source/overlap/mask contracts retained. Full scope and evidence in R72 Master Repair Register. No release increment, live terrain installation or production acceptance.

- R73: exact one-sided signed-meridian endpoint alias correction in individual and mosaic readers; explicit nested same-product RHE2 resolution tiers, strict shared-node/mask validation, complete-stencil priority and authenticated catalogue-session opt-in. Experimental only; mixed-source publisher, broad periodic and boundary/LOD/physical acceptance remain open.

- R74–R75: shared periodic mosaic endpoint ownership and strict one-cell trimmed circular coverage; archived source and geoid controls retained.
- R76: shared standalone longitude closure with original native storage aliases, actual tile/chunk locality and scalar/batch regression evidence. Research only; no new assets, live physical authority, release increment or deployment. See R76 Master Repair Register.

- R77: verified exact pole-row ownership in standalone and mosaic native terrain readers, including explicit nested resolution tiers; bounded admission and regression evidence. Wider pole rows and actual publisher seams remain unverified. No live authority change. See R77 Master Repair Register.

- R78: bounded full-native-pack polar admission and contiguous authenticated RHE2 tile-row validation, with wide-row, partial-tile, mask, corruption and cancellation regression evidence. No new terrain authority, permanent asset, release increment or deployment. See R78 Master Repair Register.

- R79: hash-pinned reviewed integer source decoding for RHE2 only, native source-encoding provenance and strict default rejection; independent native-centre overlap comparison and actual GEDTM30 version / Copernicus DTM–DSM source replays. Cross-product admission remains rejected; no new live terrain authority, production assets, version or deployment. See R79 register.

- R80: bounded lossless native source subdivision, exact derived-source and encoding-review lineage, manifest-last publication and independent full native-byte/seam replay. Actual 120M-cell filtered GEDTM30 regional source converted into two 60M-cell research packs; synchronous and authenticated asynchronous seam parity verified. No production source priority or live terrain authority. See R80 register.

- R81: strengthen independent native partition audit against rehashed contradictory datum/unit/registration/nodata/source metadata, dependent TIFFs and ambiguous evidence JSON. Preserve original 120M-cell replay and native seam parity. Generated Python caches excluded. Post-release ATL08 v7 acquisition candidate identified; raw observations not acquired. No world authority, release or deployment change. See R81 register.

- R82: replace caller-dependent primary TIFF discovery with a shared pre-isolation source-file contract across RHE1, RHE2, global geoid, regional partition and independent partition audit. Reproduced hidden external mask admission in all four producers; eight external mask/PAM rejection cases, four self-contained positives and two regular-leaf rejections. Preserve immutable archive decoding, existing internal overviews and R80 full-source numerical evidence. Independent ATL08 reference acquisition remains blocked. No live authority, asset, release or deployment change. See R82 register.

## [0.1.123-alpha] — R68 engineering release identity correction
- Advance the release identity across the game, package, lockfile and changelog after the owner observed that the R68 commit still served 0.1.122-alpha. The R68 source-height, signed-geoid and ellipsoidal-height construction candidate and authenticated terrain catalogue extent repair remain in the engineering branch.
- The existing game world manifest and runtime terrain authority are unchanged. Deployment, browser/player acceptance and physical terrain, water, road and collision alignment must be verified separately against this commit.

## [0.1.122-alpha] — Owner-authorized cumulative R28–R35 world-engine checkpoint
- R67 uncommitted: bind direct staged-catalogue verification to actual bytes; explicit reviewed DTM/geoid build selection, shared live micro-terrain grid, player-demand asynchronous candidate construction and F2 diagnostics. Actual 37,507 source/PROJ controls and 32 candidate mesh ray probes PASS; no live surface/collision installation. Full 169-suite execution PASS with final release-selection test/lint and opt-in isolated staging gate separately PASS; see register for timing qualification. No asset/version/commit/deploy change.
- R65 uncommitted: replace asynchronous RHE2 anchor-tile batch ordering with a shared bounded authenticated corner frontier for single packs and mosaics, preserve dependency/short-circuit and arithmetic. Actual 5018 exact parity, terrain 1484 distinct chunks once (388800840 bytes versus R64 944849552); combined 392120436 bytes, 73.8485% less than scalar. 669-query fixture, actual 23440 cross-pack controls and 13 affected suites/core PASS; full 167 NOT RUN; no asset/version/commit/deploy change.
- R62 uncommitted: consistent HTTP range request/response extent admission; optional shared session cache/read/chunk leases and bounded FIFO scheduling across verified terrain/geoid readers. Original R61 defect reproduced; 37 HTTP negative controls, 16 shared-budget negatives, both real loopback delivery modes pass selected actual geographical controls and concurrent bytes; 2054 objects reconstruct exact packs. Core, 11 affected registered TS and 2 producer suites PASS; full 165 inventory NOT RUN, production integration outstanding; no release, permanent asset or deployment change.
- R64 uncommitted: cache-before-transport-factory admission with rollback, common masked source ownership and authenticated async cross-pack mosaic under one shared budget. 5864 synthetic native, 11728 batch parity, 59 rejection controls; actual 23440 native/reverse/normalized and 46880 batch-order controls PASS; fresh independent PROJ references. Final 12 affected suites and core PASS, full 166 inventory NOT RUN; no asset/version/commit/deploy change.
- R63 uncommitted: charge pending manifest admission before hashing; bind HTTP transport from one verified descriptor. Shared bounded native query planner and async geoid/normalized batches preserve scalar interpolation and missing data. Actual 5018 regional exact parity, aggregate 36.7641% fewer bytes, 11415 global geoid reference queries PASS; both HTTP delivery modes selected controls retained. Core and scoped tests PASS; full validation status in R63 register. No production activation, release or deployment.
- R50 uncommitted: R49 integer precision audit/rejection, explicit masked Float32 RHE2 and bounded tile reader, exact all 97.2M actual source cells and 5018 range queries PASS; previous RHE1 scoped replay PASS; research-only, full native/build/runtime not run, no version/asset/commit change.
- R47 uncommitted: self-contained immutable elevation source and explicit metre-unit contract, typed RHE1 metadata, bounded same-product native mosaic, finite bridge point/tangent station query. Actual native source and 4018 cross-pack checks, 147/156 geometry PASS (3 timeout, 6 not run), 12/12 unit PASS. DTM/datum and pinned/production validation pending; no version/commit or public asset change.
- R46 uncommitted: native Copernicus DSM L1 archive and RHE1 shared-lattice research heightfield, actual San Ignacio profile trial, full-range bridge extrema/terminal station and strict finite river crossing; retain verified WGS84 cube-sphere. 24 targeted geometry suites and offline importer pass; source/asset admission and pinned full validation pending. No release/version/commit change.
- R45 uncommitted: mapped elevated-river bridge grade, preserve connected endpoints and remove artificial pedestrian overpass lift; NARE v2 full-range Float32 writer and backward-compatible validated reader. Actual San Ignacio native test and 20 targeted regressions pass, world/release pass; 12 new Master Plan requirements, source terrain still unresolved, no commit or asset/version change.
- R44 uncommitted re-audit: correct 240 historical order-dependent finite collision configurations, choose actual earliest capsule entry across all active owners on unchanged path; preserve inward initial-overlap blocking and clear retreat; fix 120 interim overlap failures. New registered chronological-contact regression. Final actual-source replay 150/150 geometry; 12/12 unit; 161/161 distinct; Every final execution returned zero. Strict collision graph PASS; release PASS; world PASS, 6 artifacts/5382 chunks/0 failures. Pinned compiler/build blocked; browser/performance NOT RUN. No commit/version/world asset change.
- R43 uncommitted re-audit: correct 264 graded-height and 60 destination-radius finite collision misses, preserve existing finite source dimensions and short-sill policy, exact singleton and split-height intervals, shared circle entry; add two registered regressions. Final actual-source replay 149/149 geometry; 12/12 unit; 160/160 distinct; All final executions returned zero. Strict collision graph, release/world PASS; full pinned compiler/build blocked, browser/performance NOT RUN. No commit/version/world asset change.
- R42 cumulative candidate: exact Three.js 0.186.1 lockfile integrity verified; full local actual-source geometry147/147 and unit12/12 PASS (158 distinct; installed TS5.8.3 adapter, not pinned compiler). Exact R41 replay 780 finite-contact defects corrected across endpoint caps, side-entry/end-exit, wrong-side endpoint overlap and spatial cell seams. Shared bounded finite capsule entry and cell coverage, preserve normal/stop distinction, height and source dimensions. Decompose registry 625→294 governed token lines with public API compatibility; all previous assertions retained, one new native registry suite. Actual hotel/compound/coastline, Swing/BelCan bridge parity and all inherited geometry pass. Strict collision graph,513 syntax files,world5382/0,static map589 PASS; full pinned lint/build/browser/performance pending. No asset, version, commit or deployment change.
- R41 cumulative uncommitted candidate: exact R40 replay 276 old defects (12 fixed compound facade relocations,24 dry foundation holes,240 short-barrier misses). Shared grade fallback now respects fixed entrances; replace all-or-nothing foundation spans with bounded mixed-grade dry plan and exact mesh/barrier emission, compact nearly-collinear faces. Remove arbitrary 20cm finite barrier cutoff, retain micron degeneracy guard. Actual archived hotel 145 faces,1391 plan samples,4181 height and3975 exposed perimeter checks,30 formerly missing sites restored,0 missing in sample. 12 fixed compound and12 eligible alternatives; 9864 mesh checks,432 aperture,360 barrier crossings/360 above/360 extension/720 camera PASS. 146 geometry registrations,56 actual-source PASS/90 missing-three BLOCKED; unit10 PASS/2 BLOCKED. Syntax506 files, pure strict TS, release and world5382/0 PASS. Map582 files. Full native/build/browser/performance pending, no version/asset/deployment change.
- R40 cumulative uncommitted candidate: owner source ZIP verified exact 766-blob R37 tree; 19 R39 paths applied. Separate numeric primitives from renderer, actual R38 registry and entry fixtures pass. Replace isotropic facade clearance with finite oriented corridor/road-capsule contact; 54 old false rejects corrected; 36,449 archived candidate walls, 62 direct and 298 full-run opportunities restored (312 distinct), 852 independent comparisons zero overlap, five old reserve penetrations removed. Extract final access/grade orchestration (builder 538→487 governed lines); actual archived hotel final edge7, .767711m raise, 2.65m headroom, five steps. 144 geometry suites retained: 54 actual-source PASS/90 missing-three BLOCKED; units 10 PASS/2 BLOCKED, no executed assertion fail. Full pinned compiler/build/browser and owner acceptance pending, 579-file static map regenerated. Complete R40 register preserves all history; no version, source asset or deployment changes.
- R38 entrance re-audit (uncommitted): R37 exact Cloudflare build 34f518aa-816f-4298-9218-0eb07f5c3605 at d7bac754364e88d48fef094ffdfe4fd269c212e2 passed 137/137 geometry and deployed engineering preview. Owner supplied matching release.json. Reproduced 60 R37 defect witnesses in 12 chart/orientation combinations: 48 missed blocked/wet/longitudinal/toe discontinuities and 12 missing second-tread side-barrier pairs. Replace fixed five-wide and sparse stations with bounded .20m lateral/.09m longitudinal sampling (retain exact old witnesses), measure toe and .08m landing transition jointly, retain conservative old side guards and add per-side sampled grade exposure. Preserve 2m run, .18m riser, .36m tread, source envelope and terrain. Scope PASS: original 96 flights, 3996 mesh/support, 576 foundation, 576 side, 30 negative, 3 slope; new 12 dry, 48 rejection, 24 side, 12 budget and 12 malformed-plan no-write controls; strict scoped TS PASS. Two added tests, 139 suites, full native NOT RUN. No commit, source asset or version change.
- R39 entrance admission re-audit (cumulative uncommitted R38/R39): exact R38 replay and 264 old defect witnesses PASS (48 direct grade, 36 clearance, 108 malformed flights, 48 stale frames, 24 wet seam gaps). Shared bounded contact grid and final route admission replace unchecked primary/compound occupancy; historical three-point grade probe remains preliminary only, all detailed-builder and alternate/grade paths use complete checked admission. Bind flight to exact final doorway, reject malformed/stale plans before writes, include seam dry grade, emit admitted plan. Retain dimensions, all existing tests and mapped/reviewed frontage restrictions. Scoped PASS 48 grade and 36 clearance rejects, 12 dry/direct/blocked/flight/alternate controls each, 12 valid flights, 24 seam rejects, 120 malformed and 48 stale no-write controls, all prior 96/3996/576/576/30/3 and R38 coverage controls. Three added suites (142 total); full builder, compound, registry, browser and performance NOT RUN. No commit, source asset or version change.
- R37 global entrance correction candidate: R36 exact Cloudflare build 777c7429-1634-4bcb-a450-a7ad153180ff passed 135/136 geometry suites, including all original 134 and planetary mesh scale. Sole 6.8m building fixture failed entry-unresolved because .741484m procedural plinth exceeds old four .18m risers (.72m), although 2m facade space exists. Replace fixed-count plan with bounded clearance-derived treads; five .148298m risers, 1.8m run, .08m sampled landing margin, dry/unblocked exact-edge and grade checks, preserve slope positives and unchanged source envelope/foundation aperture. Scoped numeric execution: 96 configurations, 3996 mesh/support probes, 576 foundation and 576 side barrier controls, 30 negative and 3 slope controls PASS; exact old/new witness 2/2; scoped strict TS PASS. Retain all existing assertions; strengthen actual builder/collision support test, add building-entry-vertical-access.ts (137 suites). Full native validation pending, uncommitted. No geographic rescaling or permanent asset edits.
- Same-version owner-authorized R36 correction: exact Cloudflare parent build 6d5e6f4d-399a-4043-a939-1b78a16e1284 at 9066c04771c56ef58b417d075f8d8165987f4122 passed full TypeScript, unit/world (5382 records, zero failures), and 133/134 geometry. Sole failure building-two-storeys.ts:52: R31 expanded a legacy 6.4m two-storey total as if it matched the current 6.8m estimator. Require raw and independent integer count and rounded levels*3.4m numeric agreement; measured/reviewed/ambiguous totals preserved. All previous assertions retained. Actual pure TS: 600 matching, 2100 ambiguous, 600 retained, three legacy and three explicit-total controls PASS; pure strict TypeScript PASS. Two added native fixtures measure actual roof dimensions/clearance and six-root/detail planetary mesh diameter (NOT RUN locally). WGS84 axes, movement units, source XY and permanent world assets unchanged. Country polygon, terrain detail and actual architecture/visual acceptance remain open. Complete R36 register preserved; exact corrective build pending. No production promotion.
- Exact R35 candidate: all 25 source/test blobs reconstructed against committed parent 33ba6f496b45eca6198f7ce8cbb2d5ed52e48fd2 and independently matched to manifest. Broad/reciprocal carriageway continuity and transactional width reconciliation; lane paint, grade and building-envelope/storey repairs; shared inland channel datum and rendering-independent physical sampling; WGS84 atlas metric and local chart ownership; graded retaining banks and source-relative freeboard. No arbitrary geographic rescaling or source-asset modification.
- Fresh archive 390/390 checksums, inherited road/bridge, R31/R32 terrain/datum and R33 scoped atlas controls rerun; full local replay timed out during R33 tail, not a full fresh pass. Independently reran seven delivery cases, 472 actual scoped channel mesh/submergence probes, 20 source-relative bank controls, five interface and three invalid controls, scoped channel TypeScript PASS. Isolated fixture substitutes are not native rail/collision proof. All 25 exact source/test blob identities verified; release and knowledge files added separately. Prior exact Cloudflare parent succeeded; new native validation and preview pending.
- Source accuracy remains unresolved: national/district polygon measurement, coarse DEM/bathymetry, tidal stage, real building dimensions/interiors, road overlaps, 35 CAB and 11 Western Avenue unresolved decisions, wall/rail/mesh support, full source map, gameplay and owner acceptance. 0/125 fully accepted, 8 partial. Complete historical register preserved in knowledge artifacts/milestone-1-master-repair-register-r35.txt; engineering branch only, no main promotion.

## [0.1.121-alpha] — Owner-authorized cumulative global corridor and bridge checkpoint (R22–R27)
- Second deployment recovery (same unreleased version): build b5a5e87b-cdc4-4db1-9cdf-d8e412e472af at f45cdbaf29a941a495baef512cf5a6577230f3a9 passed 131/132 geometry suites; the split fixture incorrectly demanded an inference-only pairedSinglePassage flag on explicitly measured roads. Production topology assigns this flag from inferCarriagewayDimensionContext.singlePassages, which excludes measured dimensions. Replayed the archived source-only harness with exact predicate: four unmeasured roads true, four measured roads false, all base widths 4m, both source orders, 364 canonical quad probes PASS. Assert flag polarity explicitly, retain every width, lane, mesh and support assertion, add diagnostic identities. No production code or version changed. Full renderer CI rerun pending.
- Deployment recovery (same unreleased version): Cloudflare build 0b63738f-7d3a-4259-8bbf-6f5f81ddf4c4 at ef29a439f836faada8c89664f010b7f2763f022e passed production TypeScript, unit/world checks (5382 records, zero failures) and 131/132 geometry suites. Sole failure road-width-defaults split 1,2.1 expected the pre-R25 narrow short-way geometry. Canonical source-only reproduction with production junction normalization confirms all four clear split ways maintain 6.4m and two lanes, with preserved 4m measured controls: 364 independent finite-quad probes in both input orders PASS. Preserve every prior probe under the corresponding measured/unknown contract; add full edge probes, explicit measured short-way control and reversed source order to the registered renderer/support gate. No production code, release version or acceptance thresholds changed; full CI rerun and deployment pending.
- Apply the exact eleven R27 source/test paths to parent 95ea6d7222129de0f3eb830f87b6a09049b1cce1. Interpret directional lane evidence, retain explicit dimensional and structural protection, inherit higher lane counts only over supported finite reciprocal intervals, replace premature whole-span junction veto with station-specific protection, and use finite radial roundabout clearance. Permit certified approach separators only outside clipped circulating cores.
- Synchronize eligible straight and curved shared-way widths, including endpoint rollback, and certify actual canonical triangles against competing pavement and fixed obstacles. Conservative grade-independent overlap veto remains; physical overlapping junction/unequal-width geometry is not yet reconstructed. No location-specific exceptions, source coordinate changes or archive mutation.
- Bound generic short straight bridge foundations to the deck extent; remove unsupported generic central piers, preserve protected and longer-span fallback. This is a geometry improvement, not structural certification or a repair of suspended canal slabs.
- Fresh R27 archive verification 280/280 and scoped reproduction PASS: 25 regression modules, nine scoped strict TypeScript modules, 120 instrumented bridge emission cases and seven fallback equivalence controls. Original false-certification release probe failure retained in candidate evidence; revised probe preserves pavement coverage and rejects two overlapping seam spans. Archived flat-elevation CAB subset 307/357 certified under stricter audit (50 unresolved); four direct overlaps, six additional invalidations not individually classified. Western Avenue 11 previously unresolved spans and CAB historical 112.865052 m² conflict remain open.
- Full production TypeScript, native geometry/collision, build, deployment and owner visual acceptance not verified at commit authoring. No new vehicle fleet implementation: existing single-truck runtime remains a blocker. Milestone 1 remains 0/125 fully accepted, eight partially implemented. Engineering branch only, no main promotion.

## [0.1.120-alpha] — Owner-authorized divided-road lane reconstruction and shared vehicle dynamics candidate
- Deployment gate audit: build 6d2525b8-b30b-4dc2-b9a3-3de5df2e0a69 reached 131/132 geometry suites; sole failure road-width-defaults paired road mesh 5,2.1 was the superseded 4m rendered width expectation for unmeasured median roads. Preserve original physical ray expectations under explicit measured single-lane inputs; independently require the new 6.4m default, both lane separators, median gap, support parity, protected split seam and widened far spans, and tertiary outer pedestrian continuity. Exact same synthetic canonical source-quad checks pass locally; full renderer checks pending on corrective test-only commit. No production source changes or skipped gates.
- Reconcile actual facing median-boundary cells before final pavement, preserve explicit/locally reviewed widths and independently evidenced lane counts including one-lane/asymmetric roads, and default unknown divided-road directions to two lanes. Inferred higher counts require full same-count direct-peer coverage on each finite span. Provisional 3.2m/lane, 0.5m median reserve and 1:4 taper; physical obstacle vetoes and unresolved diagnostics. Recompute divider cells, canonical pavement/support, finite sidewalk/clearance consumers and lane markings. Preserve existing finite unpaired opposing paint, previous native tests, measured dimensions and source positions. No broad ID-based widening.
- Continuation 20 recovered 178/178 checksums; previous 24 executable modules rerun. Corrected peer count propagation reproduced: 10 incorrectly classified three-lane spans become five evidenced three-lane plus five default two-lane spans; reversed input parity. Western Avenue 71/82 locally certified source spans retained; 11 unresolved, not surveyed or native terrain proof. Canonical tapered edge paint tested; measured-pavement sampling and mapped-path finite cuts wired, full integration CI pending. 24/24 final isolated executable modules and seven scoped strict TypeScript modules pass; full repository checkout blocked by DNS and absent local renderer dependency. No assertions weakened. 25 engineering paths: 11 tested full-file blobs exact, 14 guarded parent-context wiring paths. Full native suite and deployment pending.
- Shared mass/torque/gearing/grade/braking/grip dynamics used by existing dump-truck controller. Provisional sedan/SUV/pickup profiles and tested deterministic right-lane parking candidate planner only; no live multi-vehicle spawning, entry/exit registry, independent vehicle collision, suspension or crash certification. 432 numerical force/steering/grade cases pass. Milestone 1 remains 0/125 fully accepted, 8 partial. Engineering preview only; no main promotion.

## [0.1.119-alpha] — Owner-authorized cumulative Milestone 1 Continuations 01–17 engineering preview
- Deployment recovery (same unreleased version): build d63c0cbd-24b4-4f07-a379-c018edf346e1 at dd48e71a0b1c14d1d175c64fb78d1a2c01752060 passed full TypeScript, unit/world (5382 records, 0 failures) and 131/132 geometry suites. Freetown through-section failed because only one of the previously equal 7.4m fallback ways retained its 7m archived estimate. Preserve the existing wider shared endpoint for a proven broad override, exact previously equal resolved dimensions, bounded taper, identity/grade/finite miter and unambiguous ownership. Use common endpoint half-width in pavement, median exclusion, sidewalk offsets and support broad phase; protected measured widths unchanged. No new geographic exception, no blanket rollback of broad width evidence, no assertion removed. New registered test reproduces old failure; 8 orientation/order/junction arrangements, 10 rejection controls, archived flat-source through seam and previous pavement witness PASS locally, 19 earlier isolated modules and scoped strict TypeScript PASS. Full native emitted rays, workspace CI and deployment require rerun. Same version not yet released; no main promotion.
- Integrate all 24 audited repair paths from the Continuation 17 cumulative package against exact parent 6927c66cfa08b4d7f8304b967e54c3d93c8b0b2a. Preserve measured and grade-protected dimensions; reconcile narrow/broad reciprocal stations, straight opposing-carriageway widths, subdivided building clearance and finite divider-side/group ownership. Preserve source coordinates and explicit sidewalks; no permanent geography edits.
- Local package verification: 57/57 checksums, 19/19 isolated regression modules, scoped strict TypeScript with explicit dependency fixtures, 24-path patch parity. Canonical source-boundary synthetic overlap 15.120000 to 0.000000 m2; four archived pair overlap reductions to zero retained, residual Central American Boulevard source-boundary merge 112.865052 m2 remains open. Full workspace validation, production build, native mesh/collision, performance and owner visual acceptance pending. No complete requirement accepted (0/125; 8 partial). Engineering preview only; no main promotion.

## [0.1.118-alpha] — Owner-authorized corridor continuation 01–06 engineering test candidate
- Deployment recovery (same unreleased v0.1.118-alpha): Cloudflare build acda2e0c-4beb-4580-bd6c-68459fc8ca09 at 5d9875527c8ec601d74f950c96a068f3bff90ce3 passed TypeScript, unit/world checks and 131/132 geometry suites. hotel-crossings crashed in the shared emitter's eager ground eligibility evaluation on a protected landing lacking ground-only arrays. Gate that evaluation on non-landing plus supplied ground index, preserving all ordinary-ground and structure protections. Existing hotel fixture now supplies a fail-fast index to assert it is not consulted; all original assertions retained. Five exact conditional-expression controls PASS in isolated JavaScript evaluation; full hotel suite, CI, deployment and owner acceptance pending. No version increment or main promotion.
- Apply the six recoverable cumulative repair overlays to exact parent c0346a04195bf24fec7464da1b1666c1bce06f66. Independent ground sidewalk clearance; local compatible carriageway claims; local divider grade welds; elevation-aware perimeter cancellation and resident curb ownership; locally welded turf-inset ownership; short connecting divider intervals with matching finite obstacle subtraction. Six new regression modules are imported by existing registered suites; all original acceptance gates retained. Isolated repair evidence is not full integration evidence. Continuation 06 historical failure and corrected pass rerun locally before transfer. No geographical exceptions, coordinate relocation, permanent world data changes or production promotion.
- The separate full uncommitted global road-dimension/building-fit checkpoint and latest video could not be accessed as raw bytes; those changes and the reported 61 unresolved native support witnesses are NOT included or claimed repaired by this commit. Prior Cloudflare success applies only to parent v0.1.117-alpha (132/132). New candidate strict typecheck, full native geometry, build, preview and owner acceptance remain pending at authoring. See artifacts/consolidated-repair-working.md for exact scope. Resume uncommitted continuation after this checkpoint.

## [0.1.117-alpha] — Consolidated native-world reconstruction candidate
- Engineering-preview correction: first locked build passed TypeScript, unit/world validation and 128/131 geometry suites, but rejected the hotel shell in three suites. Bounded longest-edge terrain subdivision replaces the per-edge cap; the inferred unbuilt hotel hall can retain a checked dry entrance and bounded ceiling adjustment without moving the exterior envelope or mapped entrances. Actual archived terrain regression: 2,148 samples, zero wet, 0.768 m floor adjustment, 2.65 m headroom. Full integration/deployment verification pending.
- Owner-authorized engineering checkpoint of continuations 1–17: native civil, architecture and hydrology acquisition/extraction, finite physical construction, mapped crossings and entrances, archive-ground corrections, measured evidence reconciliation, sidewalk polygon and divider ownership. Latest optimization bounds divider reservations by shared candidate envelopes (26043 → 239 in archived native test; identical complete divider plan and owned numeric mesh/support). See knowledge `artifacts/consolidated-repair-working.md` and cumulative validation record. Forty-four executable suites passed; 87 remain dependency-blocked. Existing 104 world artifacts retained. Source and runtime changes are included; native-catalogue-dependent construction is not yet shipped in regenerated game packs. Version consistency checked locally; full build, remote transfer, deployed SHA and owner acceptance remain outstanding. No production promotion.

## Unreleased — engineering-only route failure evidence
- Record the actual last resolved horizontal collider in developer diagnostics for route failure checkpoints; historical evidence, not nearest-building identity. No collision behavior or version change.
- Unexpected physical-route timeouts now checkpoint live diagnostics, last telemetry and screenshot without weakening traversal assertions; expected closed-door negative control remains unchanged. Synthetic positive/negative regression added. No gameplay release version change.

## [0.1.116-alpha] — Later recording: dry-bank extent, finite perimeter ownership and competing ocean surface
- Owner recording 2026-12-01 14:05:27, v0.1.115 HUD, 138.2s; 46 frames visually sampled every 3s, silent audio. BelCan/Freetown/Princess Margaret/Coney approaches show fragmented islands; University Heights/Marbee Cone junctions have missing surfaces and interior sidewalks; northern dry-ground corridor visibly improved but southern Philip Goldson Highway and Estella Metzgen/Aloe Vera/Rosalind Bradley canal banks remain flooded. Extend provisional dry-ground evidence envelope south/west (17.50635–17.50855, -88.20655–-88.2038), preserve mapped hydrology, add archived route probes. Remove global quantized line-key perimeter cancellation, use indexed finite overlaps and consistent numerical broad-phase tolerance; add 0.02 micrometre bin-boundary and genuine 1cm opening controls. Use local terrain's actual visible-canal raster to reject competing horizon ocean waves inside emitted canals. These changes target demonstrated mechanisms, not proof of all recorded median/road gaps, rail continuity, surveyed land/water bounds or browser shader correctness. No source archive mutation or weakened gates. Exact candidate Cloudflare validation and visual acceptance pending.

## [0.1.115-alpha] — Remove unbounded divider contact witnesses
- Release identity repair (same gameplay version): exact Cloudflare build d47616a6-3b67-4011-acda-12a55a6f526f for 51be66927e98063ad03e9625712a3cb495705cf5 completed 104/104 geometry suites, including five archived dry-ground witnesses and finite canal bank clearance. Final release gate rejected stale src/releaseVersion.ts (0.1.112-alpha vs package 0.1.115-alpha). Synchronize compiled HUD version and move the existing strict identity check to the start of npm run validate, retaining final release gate. No geometry changes, no weakened checks, no production promotion. New exact SHA build and owner visual acceptance remain unverified.
- v0.1.114 early Cloudflare geometry failure road-geometry-ownership, w_25981989, despite finite height projection; actual failure remains unclosed. Remove expanded infinite half-plane contact membership from dividerFaceContact and dividerGradeWeld; acute tips can falsely extend a tiny normal tolerance into millimetre-scale longitudinal witnesses. Use finite centroid fan or finite edge distance, validate intersection witnesses on both faces. Add acute-tip disjoint and true shared-edge controls; retain all prior assertions. v0.1.113 Cloudflare 92/104 geometry: both new recorded-dry-ground (5 archived DEM witnesses and mapped creek) and finite-channel-ownership passed. Full build and visual acceptance not verified.

## [0.1.114-alpha] — Repair finite divider numerical contact evaluation
- Exact v0.1.112 Cloudflare 45635b2e-62ca-4e76-8afb-c7c77b5c5514 failed 90/102; repeated dividerGradeWeld.ts faceHeightAt outside finite face w_25977593 from actual residual turf contact. Replace dimensionless barycentric boundary tolerance with exact triangle membership and finite edge projection within existing 1 micrometre weld tolerance. Add thin-face metric contact and genuine exterior negative regression; all original assertions retained. Numerical diagnosis is a candidate, not proof of all 12 failures resolved. v0.1.113 canal/terrain candidate build 02fc3448-fc42-4a93-a12e-bc50b24ce86d running when inspected. New exact candidate tests not run at authoring; no visual or production acceptance.

## [0.1.113-alpha] — Recorded dry-ground evidence and finite canal bank ownership
- Owner recording 2026-12-01 12:58:44, v0.1.111 HUD; 1,807 decoded frames, 31 visually sampled. 04–12s Princess Margaret 17.5055–17.5056/-88.1962 missing both bank guards and wall protrusions; 14–60s false water near Helen Ledlon, University Heights, Sundial and Coney Drive. Bounded owner-confirmed dry-ground correction before mapped hydrology (0.4m existing urban dry threshold, envelope estimated from HUD, not surveyed). Removed common transverse bank-clearance union, extra centerline interval widening and midpoint crossing inference from production topology, replaced with independent bank intervals and finite centerline crossing. Removed longitudinal concrete overlaps and duplicated submerged upper wall volume. Archived DEM route and synthetic finite bank geometry tests added. Actual road-bank clearance at the recorded canal station and full dry-land extent not yet verified; no source data mutations, no full-codebase audit or visual acceptance. Candidate tests NOT RUN at authoring.

## [0.1.112-alpha] — Physical reservation ownership and continuous divider grade interfaces
- Owner rejected exact v0.1.111 recordings 124321 and 124503 (5,780 frames decoded, 97 sampled frames visually reviewed; not full individual visual inspection). Saint Thomas Street w_375964431/w_375969220 tertiary roads excluded by major-only divider gate. Removed class restriction, whole approach zone rejection, legacy centerline pairing loop in roundabout sidewalk restoration, and artificial transverse reserve in divider clipping. Canonical finite source side claims are combined per side; corroborated narrow paired ownership suppresses synthetic inner sidewalk even where malformed pavement consumes the physical gap. Unnamed admitted circular cores now own their emitted pavement. Core exclusions clipped to local compatible grade. Shared physical divider contact grades now welded with actual finite T-junction subdivision and common heights, preserving unrelated separate grades; turf inherits concrete height field and full component perimeter. New real Saint Thomas four-station positive median/negative sidewalk and synthetic tertiary, related grade, core and unnamed ring regressions. No archive changes, no geographic relocation, no survey or owner acceptance. Dedicated unjointed median finish, full shared curvilinear corridor alignment, complete source inventory and semantic audit, cross-chunk, terrain/building/bridge/drainage and browser closure remain unverified/incomplete. Candidate validation not yet run at authoring.

## [0.1.111-alpha] — Replace group-wide edge omission and per-way width evidence discontinuity
- Owner rejects repeated partial repairs and directs global audit/removal. Exact v0.1.110 564b95bf19ea801c564b5df77ea92dbda94fcf37 Cloudflare 17c75824-001a-474b-9138-59ae16c7c1a5 succeeded 102/102, unique preview 4a45fa41, no owner acceptance. Production v0.1.111 removes facingRoadEdges group-wide projection/filter loop: physical finite boundary chords indexed before projection, each unordered spatial pair considered once; stable preferred chart for aligned legs, pair-local tangent chart for turning legs, reviewed flared ring constraint preserved. Cell connectivity now uses true world coordinates and cell-local grade rather than mixing incompatible station frames. Added independent horizontal/perpendicular mesh/support positive and exterior/road negative controls. Removed per-ID minimum corroborated length; directly evidenced narrow same-width way fragments aggregate support only at unique exact compatible source endpoints, no uncorroborated propagation or forks. Explicit narrow one-way/one-lane width evidence bypasses generic class minima; explicit surveyed widths and multiple lanes retain precedence. Upstream pairedSinglePassage semantics consumed by paint across median gaps; removed nine-road ID-only opposing paint exception, replaced with global narrow unclassified source uncertainty rule. Added split-source actual pavement/support/paint and short isolated control. No geographic archive changes, no assertion removed. Local git clone blocked by DNS. Repository tree enumeration complete (635 entries, 266 src blobs at baseline), detailed source audit scoped to corridor and related consumers; full semantic codebase audit NOT COMPLETE. New candidate NOT RUN at authoring; no claim of global curved joint closure, cross-chunk reconstruction, surveyed widths, all other infrastructure fixes or visual acceptance. Full generated inventory outstanding. No production promotion.

## [0.1.110-alpha] — Global paired-carriageway width evidence and canonical road interfaces
- Owner directed GLOBAL corridor-first repair, not road-ID workarounds. Exact v0.1.109 Cloudflare e7b90d58-834a-47f2-8fbb-bb1b125fe7f2 FAIL 101/102 at divider-area-reconstruction internal ownership wall; fixture used a real 4m-to-1.2m-to-4m width transition and incorrectly forbade its exterior transverse shoulders. Corrected oracle distinguishes interior central neck from genuine shoulders; requires external shoulder walls, preserves prior turf/support and other negative controls. Actual production replacement: pairedCarriagewayDimensions.ts detects corroborated narrow legacy single-passage widths from substantial finite parallel opposing same-identity source overlap before topology, no location IDs. Retains existing 3–4.5m legacy estimate only with this provisional context; explicit widths/lanes, local observed overlays and other road classes retain precedence. Opposite direction, noncoincidence, explicit two-way, grade-separated bridge and roundabout controls. This removes the 4m-to-7.4m expansion for eligible paired secondary ways; not surveyed dimensions. roadBoundaryPlan.ts centralizes ordinary pavement cross-sections and finite quads for renderer, median facing edges and road obstacle footprints; removes duplicated calculations. Added actual road mesh/support/median/paint fixture and archive witnesses w_979913182/w_30753322. No source geography mutation. Candidate validation NOT RUN at authoring. Full curvilinear shared alignment, width transitions, cross-chunk assembly, other civil defects and browser acceptance remain open; no completion claim. Existing global directive remains. No production promotion.

## [0.1.109-alpha] — Full local divider ownership and finite ground pavement exclusion
- Owner re-rejected 16 screenshots (06:08:53–06:16:29 Belize, design reference 08:33:04), predating exact v0.1.107 preview deployment 09:54; no exact screenshot SHA visible. v0.1.108 137884cb833bf30e96022ac5a4feec6e6bb8278f direct Cloudflare 6af48923-44e5-455d-9852-59e15838b6a9 success, not owner accepted. Removed pre-union individual owner candidate filter from live divider builder; full local area and material plan now constructed before emitting only owned faces and actual exterior walls. Added split ownership turf, wall and support controls. Shared finite corrected concave ground polygons with ordinary road residual triangles, paint draping, divider road footprints and residual junction pads; no source width/location change. Existing verified North Front landing no longer receives redundant 12cm pavement overhang; all shared road-edge consumers use same landing rule. No old assertions weakened. Conservative ground occupancy, not surveyed wall/bridge or global cross-chunk union. Candidate NOT RUN at authoring; browser/complete gameplay acceptance, other bridge overlaps, junction wedges, full interiors, terrain and global ownership remain unresolved. No archive mutation or production promotion.

## [0.1.108-alpha] — Reuse resident topology and repair physical divider exclusions
- Validation-fixture correction: exact v0.1.108 first candidate 51e934250b54cbb6998ba2340d92dc3a24ee58bd Cloudflare build 755bbe63-e6f8-4203-8100-544906c454c3 explicitly cancelled before completion; original synthetic concave building area was 5.7m² below unchanged construction gate of 6m². Expanded only its east edge to make area 8.6m²; all expected probe coordinates and assertions remain unchanged. No production changes in corrective commit; v0.1.108 version retained, validation pending.
- Owner rejected deployed v0.1.107 despite Cloudflare 5a775854-0390-44d9-a857-ca76717c8fff success, 102/102 geometry, preview 5c244a6c, exact release manifest SHA a1cf73202d364beb3e5824bafd7a06a698b34f42471ac67dc1dba0c5c39b4137. Removed unconditional re-resolution of all active corridors on neighborhood change: residentCorridorCache.ts reuses immutable source and exact elevation traces, evicts only derived snapshots, source replacement/elevation changes invalidate. No claim of measured frame time or elimination of synchronous initial builds. Fixed visible support probe missing turf. Divider physical exclusions now match actual uncovered drain state and subtract finite corrected source building footprints, not bounding boxes. Preserved existing assertions; added independent negative/positive mesh and support controls and topology invalidation/reuse tests. Building exclusions conservative, not surveyed, current test status NOT RUN. No world asset mutation or production promotion. All other owner-rejected geometry, terrain, bridge, building interiors and runtime acceptance remain unverified.

## [0.1.107-alpha] — Replace divider connectivity and preserve true through-sidewalk continuity
- Exact v0.1.106 Cloudflare dda73835-0668-44ce-9190-3546d29197c9 stopped FAIL 100/102. paired-carriageway-paint line 36 interval mismatch; divider-road-edge-reconstruction missing full widening mesh x24,z1.190459340771462; neither Freetown witness reached. Removed endpoint-only divider connectivity algorithm; now actual finite trapezoid overlap/edge contact with local grade, indexed bounded queries and seeded components. This addresses the discontinuity in eligibility introduced by overlapping road terminals; exact failing fixture retained. Pair paint/sidewalk intervals intersect both unextended source station ranges; .995 whole-side shortcut removed. Also fix actual through-road sidewalk topology: crossing cuts recognize verified throughSection pair, and renderer retains a physically uncut opposite sidewalk at exact shared cross-way endpoint, with real third branch and reverse-orientation tests. No existing assertions removed or weakened, no source geography mutation, no production promotion. Candidate NOT RUN at authoring; independent browser, building, drainage, terrain and complete visual acceptance unresolved; full generated map outstanding.

## [0.1.106-alpha] — Match physical divider termini to actual pavement and audit through-road coverage
- Exact v0.1.105 Cloudflare 9d9a1abe-2a0c-467b-95fc-351dd83e7538 FAIL 101/102. Retained prior ray passed; second failed at x39.324367974799515 z8.994720780534998. Exact logged shared miter and WGS84 archive endpoint place this point approximately 0.24m within adjoining through carriageway, not a confirmed missing divider. Require actual emitted road mesh and support at exact witness before accepting negative median ray; retain original legal positive witnesses and add complete carriageway gap sampling. Separate production discrepancy: dividerRoadEdges used unextended source chord while road mesh/footprints used 12cm endpoint overhang. Share one signed endpoint helper across all three; preserve original source station ownership fractions. Add positive and negative terminal mesh/support probes. No archive changes, no fallback, no reduced eligible minimum, no browser acceptance. Candidate NOT RUN at authoring; full inventory outstanding.

## [0.1.105-alpha] — Share through-road pavement edges at genuine side-road junctions
- Exact v0.1.104 build c850a0c6-cb94-4252-bdd0-ae498eba681d failed 101/102: independent Freetown gap witness (38.62349323867177,8.110141446817963) missing mesh. 112 eligible witnesses, 39 distinct stations; no coverage assertion weakened.
- Archived Freetown Street w_25976981 and Freetown Road w_25976988 share endpoint 17.504187,-88.196024 with unpaved service road w_924538579. Old normalizer required exactly two vehicle incidents for a shared miter; through-edge discontinuity at a genuine three-way junction is an input geometry defect. Approximate archived chord analysis indicates the failed witness lies within the resulting station gap; exact repaired mesh coverage still requires Cloudflare.
- Separate owner-specific throughSection with unique existing identity/grade/direction/finite-leg gates, preserve junction count/third branch and crossing decisions. Road builder, footprint extraction and divider edge extraction share the same miter and owner-specific endpoint extension policy. No median renderer fallback or geographic data changes.
- Preserve exact failing ray, actual archive three-road topology assertion, both source orientations, ambiguous control. Validation and physical/visual acceptance pending; owner not asked to test.

## [0.1.104-alpha] — Eliminate per-cell landscape finishing in the replacement engine
- Exact v0.1.103 Cloudflare build 1dd197cd-34ab-431e-9b3f-e240d599da33 failed 101/102 geometry suites: actual Freetown alias was admitted, but archived test did not exercise six legal gap probes. Last deployed revision remains v0.1.100.
- Remove production medianTurfSpan calls: classify surviving connected concrete areas once, using positive-length grade-compatible contacts and at least 0.693m² of wide-area evidence. Preserve landscaped narrow necks after perimeter inset; separate narrow concrete and tiny slivers remain concrete. No claim of surveyed material or arbitrary gap closure.
- Add independent narrow-neck mesh/support probes and separate concrete controls. Retain original archive stations and densify actual road-triangle overlap; exact physical polygon exclusion and distinct-station minimum. Log eligible and excluded probes before assertions. No removed coverage assertions. Cloudflare and visual evidence pending; owner not asked to test.

## [0.1.103-alpha] — Correct replacement validation failures
- v0.1.102 exact Cloudflare build 766a4e46-7b9c-48a7-a6fa-bd12d22348c7 FAIL: 91/102 geometry suites passed; ten suites reported invalid finite spatial bounds and the real Freetown alias coverage gate failed.
- Reject empty/zero-area residual subjects before indexing; preserve short material spans through actual area and perimeter inset. Add empty, collinear, nonfinite and short-threshold regressions.
- Retain exact archived opposing Belcan approach pairs with measured-ring bounds and opposite station directions; ordinary inference gates unchanged. Real-location assertion remains intact; candidate validation pending.

## [0.1.102-alpha] — Remove production legacy median inference and reconstruct from facing pavement edges
- Owner rejected v0.1.101 explanation and repeated visual fragmentation, refused further owner smoke until actual proof. Exact v0.1.101 Cloudflare build f3d58f70-03d0-4c25-ad58-7e4ec1ec290e FAILED; civil-corridor-integration compared new area vertices against old capped emitter byte-for-byte. Log tail truncated; no complete suite outcome claimed. Last successful deployed baseline c3ef0885 v0.1.100.
- Delete src/planet/chunkMedianGeometry.ts and remove resolveDualCarriagewayMedians implementation and cap/cut calls from production topology; preserve original historical assertions under tests/legacy. No runtime legacy inference or emitter fallback.
- Reconstruct actual facing mitered pavement edges in one shared identity-group station frame, retain connected narrow-anchored broad cells and finite verified roundabout terminal wedges, subtract actual road/core/water/measured polygons; compare grades at actual convex contact, not AABB corners. Preserve exact guarded Freetown Street/Road alias and shared endpoint miter. No Earth scaling, guessed bridging, or surveyed width claim.
- Runtime sidewalk and paint ownership, corner clearance and residency signatures use new cells. New road-edge regression derives expected cross sections independently from emitted road-top triangles, checks mesh/support and archived Belcan/Freetown gap stations, plus negative controls. Update obsolete yellow material-only comparison to exact current production geometry; preserve location and physical checks, bound failure output by SHA-256.
- New v0.1.102 candidate not validated or visually accepted at commit preparation; unresolved arbitrary turning routes, cross-chunk geometry, source gaps, runtime stall and other historical civil issues remain. Full generated inventory outstanding.

## [0.1.101-alpha] — Replace per-strip median finishing with polygon-area construction
- Owner recording 2026-12-01 (216.5s) displays v0.1.99 in HUD, showing repeated splits and browser stall; owner separately reported additional splits after v0.1.100. Exact prior Cloudflare build 9eae5199-3969-434e-8ef2-015575f5f569 success.
- Production road builder no longer imports or calls the legacy rounded strip emitter. Use uncapped finite dry/measured-filtered source envelopes; subtract grade-compatible road/core footprints; union overlapping convex faces and cancel internal edges; derive turf inset from the landscaped union perimeter.
- Existing source coordinates and genuine vehicle openings retained. Finite budgets; no fallback to separate capped pieces. Legacy diagnostic topology and independent regression fixtures remain. No surveyed coverage, cross-chunk union, runtime or visual acceptance claim.
- New independent mesh/support, area, internal edge, true-opening, separate-grade and actual archived route diagnostics. Cloudflare pending.

## [0.1.100-alpha] — Finite divider partitions and civil source clearance
- Partition overlapping adjacent opposing chord intervals at an exact common owner station; retain a valid taper when one terminal width closes. Preserve true crossings and original source positions.
- Reconcile unmeasured eligible straight local road widths with unchanged building rings; record incompatible minimum clearance rather than moving buildings or scaling Earth. Exclude inferred pedestrian spans that enter building footprints, with the same break arrays for mesh, support and drain-cover consumers.
- Preserve the exact archived 4m transverse boulevard connector estimate; suppress invented divided-lane paint on narrow carriageways; select uniquely supported through-road junction finish and subtract emitted median tops from residual junction pavement.
- Share bounded spatial indexing across median footprints, sidewalk crossings, path obstacles and residual junctions; extract sidewalk crossing topology. Browser-stall closure not verified.
- Register four geometry suites; owner recording still requires complete civil reconstruction, bridge/drainage and runtime acceptance. Cloudflare validation pending.

## [0.1.99-alpha] — Reciprocal landscape seams and bounded obstacle queries
- Exact v0.1.98 validation repair f1fceced deployed via direct GitHub Cloudflare e5316c34-dbda-43f5-b54f-7ce4c95b331f; preview https://4ff78c4b-10-99.10-99.workers.dev.
- Fix false turf caps when two independently wide divider profiles share a narrowed concrete section. Both actual endpoint profiles and positive inset width authorize reciprocal turf seams; genuine bare endpoints still terminate turf. No exterior expansion.
- Replace unbounded road-footprint grid insertion/query with capped exact spatial index and oversized finite scan; preserve inclusive AABB candidates and deterministic source order. No browser-stall closure claim.
- Register independent mesh/support and indexed-versus-brute-force tests. Cloudflare/owner validation pending. Full divider ownership and remaining video defects not closed.

## [0.1.98-alpha] — Finite divider continuity and bounded pairing search
- Validation repair (same gameplay version): first direct GitHub Cloudflare build 2ca2daa7-1237-4b1a-b8ed-20ca572e998a failed 93/94 geometry suites because compact-roundabout-ownership.ts redeclared `ordinary`. Rename road-strip binding, preserve every assertion. No gameplay source changes in this repair. Exact replacement SHA validation pending.
- Owner video audit of 20:13:45 and 20:20:18 recordings (38.4333s and 203.8666s); v0.1.97 still has fragmented medians, sidewalk/drainage gaps, junction/marking and material issues; Chrome Page Unresponsive observed on boulevard near 17.5000,-88.1989.
- Retain 5–25cm finite source subdivisions only with both final shared seams; remove dangling joins via queue. Ordinary source-provenanced median beside owned roundabout may subtract actual core instead of whole cross-section; retain real opening/grade exclusions.
- Per-way finite AABB segment index avoids unnecessary distant pair scans; exact order/predicate preserved, oversized bounds fallback. No browser-stall root-cause or performance acceptance claim.
- New median-continuity-bounds suite and expanded compact-roundabout tests; exact recorded archive diagnostic. Cloudflare/owner validation pending; full polygon ownership, sidewalk/drain/material and performance acceptance remain open.

## [0.1.97-alpha] — Assemble closed source roundabouts before physical reconstruction
- Owner recording 194545 shows artificial multiple islands at Therese Felix Roundabout. Actual archive pack_r8_c5 / bz_r89_c57 contains three exact directed connected ways w_25982009, w_979913183, w_1219109668 (8/13/6 vertices), not three circles.
- New roundaboutSourceAssembly.ts assembles complete unambiguous same-name/width/finish source cycles, fits the full ring rather than biased arc centroids, retains source IDs and shares one mesh/support/landscape owner. Named open arcs cannot independently create islands or opposing yellow centerlines. No surveyed dimensions or cross-chunk assembly claim.
- New actual-archive split-roundabout-ownership.ts tests one core, one island, 72 mesh/support probes and incomplete/ambiguous/order controls. Prior v0.1.96 exact build 92/92 PASS; new validation pending. Median terminal fragmentation, sidewalk/drain gaps and paint accuracy remain outstanding.

## [0.1.96-alpha] — Shared finite roundabout and splitter approach ownership
- Owner recording 2026-11-30 18:52, v0.1.95: repeated median fragments, Queen Street pavement wedges and circular paint, sidewalk gaps, mixed material joins. Previous 90/90 geometry PASS did not prove visual repair; archived owner seam count was zero.
- Actual Queen Street w_1428879341 archived 22-point compact loop (approx. 3.1m centreline radius) fell below generic half-width plus 3m detection gate. Admit explicitly identified near-circular closed compact loops as provisional paved cores with one nondegenerate top triangle per sector, no invented raised island, monument or landscaping. Retain current inferred width, not a survey.
- Use one finite circular-core ownership predicate for measured and explicitly mapped closed circular cores across approach road mesh, exact obstacle footprints, sidewalk recovery and median candidate/clipping. Preserve unknown/open legacy guards, physical openings, grade separation and existing polygon budgets.
- Clip approach overlap by actual affine grade band instead of rejecting a sloping segment solely on distant endpoint grade; suppress generic paint on removed road surfaces. No compact endpoint relocation.
- Record finite grade-compatible opposing carriageway intervals independently of median/sidewalk ownership. Clip provisional opposing yellow centerline to their complement, preserving dash phase and ordinary unpaired roads. New paired-carriageway-paint.ts positive/negative mesh controls.
- New actual archive compact-roundabout-ownership.ts regression, independent mesh/physical support and approach, grade, median and identity negative controls. Cloudflare and owner visual validation pending.

## [0.1.95-alpha] — Join median sections across verified owning-road splits
- v0.1.94 Cloudflare 89/89 PASS and 96 ordinary-divider probes PASS; owner video still shows fragmentation, incomplete boundaries and other visual defects.
- Permit directed owner-ID changes only at an exact existing mapped vehicle continuation, with reciprocal unique source station, compatible physical side, grade and intersecting finite cross-section. Simultaneous opposing-ID change requires its own verified seam. No name-only joins, reversed endpoints, or bridging real openings.
- Shared join prevents independent caps and internal walls at qualifying seams for concrete and grass. Add median-owner-continuation.ts before/after mesh/support and negative controls plus archive diagnostics. Cloudflare and visual acceptance pending; general polygon union remains open.

## [0.1.94-alpha] — Preserve ordinary divider area beside deep paired-road overlaps
- Reconciled baseline 4dcdca59 passed Cloudflare 88/88; source parity verified.
- Ordinary source-provenanced concrete and grass dividers with unresolved defining-road side-only overlap use finite polygon subtraction, retaining safe center/shoulder and full-width tails. Existing bounded fit first; unrelated/center/transverse cuts, widening path, memory budgets and collision parity retained.
- Broaden obstacle query to cover both chart margins. New both-side mesh/support regression and negative controls. No complete footprint union or survey claim. Cloudflare and owner pending. Update active repository governance to GitHub primary, GitLab mirror, Cloudflare-only execution.

## [0.1.93-alpha] — Repair small polygon triangle physical support
- Cloudflare v0.1.91 and v0.1.92 both finished 87/88; heap failures absent in v0.1.92; complex divider residual suite PASS (34/34 nonempty archive candidates). Remaining blocker: civil-corridor-integration.ts:64 rejects an emitted triangle at its own centroid.
- Replace fixed degree-squared determinant cutoff in deckTriangleElevation with scale-relative singularity detection. Project actual Float32 polygon top vertices; skip triangles collapsed by GPU quantization. Add independent small triangle and collapsed triangle controls, preserve existing archive assertions.
- Cloudflare validation pending; deployed preview remains v0.1.89 until a successful build. No complete visual acceptance claim.

## [0.1.92-alpha] — Bound complex divider construction and repair obstacle search
- Cloudflare v0.1.90 observed heap exhaustion in civil-corridor-integration and inferred-sidewalk-fragments; v0.1.91 unverified at audit. No heap increase.
- Bound stored clip count/vertices, reject disjoint AABBs before convex difference, budget actual intermediate work and retained vertices, and replace quadratic perimeter rescans with event sweep.
- Include neighboring road footprints within the polygon query margin; on budget exhaustion roll back both mesh layers and physical support, log explicit diagnostic, conservatively retain safe longitudinal tails only. No unchecked fallback pavement, but may leave missing median area.
- New repeated/disjoint clip stress and fallback controls; existing real archive and geometry tests retained. Cloudflare and owner validation pending.

## [0.1.91-alpha] — Harden complex divider polygon triangulation
- Remove duplicate polygon vertices, reject nonfinite geometry, and preserve unsplit faces for boundary-only/disjoint clips. Triangulate the actual simple outline using existing Three.js ShapeUtils rather than assuming a center fan. Exact visible top/support parity remains.
- Add independent L-outline area and hole mesh/support tests and duplicate clip control. No new dependencies. Cloudflare and owner validation pending.

## [0.1.90-alpha] — Constructive complex divider polygon residuals
- Corroborated widening median profiles now retain finite grade-compatible road and measured roundabout exclusion polygons, rather than projecting every overlap to a full-width longitudinal cut. Apply difference to final grade-following concrete and turf tops; retain actual residual areas and holes, emit exact support and exposed boundary walls only. Turf inset around new boundaries is conservative.
- Existing candidate admission, water/bridge policy, source station joins and non-widening legacy path preserved. No full arbitrary polygon union, surveyed divider boundaries, or dirt/shrub acquisition. Conservative envelope metadata remains for sidewalk clearance.
- New complex-divider-polygons.ts tests nonconvex side notches, true crossing, actual mesh/support, inset and internal T-junction cancellation, with nonempty actual archive emission gate. Cloudflare and visual acceptance pending.

## [0.1.89-alpha] — Audit median continuity across verified opposing source-way splits
- Shared production median pipeline already applies v0.1.88 to all eligible inferred paired major roads independent of coordinates or finish. Audit found source ID changes prevent otherwise valid station joins.
- Permit exact same-owner stations to join across verified opposing vehicle continuation nodes; no cut endpoint recovery, unrelated road joins, owner-ID changes or extrapolation. Correct road footprint broad-phase candidate set.
- Added before/after actual mesh/support fixtures for concrete and grass and archive diagnostics. No full polygon union or universal coverage claim. Cloudflare/owner pending.

## [0.1.88-alpha] — Preserve median continuity at small paired-road edge overlaps
- Owner v0.1.87 visual acceptance FAIL: both grass and concrete dividers remain fragmented. Previous width expansion is not a full polygon repair.
- Expose actual finite road/median overlap polygon and road identity. For a provenanced pair only, fit bounded lateral encroachment rather than cut all median width. Preserve actual source stations and exact mesh/support; recheck remaining vehicle conflicts and original measured ring exclusion. No new footprint beyond original candidate.
- Add independent narrow concrete and landscaped mesh/support coverage, unrelated-road and transverse crossing controls and archive diagnostics. Cloudflare and owner acceptance pending. No full polygon union, complete divider closure or surveyed dimensions.

## [0.1.87-alpha] — Corroborated widening divider profiles
- Owner clarification: preserve grass/dirt/shrub landscaping but fill the entire divider shape, not disconnected capsules. Extend legacy finite opposing-way inference into bounded widening sections with connected narrow evidence. Keep actual projected endpoint width, suppress qualifying inner sidewalk intervals and shorten broad terminal rounding.
- Existing vehicle, channel, measured roundabout and grade exclusion retained. No global polygon union, surveyed end boundaries or universal terrain infill claim. 18m width and 0.75 alignment are provisional; explicit sidewalk tags retain legacy policy.
- New widening-dividers.ts regression exercises actual emitted wedge and support, connected stations and real crossing openings; actual archive diagnostics. Cloudflare and owner acceptance pending.

## [0.1.86-alpha] — Global evidence-based curb finish selection
- Optional whole-way L2 curb finish evidence per left/right/median/roundabout island role, with source reference. Explicit concrete overrides historical paint; unknown uses neutral rendering, not an observed finish. No generic red roundabout curbs.
- Retain provisional Albert red and Belcan yellow; add guarded right-side red western Belcan approach from owner reference, approximate geographic extent. Road-side paint remains a narrow lip/riser; roundabout lip and median material routing preserve geometry/support.
- Global red/yellow/concrete palette only. No comprehensive evidence acquisition, partial-way source schema, other colors, alternating patterns, corner/bridge paint or surveyed median face coating. New regression uses independent roundabout mesh/support and archived outer paint emission. Cloudflare/owner pending.

## [0.1.85-alpha] — Global inferred sidewalk fragment connectivity candidate
- Resolve short internally disconnected inferred sidewalk components across consecutive road subdivisions after final vehicle, median, measured pavement and mapped path cuts; before drain cover inference. Suppress identical intervals in mesh and support. No global deletion of mapped paths, explicit sidewalks, possible junction connections, protected bridge/culvert/landing or source-end/closed routes.
- Provisional 8m upper review bound; no claim of globally complete pedestrian network or survey. Add independent before/after mesh and support fixtures and archive diagnostic coordinates. Remaining isolated slabs require visual and physical acceptance; no arbitrary gap filling. Cloudflare pending.

## [0.1.84-alpha] — One visible curb finish candidate
- Owner requested exactly one inspectable correction following v0.1.83 visual FAIL. Route existing landscaped median concrete on the guarded Philip Goldson Highway western approach to a dedicated matte yellow painted concrete material, based on supplied May 2024 reference. Provisional paint extent/color, no claim of surveyed limits.
- Same original solid geometry, turf, support and source coordinates. Other infrastructure defects remain open. Actual archived builder batch/neutral geometry equality assertion added to civil-corridor-integration.ts. Cloudflare and owner visual acceptance pending.

## [0.1.83-alpha] — Grade-aware pedestrian ownership and measured core top clipping
- Owner acceptance remains 0/8. v0.1.82 Cloudflare 81/81, 695 archived median mesh/support probes, preview 5ef7d95c; no owner visual acceptance.
- Remove proximity-only extra sidewalk endpoint breaks; reject vertically disjoint vehicle/path ownership conflicts.
- Clip compatible measured roundabout approach tops against actual circular chord envelope, register identical residual triangles and share footprint logic with median conflict index.
- Retain mixed-width median solids, clip turf to finite wide interval and use local endpoint cap lengths.
- Added synthetic independent mesh/support, grade and mixed-width controls. Cloudflare validation pending. No surveyed curb paint, complete road/path polygon union or runtime acceptance claim. Production unchanged.

## [0.1.82-alpha] — Integrated civil corridor geometry and evidence policy
- Owner rejects fragmented defect acceptance. Retain finite variable-width landscaped medians and grass inset; mixed thresholds remain conservative.
- Allow measured circular approach candidates only with full core clipping, preserving vehicle and channel conflict checks.
- Equal-width compatible paved material transitions use a common seam rather than a false junction pad.
- Positive mapped path overlap required for inferred sidewalk removal; no proximity clearance.
- Exact archived Belcan approaches avoid unsupported opposing, edge and junction paint. Lane counts and curb paint are not surveyed.
- Added archived approach integration, landscaped mesh/support and mixed paved seam regression. Cloudflare/owner pending. No full road/path polygon union, surveyed curb colors, or full closure. Production unchanged.

## [0.1.81-alpha] — Finite inner sidewalk ownership at roundabout boundaries
- Owner 2026-11-30 video and annotated v0.1.63 screenshots: detached interior slabs, median discontinuity, and grass between road and curb remain visually open.
- Resolve grade-compatible finite inner sidewalk exclusions even when either paired segment enters a roundabout zone. Retain existing solid-island exclusion and exterior sidewalk restoration; do not fabricate splitter geometry or change road widths.
- Extend short-median-continuity regression with asymmetric/complete pairing, outer-side and grade-separated controls. Cloudflare and owner acceptance pending. Production unchanged.

## [0.1.80-alpha] — Finite grade-aware median road conflicts
- v0.1.79 exact Cloudflare 79/79 and preview PASS. AUD-04 automated validated.
- AUD-05/09/12: index finite road top triangles using shared miter sections, endpoint extension and circular ring chords; remove blanket owner/parallel exemption. Clip median variable-width envelope against vehicle footprint and compatible local grades; retain zero reserve for near-parallel roads and 0.2m transverse reserve. Maximum width only broad-phase.
- New independent finite taper, parallel/same-owner, grade-separation and actual median mesh/support regression. 80 suites registered pending. Post-join rounded boundaries, full surveyed grades, terrain and actual owner acceptance remain open. Production unchanged.

## [0.1.79-alpha] — Require full finite pavement containment for inferred drain covers
- v0.1.78 exact Cloudflare 79/79 geometry and preview PASS; AUD-01–03 verified automated.
- AUD-04: replace expanded overlap tests with complete slab-width containment (including shared 0.24m bearing on each side) in finite straight pavement ribbons. Unknown covers use final road/path/sidewalk cuts, compatible linear grades and clear stale metadata. Explicit covered fallback and explicit open precedence retained. Conservative rejection of uncertain miter/corner/roundabout/landing/rough road and inferred bend joins.
- Separate pure channel/median filtering from final drainage enclosure planning. Extend existing drain-cover-continuity with containment, finite end, path/sidewalk cut, grade and stale-plan controls; 79 suites pending Cloudflare.
- No surveyed enclosure, full polygon union, actual recorded drain acceptance or production change.

## [0.1.78-alpha] — AUD-03 slope-aware junction pavement
- Clip indexed road/sidewalk triangles to the provisional junction grade slab before finite pavement subtraction; preserve grade-separated portions.
- Extend junction-gap-surfaces regression with independent positive/negative mesh-ray and collision probes. Exact Cloudflare validation pending; no owner acceptance or survey.

## [0.1.77-alpha] — Grade-aware roundabout approach sidewalks
- AUD-02: preserve sidewalks beside grade-incompatible opposing carriageways; retain same-grade median exclusions and existing ring, crossing and obstacle checks.
- Extend grade controls; archived Belize City mesh/ray/support tests retained. Exact Cloudflare validation pending.

## [0.1.76-alpha] — Respect explicit open-drain evidence in median ownership
- v0.1.75 exact Cloudflare build/deploy PASS. Retrospective audit v0.1.61–.75 identified conflicting channel/median ownership and additional repair candidates.
- Explicitly open drains now reject inferred overlapping solid medians using existing finite channel conflict checks and bank reserve. Covered/unknown drain behavior unchanged, pending full enclosure audit.
- Extend existing drain-cover-continuity regression with overlap, bank, disjoint, covered, unknown and canal controls. 79 registered suites; exact validation pending. No new survey, terrain fix, owner acceptance or production change.

## [0.1.75-alpha] — Preserve narrow northern roundabout approach road widths
- v0.1.74 Cloudflare 78/78 PASS and deployed. Scheduled execution confirmed. Owner .69 visual FAIL remains open.
- Four exact archived northern Princess Margaret Drive approach ways carry a 4m legacy estimate. Generic secondary minimum inflated each to 7.4m. Preserve the guarded estimate, not a new survey, to avoid consuming land between the separate ribbons. Explicit or changed evidence retains standard precedence.
- Shared road width affects topology, mitered mesh, collision, sidewalk and median eligibility; no raw pack edits, new splitter claim or measured 4m assertion. Full source old/new actual road mesh/support regression, 79 suites registered pending Cloudflare.
- Continue finite exterior splitter recovery after width and actual route coverage validation; no production changes.

## [0.1.74-alpha] — Reject vertically incompatible inferred medians
- Compare paired road surface elevations at both finite overlap endpoints before constructing a median or suppressing inner sidewalks. Provisional 0.35m limit; preserve compatible and broad median behavior.
- Add grade-separated and diverging-grade negative construction/support fixtures. Cloudflare validation pending; no owner visual acceptance or datum closure.

## [0.1.73-alpha] — Shallow narrow median taper
- G02: retain finite variable-width profiles for narrow carriageway gaps changing by at least 1mm instead of 10cm. Existing broad median, alignment, clearance, opening and support rules unchanged.
- Independent 8cm divergence mesh/ray/support positive and negative fixture added to existing suite. Cloudflare validation pending; actual recorded-route activation and owner acceptance open.

## [0.1.72-alpha] — Indexed roundabout obstacle clearance
- Chunk-local 32m broad phase replaces repeated building/water scans, preserving inclusive overlap and oversized fallback. Linear oracle and existing archived mesh/ray/support regression; Cloudflare pending. No measured FPS or visual acceptance.

## [0.1.71-alpha] — Recover finite measured-roundabout approach sidewalks
- Owner recording MS212549 v0.1.69 visual acceptance FAIL: visible median, sidewalk, roundabout and channel transitions remain. v0.1.70 Cloudflare 77/77 and preview PASS, not owner tested.
- Replace whole-segment suppression for qualifying measured circular approaches with finite per-side miter-aware exclusion intervals. Shared roadMiterSection.ts preserves builder geometry; restored sides reject wet/building bounds and paired inner spans. Existing crossing/path/measured cuts still win; drain/median classification unchanged.
- Actual archived bz_r90_c57 regression requires new visible and physical sidewalk coverage relative to disabled-zone baseline, outside measured circular carriageway. 78 suites registered, validation pending. No survey, full splitter/roundabout sidewalk ring, general junction union, performance or owner acceptance; no production change.

## [0.1.70-alpha] — Coordinated road-facing corner aprons
- v0.1.69 exact Cloudflare 76/76 geometry and preview PASS.
- Admitted tangent sidewalk corners now optionally construct the road wedge between the original sharp intersection of road edges and the exact curved curb. Same emitted triangles supply physical support; existing ordinary surfaces subtract, residual junction index sees new road triangles. Mixed finishes transition locally at the closest arc sample to midpoint, no universal asphalt fallback for the wedge.
- Additional <=1cm edge grade agreement and expanded obstacle envelope. 77 suites registered pending Cloudflare. General junction union, ramps, terrain foundation, survey, prop clearance and indexed corner optimization remain open. No production change.

## [0.1.69-alpha] — Finite tangent sidewalk corner returns
- v0.1.68 exact Cloudflare 75/75 geometry and preview PASS.
- Qualifying locally owned near-right-angle ordinary junctions receive provisional 2m tangent curb arcs connected to existing straight sidewalk sections. Exact mesh/support, preserve vehicle openings and reject incompatible grades, source/ownership ambiguity and conservative nearby obstacle bounds.
- 76 geometry suites registered, validation pending. Full curved junction roadway union, accessibility ramps, procedural prop clearance, surveyed geometry and other outstanding defects remain open.
- Owner combined playtest target v0.1.73, subject to validation; no production change.

## [0.1.68-alpha] — Bounded narrow variable-width median profiles
- v0.1.67 Cloudflare 74/74 geometry and exact preview PASS.
- Near-parallel finite straight paired chords admit narrow concrete tapered profiles (0.45–<1.65m), accounting for projected opposing half-width and 0.06m lateral reserve on both sides. Preserve legacy broad/grass profiles; source road coordinates unchanged.
- Rounded geometry and exact support share owner-frame width interpolation; endpoint joins use actual width and clipping carries interpolated widths with conservative maximum bounds. 75 suites registered pending Cloudflare.
- No full mitered road polygon clearance/union, surveyed curb widths, owner acceptance or production change.

## [0.1.67-alpha] — Preserve connected short median spans
- Prior v0.1.66 Cloudflare 73/73 geometry and preview PASS. Manual/scheduled continuation uses live HEAD.
- Keep finite paired subdivisions >=0.25m through clipping if source-provenanced; only validated source-station joins admit solid sub-metre spans. Isolated short fragments and true openings remain open. Wide median profiles unchanged, consumed short grass inset rejected.
- 74 suites registered, validation pending. Variable width, unpaired gaps and remaining world defects open; no production change.

## [0.1.66-alpha] — Finite residual junction surfaces and through-side sidewalks
- Owner videos 201514 (25.4s) and 201918 (70.43s), v0.1.64: circular pavement patches/paint conflicts, incomplete sidewalk connections, narrow median fragments and exposed channels. Build v0.1.65 succeeded.
- Replace unconditional production junction fan with finite convex difference against actual compatible-grade local road/sidewalk tops; emit/register only residual triangles. Preserve uncut opposite sidewalk on internal gently aligned through-road nodes, without blocking genuine side-street openings.
- 73 geometry suites registered; Cloudflare pending. Full curved corner returns, road-road union, roundabout paint, median underfill, drainage enclosure evidence, general terrain penetration and underground infrastructure remain open. Median geometry unchanged.

## [0.1.65-alpha] — Shared curved road and sidewalk cross-way sections
- Owner MS200716 video (225.17s, 23 samples) and seven screenshots approve the continuous median direction, not entire geometry. Preserve median implementation unchanged.
- Bounded same-street gentle bends across exact mapped way splits use one shared mitered road/sidewalk cross-section; remove duplicate road endpoint extension and false adjacent sidewalk cuts only at that verified seam. Genuine branches, mixed finishes, sharp/short bends and water crossings retain existing handling.
- 72 registered geometry suites; Cloudflare pending. True junction fillets, narrow median underfill, terrain/water seams and mixed material transitions remain open.

## [0.1.64-alpha] — Drainage enclosure, physical slab continuity and recovery
- Preserve explicit source covered/open and tunnel=culvert tags for future extraction; existing archived packs unchanged. Exact mapped Princess Margaret drain enclosure still unknown.
- Require full finite pavement overlap rather than a midpoint hit for inferred covers; explicit open remains open; explicit covered drain may use provisional bank grade.
- Shared mitered cover seams, structural slab faces, exact top/underside support and recovery from beneath non-enterable covers. Real open channels and grade-separated structures retain their existing behavior.
- 71 registered geometry suites, Cloudflare validation pending. No sanitary network, interactive manholes, traversable underground space, complete curved sidewalks/medians or all terrain failures claimed.

## [0.1.63-alpha] — Continuous median source-station seams
- Owner videos 184911 and 185528 reviewed at 5-second intervals: Street View continuous curbs and tapered dividers versus game capsule chains, discontinuous sidewalks, angular approaches, material seams and water gaps. Visual FAIL.
- Match unambiguous finite median spans by the underlying owner/opponent road station and side, not displaced inferred centers. Intersect conservative lateral envelopes to create one shared concrete/turf section. Clipping clears station metadata at new ends; legacy geometry retains original exact endpoint gate.
- 70 geometry suites registered; Cloudflare validation pending. Full variable-width corridor polygons, unpaired gaps, curved cross-way sidewalks, water and architectural fidelity remain open. No production change.

## [0.1.62-alpha] — Preserve sidewalks at non-intersection source nodes
- Owner reports discontinuous sidewalks and fragmented, underfilled curved medians; both recordings unavailable in this session, no frame review claimed.
- Distinguish actual vehicle junctions from pedestrian attachments and exact collinear matching same-street source splits, preventing false asphalt pads and sidewalk trims. Preserve true branches and mapped bridge handling.
- 69 geometry suites registered; Cloudflare validation pending. Curved cross-way joins, continuous median polygons and all recording defects remain open.

## [0.1.61-alpha] — Adaptive physical median caps
- Reusable metric arc tessellation bounds horizontal cap chord deviation to 5mm, replacing fixed 12-piece semicaps for wider medians. Exact emitted triangle support and source dimensions retained.
- Grass insets terminate independently when a connected concrete median becomes too narrow for grass; retain finite rounded end and exposed wall. Adaptive ring indexing preserves internal wall omission only on actual joined edges.
- 68 geometry suites registered; exact Cloudflare validation pending. No survey, global polygon union, preview acceptance or production promotion.

## [0.1.60-alpha] — Shared continuous ribbon cross-sections
- v0.1.59 exact Cloudflare 66/66 geometry and release PASS, preview https://e3de59a3-10-99.10-99.workers.dev.
- Owner direction: retain current Three.js/custom engine and graphics; prioritize natural physical shape, not rendering migration. Add reusable finite ribbon boundary join for compatible coincident same-owner median segments. Curb and grass inset share boundary vertices, no independent rectangular seam, no expanded miter or bridging a clipped gap.
- 67 suites registered, exact validation pending. No global adoption outside median consumer yet; complete road/path polygon union, tangent flares and surveyed boundaries remain open.

## [0.1.59-alpha] — Adaptive junction regression and legacy identity compatibility
- Retain the independent mesh/collider negative test inside the ideal radius but outside the actual fan chord. Compute the probe from the emitted vertex count instead of a stale fixed 16-sided assumption. Assert adaptive resolution.
- Treat absent archival name/ref as empty (never sufficient identity), avoiding a legacy-data exception in median pairing. No geometry policy relaxed.
- 66 suites registered, exact Cloudflare validation pending. v0.1.58 was initializing at preparation.

## [0.1.58-alpha] — Finite median pairing and rounded exposed ends
- v0.1.57 exact Cloudflare 65/65 PASS https://3ba32421-10-99.10-99.workers.dev. Owner 175142 recording visual FAIL, Street View confirms narrow yellow splitter curbs, red roadside curbs and flowing approach geometry.
- Require shared road identity and opposing finite segments before inferring median. Bound width to minimum available gap and clip inner sidewalk only over paired extent. Parallel actual vehicle overlaps now cut inferred/explicit raised sidewalk spans, without cutting mere touching edges. Avoid unrelated-road pairing.
- Rounded exposed median ends, exact mesh-derived support, adaptive junction fan resolution. No surveyed splitter dimensions, yellow/red curb evidence overlay, continuous curved entry flares, full path union or water-hole closure.
- 66 suites registered, exact Cloudflare validation pending.

## [0.1.57-alpha] — Surviving path ownership
- Index only physically surviving mapped path spans after vehicle and measured pavement cuts, rather than allowing invisible clipped paths to suppress sidewalks.
- Keep positive separate path fixture outside vehicle cut; add negative intruding path fixture. No removal of earlier geometric assertions.
- v0.1.56 Cloudflare running at preparation; exact v0.1.57 validation pending. 65 suites registered. Partial-width clipping and actual local bike path verification remain open.

## [0.1.56-alpha] — Shared tangent bends and mapped path precedence
- v0.1.55 exact Cloudflare build 65009a3e-1430-491c-b183-56b5f68a8dca succeeded; owner recording 172542 (208.73s, 42 frames) shows continued visual failure of approach geometry, overlapping sidewalks and water gaps.
- Bounded tangent arcs for eligible dry open-road bends (10–40 degrees, 0.50m maximum departure, minimum radius half carriageway +2.1m, preserve shared source nodes and endpoints). Shared topology feeds road/curb/paint/support. Sharp intentional corners and wet geometry unchanged.
- Explicit cycleways/pedestrian ways are non-vehicle paths, preserve mapped surfaces; suppress only inferred sidewalk intervals overlapping mapped parallel paths. Parallel path/vehicle cuts now evaluated. No blanket bike-path inference; partial-width union and grade continuity unresolved.
- Suppress generic junction disks on circular core connections and median pairing on either roundabout approach. Preserve paint on short arc sectors. 65 suites registered, exact validation pending. No full surveyed entry flares, road/parcel or architectural closure.

## [0.1.55-alpha] — Shared roundabout curves and measured cores
- v0.1.54 exact Cloudflare 63/63 PASS https://1c345951-10-99.10-99.workers.dev.
- Flag 50.19m island and 9.74m sampled band; Coney 16.72m island and 6.23m sampled band. Source-derived centers, provisional circular cores. Flag 4503.94m²/336.01m outline and Coney 12.59m approach are not constant radial dimensions.
- Adaptive 25mm chord-error policy, shared island/road curvature and actual support triangles; irregular ribbons retained. Remove phantom analytic annulus. Circular paint omitted pending lane evidence.
- 64 suites registered; exact Cloudflare validation pending. Entry flares, tangent curb returns, general road bends, splitter islands, full traced polygon and navigation open.

## [0.1.54-alpha] — Independent character flight and pavement cut optimization
- v0.1.53 exact Cloudflare 62/62 PASS, preview https://fdb7824b-10-99.10-99.workers.dev. Owner recording 161511 (345.5s, 69 sampled frames) confirms wider open pavement, remaining water gaps, library/SSB incomplete architecture and two browser unresponsive episodes.
- Q toggles playable body flight independently of F2, Space ascends, Ctrl/C descends, Shift boosts, WASD moves, V camera retained. Shared fixed-step ENU/ECEF integration and existing collision/ceiling checks; gravity returns on disable, spawn clears flight, truck entry blocked while flying. 12/24 m/s horizontal, 5 m/s vertical, bounded acceleration. Explicit non-realistic exploration mechanic; no full swept capsule or owner acceptance.
- Conservative bounds reject remote measured pavement clipping samples; merge contiguous cuts without changing sample resolution or union. Reduces avoidable allocation/sampling work, no proven browser freeze closure.
- 63 suites registered; exact validation pending. No new measured library geometry or complete street-hole repair.

## [0.1.53-alpha] — Measured pavement coordinate contract repair
- Exact v0.1.52 Cloudflare build d027ef77-defc-4f94-883d-566fe62fbd54 failed at tsc --noEmit: Local chart returns east/south, not e/s. Correct Social Security Board apron anchor accesses. No tests or geometry assertions removed. All measured dimensions and scope retained.
- v0.1.52 unit/world/geometry/release checks NOT RUN because typecheck stopped the build. Owner screenshot confirms v0.1.51 remained served. v0.1.53 exact validation pending; 62 regression suites registered. No visual acceptance or production promotion.

## [0.1.52-alpha] — Owner-measured road and access pavement
- v0.1.51 exact Cloudflare 61/61 geometry and preview PASS https://bb634db7-10-99.10-99.workers.dev. New recordings v0.1.50 visual FAIL; owner measurements supersede generic geometry in local scope.
- Build finite dry concrete infill between actual channel ends and measured 22.80 m total width at Saint Joseph station; widen exact short connector to 9.08 m, local approach patch. Remove false green median spans and cut raised pedestrian overlap. Keep actual canal openings.
- Digitize SSB concave paved apron trace calibrated to 751.66 m²; provisional georegistration at archived lower service entrance, no surveyed coordinates. Same rendered triangles for support, exclude procedural props. Library measurements recorded; building and grounds reconstruction still open.
- 62 regression suites registered, validation pending. No new parcel data, raw source mutation, global scale change or owner acceptance.

## [0.1.51-alpha] — Princess Margaret four-lane evidence and protected canal end
- Cisco Construction Main Street Works 9A (1996–98) records Princess Margaret Drive as four lanes. Preserve exact mapped paired carriageway dimensions; avoid opposing yellow centerlines at median gaps. Explicit contradictory source metadata wins.
- Source-guarded main canal north terminal (rw_553113466, existing reconciled endpoint): transverse retaining concrete and coping support triangles plus yellow rail with shared finite collision. Honor crossing and bank-break clearance; no geometry if clearance unresolved. No survey, rounded island, trees or hydraulic design claim.
- 61 geometry suites registered; exact validation pending. v0.1.50 build running when prepared; no previous failure waived. Actual intersection width, terminal activation/appearance, library architecture, floors, road-building overlaps, holes and freezes remain open.

## [0.1.50-alpha] — Belize reference widths and material-independent physical probes
- v0.1.49 exact Cloudflare build 8bd02b8c-12c9-44b1-ac9e-ecb7a020d83b FAILED 55/59 geometry. Four legacy probe suites queried asphalt only; concrete was emitted separately. Update all four to include actual pavement batches, preserving ray samples, support assertions, width measurement and compressed negative control. No production promotion.
- Shared L2/L3 roadWidthDefaults.mjs uses Belize CDB 7.2 m highway carriageway, owner 18 ft residential / 10 ft alley defaults and class-aware lane estimates for new imports. Explicit source widths/lane estimates and reviewed local overlays retain priority. Missing/type-estimated widths and tagged alley/driveway use provisional fallback; positive unclassified legacy estimates remain until evidence reconciliation. Preserve source service tag.
- 60 suites registered; Cloudflare exact validation pending. No source pack rebuild, surveyed library cross-section, parcel acquisition, shoulder construction or arbitrary global scale change.

## [0.1.49-alpha] — Source concrete carriageways and library public frontage
- Owner recordings 144846 (v0.1.47, 387.867 s) and 145300 (May 2024 Street View, 81.9 s) compared; visual fidelity FAIL. v0.1.48 exact Cloudflare 58/58 geometry and deployment PASS https://72b06510-10-99.10-99.workers.dev, not tested in recordings.
- Route explicitly concrete ordinary roads and homogeneous junctions through concrete pavement geometry/material; identical source dimensions and physical support, no traction/paint or bridge change.
- Exact archived Leo Bradley Library frontage orientation inferred from Street View and public road position, restrict inferred entrance to east facade rather than service lane. No height/roof/forecourt/interior survey or architectural completion.
- 59 suites registered, exact validation pending. Intersection width and canal termination, street holes, overlapping buildings, floors, camera and atlas freezes remain open.

## [0.1.48-alpha] — Narrow physical floor stacks and canal edge mask repair
- Exact v0.1.47 SHA a314dd5357d5ffab29bf1a9ceceee1e4585e60a7 Cloudflare build c1213754-447a-44d0-933d-f870adff0331 succeeded, release preflight and preview deployment PASS. https://ae19509d-10-99.10-99.workers.dev. Owner acceptance open.
- Add intermediate stair lateral candidates and bounded alternate flight search rather than abandoning a complete storey stack after the first greedy placement fails. Preserve original footprint, envelope, all clearance and headroom requirements and all-or-none connected floor construction. No surveyed layouts or hotel/elevator completion.
- Remove deliberate additional canal-mask width beyond resolved wet ribbon. Avoid unnecessary terrain fragment discard at bank/road openings; no terrain datum changes, no masking actual water. Raster and actual street hole evidence remain open.
- 58 regression suites registered, exact Cloudflare validation pending. No new source data, no parcel or building-road overlap closure. Performance and owner traversal remain open.

## [0.1.47-alpha] — Street-facing entrances and median openings
- Exact v0.1.46 Cloudflare build 23f8eb1f-2b73-43ad-b74b-e0fb389c6bd9 succeeded and deployed; owner recording 142401 (419 seconds) FAIL visual fidelity. Retain all prior defects, no owner acceptance.
- Rank ordinary inferred entrances by finite road segment and outward facade normal; prioritize street-facing alternates where evidence exists, preserve reviewed hotel/Albert policy. No relocated building or surveyed entrance.
- Clip generated solid median spans against actual transverse vehicle corridors, retaining width, grades and mesh/collider parity on remaining spans. Archived Leo Bradley Library b_295700590, Mercy Lane w_25981926, Saint Joseph Street w_113653030/w_1157344984 and Princess Margaret Drive w_376125506/w_25977641 already present. No fabricated junction. Actual intersection and road ownership traversal unverified.
- 57 geometry suites registered; Cloudflare exact build pending. Road/parcel overlaps, terrain/water holes, real complete floors, camera clipping, high-detail architecture and owner smoke acceptance remain open.

## [0.1.46-alpha] — Grounded building access and compound foundation continuity
- Exact v0.1.45 SHA 827d284b0c22eb2db676d3f817b297e0c77fdd7b Cloudflare build ceb5c3e2-b690-42b3-90b4-536608e8908e: 55/55 geometry, compilation, release preflight and preview deployment PASS. https://fd30b9aa-10-99.10-99.workers.dev. Owner acceptance open.
- Use shared ASL-first building datum for ordinary envelopes and compound raised masses. Preserve source dimensions and existing provisional coastal threshold.
- Retry failed ordinary inferred doorways on up to 12 alternate edges with checked dry threshold or real approach steps, road/neighbor clearance and inward swing. Keep reviewed Albert and hotel access unchanged. Do not admit wet threshold on ordinary entry.
- Increase interior footprint terrain sampling from eight to 24 maximum steps per triangle; total 8192 probes, report budget-limited grade as unresolved, no new upper-floor approval from coarse samples.
- Add dimensional, dry access and grade coverage fixtures; 56 geometry suites registered. Exact Cloudflare validation pending. Surveyed entrances, actual hotel upper rooms/elevator, source data acquisition, route/parcel fidelity and runtime performance remain open.

## [0.1.45-alpha] — Long road terrain grade and continuous markings
- Exact v0.1.44 Cloudflare build 0291d4fe-bcf4-41a5-8d84-f80fa3ae8154, SHA 54b5a66e91c1bf92e68c339cd858351ecb7f6c06: 54/54 geometry, compilation, release preflight and preview deployment PASS. https://7e6e84d8-10-99.10-99.workers.dev. Owner acceptance open.
- Replace eight-step limit for long source road segments with physical grade sample spacing (target <=9 m on spans >10 m, maximum 128 steps per source segment). Preserve original endpoints and junction identity, explicitly report budget-limited spans. No new terrain or surveyed grades.
- Keep periodic dash phase across mesh subdivisions using cumulative whole-way distance, including short positive fragments. Actual grade-draped paint, intersections and physical support retained. No surveyed markings or phase across independent ways.
- Add actual long-hill mesh ray, physical support, exterior negative and dash continuity fixture; 55 suites registered. Cloudflare exact-build validation pending. Long-span CPU cost, crossfall, cut/fill, actual DEM resolution and owner traversal remain open.

## [0.1.44-alpha] — Junction physical footprint and grade-following road paint
- Exact v0.1.43 Cloudflare build c0f311a7-aee1-4a1f-a0e9-284a7824df5c: 53/53 geometry, compilation, release preflight and preview deployment PASS. Owner acceptance remains open.
- Register actual 16-sided junction fan triangles for spawn/player/terrain support; remove invisible ideal-circle exterior support on these pads, preserve legacy roundabout disks. No source coordinate or radius change.
- Clip generated lane and zebra paint to the two actual mitered carriageway top triangles and interpolate each triangle's grade with 18 mm lift. No added collision; prior bridge/apron paint unaffected.
- Add independent mesh-ray and negative support fixtures; 54 suites registered, exact Cloudflare validation pending. Surveyed junction/marking design and owner acceptance remain open.

## [0.1.43-alpha] — Dimensional inspection, building datum, sidewalks and mileposts
- Fix v0.1.42 release-preflight mismatch: package, root lock and displayed release version synchronized. Previous exact Cloudflare build passed 52/52 geometry and compilation, failed release preflight, not deployed.
- Display miles, feet, mph, square feet and acres while preserving SI simulation; add sampled route and local boundary measurement in F2. No legal survey or automatic routing.
- Preserve independent height and whole-storey tags and full source footprint vertices for future imports. Correct coastal ground ASL before local curvature; expose footprint area.
- Respect explicit sidewalk sides/no/separate; unpaved default no synthetic concrete curb; rough junction pads if all known roads are unpaved. Road support unchanged, explicit sidewalk fixture retained.
- Import explicit mapped milepost labels and optional facing; render provisional grounded signs with collision only for safe explicit source points. No invented sign locations. No new actual source packs imported.
- 53 geometry suites registered; Cloudflare validation pending. No production promotion, complete visual repair or owner acceptance claimed.

## [0.1.42-alpha] — Explicit road surface and customary dimensional inputs
- Render explicitly unpaved vehicle-road ribbons with a separate provisional aggregate/earth finish and suppress invented lane paint; reuse identical top geometry and physical support, register debug probes and resource disposal. Junction pads and bridge finishes unchanged. Add actual builder parity fixture (52 geometry suites registered).
- Normalize explicit feet/inches/yards/miles and metric lengths at construction for roads, buildings and waterways; preserve raw evidence and reject ambiguous strings. Existing persisted packs unchanged; new imports required. Remove centimetre rounding of explicit building height.
- Record official Belize milepost/route distance references and parcel-area acceptance requirements. No sign placement, parcel import or route-distance acceptance claimed. Cloudflare exact-build validation pending.

## [0.1.41-alpha] — Release identity and building engine optimization
- Short-circuit building footprint conflict queries during chunk construction; retain exact overlap checks and run footprint-index regressions.
- Reject Cloudflare commit metadata that differs from the checked-out Git revision; add identity regression tests. No gameplay acceptance claimed.

## [0.1.40-alpha] — 2026-11-29
### Shared physical sampling and atlas responsiveness
- Extract terrainSampleCore.ts from the same elevation/hydrology algorithm. Height-only physics and construction queries skip presentation climate/biome classification; rendering continues to use the identical core.
- Avoid redrawing the open atlas on unchanged marker telemetry. Source hydration, interactions and real marker movement continue to invalidate. Reuse the exact Mercator viewport centre and wrap span per draw.
- Add cold/hydrated height and viewport parity, actual Macal and marker invalidation regression (51st geometry suite). No reduced geometry coverage or timeout weakening. Full browser responsiveness and construction stalls remain unverified.

## [0.1.39-alpha] — 2026-11-29
### Inland terrain hydration
- Refresh national DEM-dependent cached terrain when the DEM hydrates, not only Belize City tiles. Preserve bounded streaming and old mesh until replacement. Add actual Mountain Pine Ridge source and cold/hydrated tile fixture (50th geometry suite). No source elevation changes or survey claims.
- Register three owner recordings and remaining defects. Follow-up candidate adds provisional elevated natural-river stages from raw DEM source endpoints, shares terrain/water ribbon, character water plane and camera contract; inland bridge foundations seated relative to local terrain. Actual Macal source regression added to inland-terrain-continuity.ts. Coastal contract unchanged, survey and gameplay outstanding. Candidate Cloudflare validation pending.
 
## [0.1.38-alpha] — 2026-11-29
### World scale — provisional settlement terrain sampling
- Reuse the physical local ellipsoid chart for legacy settlement road/plot ground samples and inverse occupancy. Preserve authored layout metre offsets and source heights; reject far-side occupancy aliases. Extract settlementGroundFrame.ts and add tests/settlement-ground-scale.ts.
- This is an unmerged candidate stacked on v0.1.37 startup remediation. GitLab compute quota exhausted; full CI NOT RUN. No claim of surveyed layouts, complete legacy construction, map labels, collision, datum or gameplay acceptance.

## [0.1.37-alpha] — 2026-11-28
### Candidate startup remediation (not deployed)
- Reuse bounded immutable hydrology candidate envelopes; invalidate on ingestion, preserve complete candidate coverage. Avoid empty-query frame construction and per-segment result allocations. Add cache reuse/invalidation/oversized coverage tests.
- Add allowlisted, bounded destination-preparation phase timing in browser CI trace and parser fixtures. Issue #13 remains open; no startup deadline or physical measurement changes. New exact candidate validation pending.

### World scale — physical hydrology queries
- Replace fixed degree scales and fixed 3x3 candidate window with sparse physical-radius segment discovery and finite WGS84 tangent-chord distances. Preserve coast land-left direction, detailed-source precedence, mapped/estimated widths and bed values; handle local seam-crossing index bounds and wide-channel eligibility.
- Extract hydrologySegmentGrid.ts and hydrologySegmentMetric.ts. Add tests/hydrology-metric-scale.ts for physical distances, finite endpoints, high latitudes, local seam and wide channels. No source geometry, survey, datum, long/polar arc or full rendered-water parity claim. Engineering branch validation pending.

## [0.1.36-alpha] — 2026-11-28
### World scale — local physical terrain chart
- Replace local terrain's clamped degree conversion and mean-radius curvature approximation with a WGS84 orthographic ellipsoid frame. Share terrain sampling and rendered positions with local canal-mask endpoints and procedural foliage. Preserve 620 m grid, existing clip radii, support seating, source DEM and physical infrastructure.
- Extract mesh writing into microTerrainGeometry.ts. Preserve regional raster drape as a local differential approximation; foliage seeds remain procedural, not a surveyed identity grid.
- Register tests/local-terrain-scale.ts: actual mesh width at equator, Belize, mid/high latitudes, poles and antimeridian; repeatability, support seating and legacy negative control. No claim of global DEM datum, full terrain/road parity or browser acceptance. CI pending.

## [0.1.35-alpha] — 2026-11-28
### World scale — physical character and vehicle probes
- Share local ECEF tangent displacement for character spawn/slope probes and existing truck wheel/body offsets. No fixed angular distance clamp for these probes. Extract character spawn candidate search into a dedicated module; preserve explicit altitude, existing thresholds and sampled radius order, fix building escape candidate-center drift and prefer registered support within the first eligible ring.
- Use shared WGS84 differential metric for truck road-heading and spawn-distance ranking. Existing global road topology limits remain; reject undefined exact-pole truck chart explicitly.
- Add local physical displacement and stable spawn-ring tests at high latitude, both poles and antimeridian, retaining all 45 prior geometry suites. New CI and live validation pending; no survey or global stage-1 completion claim.

## [0.1.34-alpha] — 2026-11-28
### World scale — shared ellipsoidal local metric
- Correct the detailed chunk construction latitude/longitude metre scale using WGS84 radii of curvature, shared with indexed collision and finite camera contacts. Retain exact source coordinates and existing physical dimensions; no arbitrary global scale. The metre offset chart remains local and does not resolve polar/antimeridian topology or the vertical datum.
- Add independent GeographicLib finite-distance references, projected 5 m width checks at six latitudes and positive/negative finite camera contact checks. Existing 44 geometry suites retained. Source changes not yet validated by CI or live player tests.

## [0.1.33-alpha] — 2026-11-28
### Construction sampling and residency validity
- Share exact terrain elevation samples across detailed topology, signatures and builders through bounded revision-aware memoization. No coordinate quantization, interpolation, physical coverage reduction or permanent data changes.
- Record actual builder/projection elevation dependencies per resident geometry bundle, including off-centre samples. Revalidate when DEM/hydrology revision changes; overflow conservatively invalidates. Reconcile replacement source records even if active IDs are unchanged. Preserve existing atomic ownership handover policy.
- Add synthetic cache/revision/overflow tests and real building-constructor dependency fixture demonstrating a change invisible to the previous centre signature. Baseline v0.1.32 engineering PASS 43/43 geometry suites; new CI/live and performance measurements pending.

## [0.1.32-alpha] — 2026-11-28
### Shared transportation dimensions and bank clearance
- Fix TS2339 on legacy waterway rail evidence optional dimensions; retain prior behavior. Baseline engineering CI failed type checking, skipped unit/geometry tests.
- Extract shared roadDimensionPolicy.ts: detailed road topology, generic vehicle bridges and pedestrian deck base use one resolver; preserve source-tagged widths, named Swing section and Pallotti variable profile. Generic vehicle bridge widths now follow existing ordinary road class estimates. Invalid tagged width fails explicitly; no survey or global scale claim.
- Parallel road clearance retains independent bank intervals; genuine transverse cuts remain common. Update waterway ownership score. Add regression for width parity, explicit evidence and opposite-bank protection. Local validation NOT RUN, remote CI and owner acceptance pending.

## [0.1.31-alpha] — 2026-11-28
### Shared world construction: waterway protection
- Optional construction-time whole-way metal railing evidence supports arbitrary waterway IDs, side, yellow/steel material, height and post spacing. Legacy two observed canal IDs remain evidence inputs only. Normalized profile is used for bank clearance and geometry; shared physical rail emitter also serves existing admitted pedestrian culverts. No bank observation implies crossing protection or vehicle crash certification. Unknown presence remains unresolved, not fabricated.
- Derived chunk geometry signatures include release version. No persisted L2 assembly migration yet. Audit documents remaining road/bridge/settlement and other domain integration. Synthetic positive/negative tests added; local validation NOT RUN, CI/deployment/owner pending.

## [0.1.30-alpha] — 2026-11-28
### MS06 — unified building construction policy
- Extract shared occupied-storey and partition planning from chunkBuildingBuilder.ts. Ordinary corrected frontage no longer has a blanket exclusion; same grade, overlap and stair constraints apply. Existing Princess compound/isolated pilot remains explicitly unresolved, not an accepted finished structure. Raised proxy reports the same typed construction outcome. No source mutations or fake upper floors.
- Reserve minimum 2.65 m occupied wall height for inferred low-rise envelopes where total height permits, allocating plinth/roof within existing total. Explicit unresolved causes now included in inspection provenance. Add policy regression with class parity, positive and negative gates and height preservation.
- Record MS06 and unified domain architecture requirement (buildings, roads, other systems). Baseline engineering PASS; local browser startup/teleport timeouts remain unresolved. New validation pending.

## [0.1.29-alpha] — 2026-11-28
### MS05 — canal clearance and wider stair footprint eligibility
- On the two already evidence-identified median canals, parallel road clearance uses actual pavement width, not generic sidewalk allowance. True transverse crossings and actual pavement conflicts still clear coping/rails; retain positive open spans. Synthetic positive/negative regression added. Actual Pallotti rail continuity remains unverified.
- Add bounded simple concave footprint stair planning; verify entire reserved rectangle against actual polygon and boundary distances, reject self-crossing/unsafe geometry, preserve existing convex behavior and physical slab emitter. No footprint enlargement or compound hotel override. Synthetic concave, reentrant and mesh/support regression added.
- Record MS05 video and independent corridor evidence. Pallotti fence alignment/height, raised crossing placement/profile, Queen Street and Flag roundabout surveyed widths, complete hotel and interiors remain open. Local validation NOT RUN; CI/deployment/owner acceptance pending.

## [0.1.28-alpha] — 2026-11-28
### Reference-led architectural construction
- Added explicit gable/hip ridge planning for near-rectangular footprints; source roof form takes precedence over generic flat-category defaults. Untagged residential roofs may use a clearly inferred gable. Actual footprint, existing wall datum and total roof envelope retained. Gable end infill is wall material and excluded from upward support; incompatible outlines retain explicit fallback. No surveyed roof pitch, rafters, soffit or compound valleys claimed.
- Added independent projected roof ray and collision support regressions, both windings, extended ridge, hip ends, gable closure and unsupported outline negatives. Owner's 14 architectural reference files indexed as design evidence, not building surveys. CI/deployment/owner acceptance pending.

## [0.1.27-alpha] — 2026-11-28
### Engineering re-audit and targeted repairs
- Repair missing nameplate wall-tangent variables introduced in v0.1.26; normalized existing edge tangent used directly. Baseline CI 46161740837 failed TS2304 and skipped unit/geometry suites.
- Preproject and spatially index source building overlap candidates once per chunk; same inclusive exact footprint conflict predicate, bounded oversized-record fallback; regression against exhaustive oracle. No measured speedup claimed.
- Preserve positive ordinary sidewalk crossing cuts and junction trim intervals via shared interval subtraction. Apply persistent ownership before procedural settlement update to avoid redundant fallback construction/disposal on handover.
- Source-backed re-audit and engineering priorities recorded. Local full validation NOT RUN; remote validation and owner acceptance pending.

## [0.1.26-alpha] — 2026-11-28
### Issue #1 — physical architectural integrity
- Suppress generic fake doors, steps, facade windows and unsupported upper-mass windows in the streamed chunk builder. Unresolved envelopes remain explicitly incomplete; the Albert legacy shutter depiction is temporarily omitted, not reconstructed or erased from evidence. Physical openings/steps remain for eligible shells.
- Provisional wall-to-wall room dividers with real hinged doors on eligible four-sided convex occupied levels; reserve exterior apertures, entrance swing, stair flights and landings. No claimed actual room uses, furnishing, or hotel floor plan. Existing open halls/compound/overlay cases retain explicit unresolved layout.
- Ground floor becomes a 0.15 m slab with underside and perimeter at the foundation top; exact floor support retained. Provisional pitched eaves share wall contour rather than unverified offsets. Real measured overhang/soffit design remains open.
- Added independent room wall/door/ground slab rays, collider and no-fake-proxy regression; expanded two-storey door registration test. Local validation not executed; CI, deployment and owner acceptance pending.

## [0.1.25-alpha] — 2026-11-28
### Issue #1 — connected provisional storey stacks and roof closure
- Owner MS04: ground-only interiors, terrain penetration, absent upper circulation and roof gaps. Permit complete 2–12 storey provisional stacks from represented envelope levels (explicit reported count or transparently inferred), only when dry grade, existing doorway, convex footprint, no known overlap and every physical straight stair/landing fit. Adjacent flights reserve separate regions; physical slabs, stair holes, guards, upper fixed glazing, final ceiling and collision support. No surveyed rooms/elevators or hotel compound activation. Unsupported stacks retain explicit ground-only diagnostics.
- Close vertical gap below concave non-flat fallback roof at unchanged peak; side faces excluded from support list. Preserve concave voids and true pitched convex roof policy.
- New multi-storey regression; existing two-storey and roof ray regressions updated for new policy. Local CI not run; remote CI/deployment/owner acceptance pending.

## [0.1.24-alpha] — 2026-11-28
### Issue #1 — ground shell grade and ceiling collision
- Existing dry floor correction can accept a bounded adjustment up to 0.80 m only through the caller's validated physical entry approach; unchanged ceiling, headroom, source geometry, water and road clearance policies. Failed candidates retain explicit unresolved grade. No new steps beyond the existing approach envelope.
- Register upward ceiling collision for single constructed ground shells using existing interior cap index. No additional upper floor or fabricated hotel floorplan.
- Regression additions: raised-grade callback positive and unsafe/headroom/wet negatives; production single-shell ceiling registry and independent mesh ray. Previous v0.1.23 CI PASS; this revision validation pending. Actual compound hotel terrain and owner acceptance OPEN.

## [0.1.23-alpha] — 2026-11-28
### Issue #1 — compound massing and dry foundation gaps
- Owner MS03 recording: nine defect groups. Exact archived parent and two strictly contained taller records previously extruded independently from ground; provisional 7 m lower podium and supported 20.4/23.8 m peak estimates now composed only on complete exact match. No ground facade, doors, slab or collision from adopted upper masses. No source deletion or relocation; ownership/height not surveyed, OSM tags unavailable, other overlaps unchanged.
- Shared dry perimeter gap skirt under physical shells; matching finite collision, preserve entrance, no terrain changes. Wet/invalid/buried/oversize cases unresolved. Floor penetration remains open.
- Actual archive/flat-terrain compound mesh-ray/collision and source-preservation regression; foundation positive/negative tests at two latitudes. Existing tests retained. CI/live/owner acceptance pending.
- Rooms, upper floors, stairs, elevators, actual windows/doors, precise land/site/road dimensions and performance remain OPEN. Prior engineering/knowledge PASS; active prior browser tests preserved.

## [0.1.22-alpha] — 2026-11-28
### Issue #1 — physical two-storey architecture, experimental
- Implement actual upper floor slab (0.18 m thick), full stairwell opening, straight stair treads (max 0.18 m riser, 0.32 m tread, 1.45 m clear width), protective walls/upper guard and 1.25 m clear landings. Same emitted triangles provide physical support. Upper wall apertures and fixed glazing reuse ground assembly. Rising-head and camera queries include physical slab/cap; upper support excluded from automatic spawn and terrain drape. Inspector distinguishes constructed versus represented floor count.
- Production activation is deliberately restricted to explicit two-level source evidence, adequate clear height, eligible dry ground entry, convex footprint, no same-chunk polygon conflict and complete stair corridor fit. All layouts/elevations are inferred, not surveyed. The inspected legacy Belize City pack `dc05aef4` has 12,804 building entries and no `osm_levels_estimate` provenance; live activation count not established. Princess Hotel (six reported levels and overlapping source records) remains ground-only; no arbitrary source edits or hotel-specific generic floor count. No room plan, elevator, permanent L2 interior or full 3D capsule sweep yet.
- Add production-builder synthetic fixtures in Belize and southern hemisphere, actual projected mesh ray/underside and support checks, successive ascent/descent and side-guard contacts, spawn exclusion, no source mutation and unsafe evidence negatives. CI/live and owner acceptance pending.
- Baseline `7e750c4` exact deployed identity and engineering/knowledge PASS; browser 105/106 cases PASS, one local Princess Margaret Drive HUD read timeout (Issue #26); owner recording and artifact 15267108729 inspected. Issue FIFO starts #1; no original failure relaxed. Actual hotel floor conflict ~0.743 m, part ownership, upper rooms and source geometry remain OPEN.

## [0.1.21-alpha] — 2026-11-28
### Decouple verified chunk residency from optional IndexedDB mirror
- v0.1.20 exact SHA 4161fd4a, run 46125938663 attempt 1: engineering/knowledge PASS, deployed identity verified; core local 25/4/1, deployed 28/2/0; flight 11/0/0 each; world 10/2/0 each; queue 10 issues. Local core trace artifact 15256296206: deadline pending bz_r82_c42, bz_r78_c28/c29, bz_r90_c60. Pack HTTP 200 in 17–34 ms; exact stalled internal stage not established. Hotel threshold/cycle still fail in both worlds. Optional IndexedDB write was awaited before verified RAM publication; v0.1.21 defers serialization and mirror write behind a task boundary, checks generation before starting, logs mirror failure without rejecting RAM. This removes a proven critical-path dependency, not proof of deadline root cause. No source or acceptance changes; exact-SHA smoke pending.
- Added deferred mirror lifecycle regression; full CI pending.

## [0.1.20-alpha] — 2026-11-28
### Fail-fast destination preparation
- Required chunk failure now terminates destination preparation without waiting for unrelated pending requests; preserve shared IO, cancellation, lease release, strict ready-only construction and the existing deadline. Structured console diagnostics distinguish deadline from failed chunk and list unresolved IDs. Regression covers a failed chunk alongside a hung request and prohibits late construction.
- Exact v0.1.19 engineering/knowledge PASS, deployed identity confirmed, smoke run 46122312010 FAIL: hotel doorway/door cycle both targets, Manuel Esquivel/Belmopan both cores, local lighthouse and flight drawer timeout. No claim that fail-fast resolves the underlying unavailable chunk, rendering stalls, or hotel collision. New validation pending.

## [0.1.19-alpha] — 2026-11-28
### Footprint-constrained roof geometry and physical scale inspection — validation pending
- Owner global mandate: map records are construction inputs, not acceptance evidence; independently reconcile real land, terrain, building proportions and dimensions worldwide. No global scaling factor or arbitrary relocation. Preserve source and distinguish measured, inferred and unknown.
- Shared roof builder admits only convex, interior-center pitched fans; concave or ambiguous pitched envelopes use an explicitly provisional, footprint-constrained flat proxy at the existing envelope peak. Flat profiles constrained to the footprint. No claim of surveyed roof geometry.
- Production roofs publish physical triangles from the exact emitted vertices. Surface and camera/volume queries use local roof height rather than a phantom constant apex plane. Conservative wall margins and legacy scalar fixtures remain; actual roof underside/CCD not implemented.
- Inspector width/depth are WGS84 geodesic bounding extents of source coordinates, not surveyed dimensions. No source footprint, DEM or total envelope changed. Three-latitude independent ray/support positive and concavity/slope/no-spawn negative regression.
- v0.1.18 exact deployed SHA verified; engineering/knowledge PASS. Local/deployed flight PASS (11 each), startup gate passes 5/6; core 25/4/1 and 26/3/1; world 10/2/0 each. Local core artifact 15253913319 trace contains three explicit destination-load failure messages; no precise failing chunk ID or timeout/admission cause established. Hotel doorway and E cycle remain blocked before interior arrival. Owner video v0.1.17 (011701) and all earlier defects remain open. New CI pending.

## [0.1.18-alpha] — 2026-11-28
### Startup responsiveness and destination preparation — validation pending
- Exact v0.1.17-alpha 91c06b57 deployment initially returned v0.1.16-alpha until Cloudflare published new assets; all three deployed suites subsequently verified release.json and visible title v0.1.17-alpha. All six local/deployed suites failed the 30 s Enter World click. Local artifact 15253610442 contains a screenshot of the actual spawned player on Swing Bridge despite click timeout; trace confirms action timeout, zero page/world HTTP errors. This is a responsiveness failure, not definitive failure to reach the destination. Actual renderer bottleneck remains to be profiled.
- Replace per-door resident meshes/two cached poses with one current-pose projected batch per nonempty chunk, stable vertex ranges, staged single-door update, same finite collision and session state. Multi-door positive/negative regression verifies independent ranges, unchanged neighbors, exact restored pose and one mesh/buffer. No removal of doors, glass, collision, or ordinary gameplay.
- SpawnPreparation owns cancel/generation/deadline and bounded destination RAM reservation separate from active render demand. Yield event-loop turns before IO and synchronous construction; prepare only infrastructure before selecting physical support, build local terrain once after final spawn. No arbitrary teleport or weakened exact-coordinate test; stale/cancelled and capacity/timeout fixtures added. Remaining synchronous chunk work requires real performance validation.
- Separate required 30 s startup input responsiveness gate from actual player mode and 1 m position check. A genuine timed-out click remains FAIL even if actual player reaches destination; no repeated click, forced input or skipped required cases. Continue other scenarios when actual spawn succeeds. Revalidate mutable root/index/release with no-store headers; CDN publication still independently verified, no purge or access change.
- Previous 30/30 geometry PASS did not establish runtime acceptance; physical window/door and threshold tests now retested in browser. Actual hotel floor terrain conflict .743 m, building-part ownership, upper floors, rooms, stairs, elevators, all other owner defects and intermittent destination failures remain OPEN. New exact-SHA CI and deployment pending.

## [0.1.17-alpha] — 2026-11-28
### Physical building openings and threshold interaction — validation pending
- Owner manual smoke MS02-01–15 (v0.1.16-alpha, 188.53 s): empty hall, decorative doors/windows, overlapping facades, terrain penetration, incomplete upper floors, waterfront/site and material deficiencies. Canonical register and issue #1 updated.
- Shared physical inferred ground entry leaf with E-key open/close, actual finite collision for both hinged poses, conservative player swing guard, session state across GPU eviction, visible feedback. Initially open for compatibility; no animation, locks, static-scene sweep, multi-actor or restart persistence yet.
- Eligible ground shells use actual wall openings, transparent fixed panes, physical frames and collision, not painted masonry. Legacy solid/upper proxies and identified shutters remain unresolved; actual sash and room layouts require evidence.
- Clearance-checked dry threshold steps (max 0.18 m riser, 0.36 m tread) with exact support triangles; allow otherwise inaccessible ground shell only when inferred steps fit. No terrain fill, road/path or other building encroachment. Larger grades and source-part conflicts remain open.
- Positive/negative door, glass, wall, step, residency tests and real E-key close/blocked approach/reopen/enter/exit browser scenario; preserve older crossing and doorway gates. Developer Close now uses bounded action timeout and confirms hidden state; underlying Atlas/performance defects open. Prior v0.1.16 actual DEM max floor penetration 0.743 m and both world doorway support FAIL; no claim of closure until retest.

## [0.1.16-alpha] — 2026-11-28
### Coastal reconstruction and interior terrain reconciliation — validation pending
- Owner manual smoke [issue #1](https://github.com/vibecodetech/10-99/issues/1): the approximate cold-start shoreline classified 11 of 22 distinct hotel footprint vertices as sea; exact packaged c_1114744560 classified all 22 as land. Replace only that proven bad chord with its 68-point persistent detailed counterpart; source-matched overview and detailed ownership avoids competing coastlines. No raw world asset mutation or shoreline fill. Other legacy coast intervals remain provisional.
- Shared interior grade reconciliation samples the real triangulated polygon, corrects only a modest dry floor penetration (at most 0.25 m, with unchanged ceiling and safe entrance/headroom), and exposes wet/invalid/unsafe terrain conflicts in inspector provenance. No guarantee of dense terrain parity or surveyed floor height. Existing unresolved shells remain provisional.
- Actual-pack cold/overview/detail coastline and DEM regression with original-chord negative control and measured remaining floor penetration; shared grade positive and unsafe/wet/invalid negative fixtures. Overlapping b_553113444 (20.4 m) and b_553113445 (23.8 m) preserved until their source building-part roles and heights are independently reconciled. Foundation, room systems, stairs, elevators and exact visual fidelity remain open. New CI/runtime/owner acceptance pending.

## [0.1.15-alpha] — 2026-11-28
### Engineering workflow follow-up (no gameplay version change)
- GitHub final handoff job: six-slot exact-SHA evidence, recording index, open reality requirements, durable issue comment keyed by run/attempt; tests cover missing/stale evidence and green smoke not implying world completion.
- Owner rejects empty hotel shell and inaccessible fake floors; global acceptance register keeps rooms, floor slabs, stairs, elevators, furnishing, persistence and source-backed visual fidelity open. Direct GitHub-to-ChatGPT event wake not configured.
### Smoke automation and observable UI identity (validation pending)
- Separate exact-SHA core, flight and reconstruction suites for local and deployed builds; required coverage manifest and evidence-backed issue queue. Previous in-progress run kept independent.
- Correct Cloudflare 1010 preflight client identification using documented descriptive User-Agent; no authentication bypass. Atlas exact search/inspector coordinate identity and heading telemetry; retain real pointer clicks with bounded software-renderer timeout.
- Export actual geometry fixture routes and exercise sidewalk-road-sidewalk and hotel entry/exit with ordinary player keyboard controls; actual terrain approach not verified. Stairs and elevators remain planned.
- Video contact sheet/index and per-case timeline. Prior v0.1.13-alpha artifact 15251572455 inspected: 26 PASS, 5 FAIL; v0.1.14-alpha public artifact 15251791619 records 1010. No full autonomous acceptance claimed.

## [0.1.14-alpha] — 2026-11-28
### Engineering follow-up (no gameplay version change)
- Repair stale Albert regression fixture: reconstruct original solid obstruction from ground envelope and include actual interior floor/wall collision in corrected registry. Assertions retained; fresh CI pending.
- Continuous smoke loop: durable case checkpoints, exact-SHA triage JSON/log, missing/interrupt blockers, 30-day artifacts, triage tests and canonical prioritized backlog. No automatic source mutation by CI.
### Implemented; validation pending
- Owner clarifies global scope: Belize City, Albert Street and Princess Hotel are examples, never reconstruction policy boundaries.
- Shared topology checks finite transverse overlaps even across densified segments. Standalone non-bridge footway/path mesh and support are cut at vehicle rectangles; existing road owns crossings. No new speculative crossing paint; T-junction heuristics remain.
- Generic ground-floor shell eligibility checks opening and terrain at any coordinates; raised/unsafe approaches retain unresolved solid proxies. Existing hotel pilot retained. Feasible reported floor count reserves wall height without inflating total; inferred storeys bounded by headroom.
- New tests/reality-first.ts. Raw source unchanged. CI, real terrain traversal, grade separation, cross-chunk ownership, performance, stairs, elevators, room plans, persisted interior assets and owner acceptance remain open.

## [0.1.13-alpha] — 2026-11-28
### Implemented; validation pending
- Owner recording 23:58 Belize, 140.43 s, v0.1.11-alpha: concrete ribbons across vehicle crossings, generic shallow building massing and solid inaccessible facades, later free-flight evidence of angular intersections and building/road conflicts. Owner directs all future buildings to be life-size, physically enterable, with evidence-based interiors; no global scaling or source relocation.
- Finite angle-aware direct vehicle intersection sidewalk cuts; opposite sidewalks may meet a diagonal road at different chainages. Albert fully lowered continuity spans use asphalt, with provisional zebra paint on detected vehicle cuts only. Concrete ramps/curb remain outside the zero-height span, same support triangles; North Front bridge landing unchanged. Standalone mapped footway and T-junction reconciliation remains incomplete.
- Princess hotel source b_295732805 in legacy bz_r90_c58: 7 m unverified source height; six reported floors and 160 accommodations, elevators confirmed in public property directories. Exact source ring/name/height guard; provisional 20.2 m main mass envelope, six facade levels, flat constrained roof and more long-wing window bays. Whole legacy footprint may include lower annexes; accurate wing heights, facade and entrance still need survey. No source data edits.
- Provisional hotel ground-floor shell pilot: physical open 2 m x 2.35 m doorway, finite wall panels and matching barriers, floor and ceiling triangles, same projected floor support; upper volume remains solid. No room layout, stairs, functioning elevator, access controls or full hotel interior. No global removal of solid collision. Interior floor/ceiling and shell geometry are explicitly inferred.
- New actual-pack/fixture regression tests/hotel-crossings.ts covers angled finite cuts, road-level paint, original hotel source guard, six floor envelope, floor ray/collision parity, doorway passage, wall collision and upper solid negative control. CI pending.
### Open
- Actual hotel measurements, multi-wing reconstruction, detailed room/furniture/material layout, usable stairs/elevator, all-building interior pipeline and on-demand streaming, actual terrain/entrance clearance, broader intersections, owner smoke. No claim of verified interior or complete city repair.

## [0.1.12-alpha] — 2026-11-27
### Implemented; validation pending
- Engine audit: split L3 transient chunk and parsed sector-pack caches from repository. Current demand determines ACTIVE; read-only HUD/Atlas street inspection does not initiate loads or change demand. Explicit preloads stay inactive until demanded. 36 chunk-record cap, 12 parsed-pack LRU cap; 3 s per-chunk retry cooldown, bounded failure metadata, 12 s per-fetch timeout. Failed startup can be retried. Corrupt parsed pack invalidated before retry. No raw asset changes.
- Flush invalidates both async generations, prevents stale publication/hydrology/notification and request-map deletion, clears both transient caches and leaves IndexedDB untouched. Outstanding external requests may finish; already-started durable writes may complete. Parsed-pack count now available in storage diagnostics.
- GPU revision follows visible emitted infrastructure/ownership, not unrelated repo notifications. Hidden parent returns no bridge, canal, building or occupancy query result; deactivates child groups/colliders and releases active RAM demand, warm GPU bundles retained. Reentry increments revision.
- IndexedDB blocked upgrade resolves to verified network fallback, late connection closes; versionchange closes connection; aborted transactions settle. No migration or store deletion.
- New unit fixture for concurrent dedup, stale success/failure, read-only demand, cap, cooldown, LRU, corrupt pack invalidation, hidden query guard and synthetic IndexedDB event delivery.
- Prior v0.1.11-alpha engineering run 46114061392 PASS, 26/26 geometry, 208 source identities, 5 named signs, 175 tree placements, 4.0596% paint-to-concrete area. Public smoke denied access; no bypass. New validation pending.
### Open
- Full browser timing and spawn stability, actual IndexedDB browser behavior, GPU rebuild scheduling/performance, wider engine audit, owner runtime acceptance. No claim of measured FPS improvement or all bugs resolved.

## [0.1.11-alpha] — 2026-11-27
### Implemented; validation pending
- Owner recording 23:42 Belize, 87.5333 s, v0.1.10-alpha, predominantly free-flight. Albert carriageway visually clearer; whole-red sidewalks, discontinuous/angled corners, tree penetrating roof, repetitive architecture and bright blue shutters, unnamed facades, vacant-looking property grounds, generic vegetation and markings. Visual evidence not walking/vehicle acceptance.
- Restore ordinary concrete pavement and exact existing support triangles; paint only road-facing 0.12 m lip/vertical face, skip fully lowered crossings, never paint standalone mapped second footways. Split roundabout ring material without changing island envelope. Existing Albert provisional red color is not a verified paint survey; no yellow added without evidence.
- Spatial-hash original building polygons and reserve conservative vegetation crown radius 5.4 m, lamp envelope 2.5 m, shrub 1.8 m. Apply to procedural urban props and cached visible-chunk general biome occupancy; sample actual tree base elevation and reject out-of-natural-area placement. Full local corridor used for clearance, ownership filter still controls emission. Urban crown detail increased, palm trunk/frond segmentation improved. Global terrain LOD unchanged. Cross-chunk urban prop placement not comprehensively validated.
- Resolve names from exact existing building names or uniquely contained unambiguous named facility POIs. Preserve explicit source name, original geometry and metadata. Physical neutral wall nameplates batched into bounded per-chunk atlases; dispose textures/materials on eviction. Downtown chunk has 208 named source footprints of 1718, not 208 verified current businesses. Sign eligibility requires adequate wall; no invented names. Expand construction-time extraction of named bank, police, fire station, hospital, school, retail/shop/office and other facility tags and search entries. Legacy source pack unchanged; reimport not run.
- Shallow physical window framing, mullions, sills and floor bands on primary facades; fix reversed shutter RGB/UV arguments that caused saturated blue. No surveyed architectural replicas or fabricated signage logos.
- New actual-pack urban-detail regression plus positive/negative fixtures. Prior v0.1.10-alpha engineering PASS (25/25 geometry, 32 corrected source polygons, 1013 coordinate cross-sections, 257 projected mesh/collision probes, max delta 0.000524 m, negative control PASS). New CI pending.
### Open
- Exact road paint/color intervals, remaining intersection/sidewalk alignment and duplicated parallel surface treatment, authentic named facility/parcel acquisition and independent dimensions, street furniture/wires/drainage, measured vegetation, LOD/performance and deployed owner acceptance.

## [0.1.10-alpha] — 2026-11-27
### Implemented; validation pending
- Owner authorized physical repair of persistent Albert Street encroachment. Added 32 exact-ID, exact-raw-ring-guarded provisional ground envelopes for legacy pack r8_c5. Retain source and derived polygons, area fraction and segment indexes. Clip against 5.50 m street centerline halfplanes and 1.35 m mapped sidewalk centerline halfplanes, including 0.25 m reserve. No source coordinate changes, translated buildings or global scale. Independent survey remains open; four derived rings retain less than 50% of mapped area (Blue Bird 34.21%, b_375422001 37.58%, News 7 45.33%, b_525445213 18.25%). Provisional reconstruction, not a survey or exact replica.
- Preliminary local plane test: 3,713 sampled positions across recorded street and sidewalk envelopes, zero inside corrected polygons; not mesh/collision proof. Actual builder now uses same resolved ring for walls/collision/inspector. Stale source ring bypasses overlay with explicit provenance warning. Preserve source height, no speculative eaves, stairs, columns or AC on corrected frontages. Named commercial classification, shallow storefront entrances, low plinth, photo-inspired metal shutters and color; flat roofs use polygon triangulation, explicit nonflat roof remains approximate.
- Albert w_30669714 uses continuous lowered crossing aprons and provisional red pavement material; existing mapped paths retained. Mesh and support share emitted top triangles. No changes to road centerline or width. Extract facade surface helpers into sibling module.
- Added production-geometry regression with actual packaged source, 32 guards, cross-section checks, full road centerline, independent projected mesh/support queries, horizontal collision and raw negative control. Prior raw conflict detection preserved. Flat-ground test is not real DEM or browser acceptance.
### Open
- Independently measured curb/ground wall geometry, large area corrections, actual architecture/roof shapes, utility furniture, remaining citywide geometry, real terrain and owner runtime acceptance. ArcGIS public directory identifies BelizeCityBuildingFootprints and BZBank_DowntownParcels; geometry query inaccessible here. No source imagery copied into game assets. New CI pending.

## [0.1.9-alpha] — 2026-11-27
### Implemented; validation pending
- Owner v0.1.8-alpha recording (36.17 s) confirms persistent Albert Street wall encroachment from Bishop toward Prince, including King Street. HUD endpoints 17.4936,-88.1874 and 17.4921,-88.1877; ~169 m separation, rounded coordinates, not exact path.
- Source audit discovers two mapped concrete sidewalk ways w_1249358023 (east) and w_1249370876 (west), flanking the road. Approximate 1 m samples in recording latitude window: road 57/169 inside source buildings, east path 0/171, west path 113/168. Not a survey or independent external dataset. Trial clip to western outer footway edge would remove over half of some building areas; rejected. Original footprint, collision and road geometry unchanged.
- Targeted facade-clearance policy now protects both positively identified mapped sidewalks from newly generated entrance stairs/canopies/columns as well as carriageway. This does not clear existing overlapping walls. Known source conflict IDs visibly annotated in building inspector provenance. New actual-pack regression tests both paths, exact-ID policy and inspector wiring.
- v0.1.8-alpha engineering and map PASS, 23/23 geometry; actual projected Bishop width 5.47789 m, standing rig 1.79614 m, compressed negative control 2.73894 m. Public SHA remains unverified.
### Open
- Obtain independent georeferenced building and curb evidence. Albert wall positions, complete sidewalk clearance, actual footprint reconciliation and individual facade reconstruction remain OPEN; no global rescale or unsupported demolition. New CI and visual acceptance pending.

## [0.1.8-alpha] — 2026-11-27
### Implemented; validation pending
- Owner 49.57 s third-person recording (v0.1.7-alpha) shows cramped Albert/Bishop corridors, walls intruding into streets and generic facade scale. Actual persisted pack r8_c5 audit: Albert w_30669714 length 555.001 m (independent WGS84 calculation), ~100/568 one-metre plane samples inside eight mapped building footprints; Bishop w_30669495 length 214.885 m, no sampled centreline intersections, min side clearance ~4.24 m. These are source-coordinate estimates, not surveyed curbs.
- Exact legacy Bishop Street w_30669495 provisional carriageway envelope 5.5 m instead of 4 m: constrained by sampled mapped building clearance, reserving the existing 1.15 m sidewalk and 0.25 m margin per side. Preserve original source coordinates, width and newer explicit width/lane evidence. No global scaling.
- Suppress invented longitudinal white edge paint on the two exact legacy Albert Street commercial ways; crosswalks and traffic rules unchanged.
- New corridorScaleAudit.ts and downtown-scale.ts test independent reference lengths, projected source geometry, actual emitted Bishop road width and standing character bounds with negative compression and footprint controls. Raw Albert conflicts remain OPEN, not accepted by diagnostic pass.
### Open
- Georeferenced ground-level wall and curb positions, independent road-source reconciliation for Albert and citywide corridors, exact sidewalks and setbacks, source roof/ground distinction, actual browser and owner acceptance. Bishop width is provisional pending independent curb evidence; no arbitrary building/road coordinate relocation.

## [0.1.7-alpha] — 2026-11-27
### Implemented; validation pending
- Fix stale urban terrain tiles when coarse grid vertices or edge vertices use mapped city hydrology although the tile centre is outside the city. Record actual urban vertex membership at build time at every LOD; prioritize visible stale samples within existing build budget; keep previous geometry until replacement exists.
- Extend urban-engine-continuity regression with cold/rehydrated actual cube-sphere keys at L6 and L9 plus nonurban control; independently inspect emitted grid direction attributes. No thresholds weakened.
- Previous v0.1.6-alpha CI: 22/22 geometry suites, 625 urban probes, 750 foot probes and 150 truck steps PASS; public release identity denied. Aerial GPU/owner acceptance still open.
### Open
- Coarse mesh interpolation, exact land/water boundaries, local ocean mask, distant urban detail, actual browser and owner acceptance. No persisted geography changes.

## [0.1.6-alpha] — 2026-11-27
### Implemented; validation pending
- Owner v0.1.5-alpha 48.1 s free-flight recording: Albert/Albert West/South/Queen street frontage conflicts, sidewalk gaps, inconsistent paint, underwater jagged terrain and extensive apparent urban flooding at 246–391 m ASL. Stationary HUD does not establish a performance stall by itself.
- Use the same mapped urban hydrology and elevation correction at coarse/fine LOD. Keep actual DEM and waterways intact.
- Clip the previously unmasked ocean disc to the detailed local urban patch; distant tiles own sea representation. Refresh stale visible detailed urban tiles under existing build budget, replacing only after new geometry exists.
- Conservative carriageway-clearance-aware entrance steps/canopy columns; preserve building footprints. Suppress provisional opposing centreline on explicit one-way/single-lane roads and exact narrow legacy downtown ways.
- New actual DEM coarse/fine equality and facade/marking policy regressions. Local street photography and aerial sources retained in research.
### Open
- Actual aerial GPU visual acceptance, coarse triangle/interpolation accuracy, residual lowland/water boundary issues, exterior wall/footprint intersections, real sidewalk/paint/building survey, actual player tests, atlas responsiveness and public identity. No claim that all defects are fixed.

## [0.1.5-alpha] — 2026-11-27
### Implemented; validation pending
- Owner recording v0.1.4-alpha (265.63 s): downtown road, canal, building and terrain visual defects remain; actual Princess Margaret Drive running at -0.8 m ASL near rounded 17.5051,-88.1964. Free-flight footage is not physical character collision evidence.
- Grade-following solid median and turf inset with independent exact top support triangles, replacing midpoint boxes and approximate strip collision.
- Covered roadside drains now register exact finite top triangles, not rounded phantom support beyond slab ends. No source drain widened, moved or indiscriminately covered.
- New positive and negative median/drain mesh parity regression and actual-source identity check.
- Local reference research recorded in canonical reconstruction knowledge.
### Open
- Precise Princess Margaret route, actual drain coverage and bank joins, city-wide intersections/building conflicts and visual reconstruction, public identity and owner acceptance. This repair does not establish the cause of the recorded negative elevation.

## [0.1.4-alpha] — 2026-11-27
### Implemented; verification pending
- v0.1.3-alpha real DEM crossing gate failed 105 of 750 sequential foot probes; 150 truck steps completed. One loss of support can cascade into later unreachable surfaces. Do not treat all 105 as independent mesh holes.
- Shared exact endpoint miter for North Front road and bridge carriageway and sidewalk cross-sections, derived from the three immutable source ways.
- Replace trimmed sidewalk spans at the two known bridge approach segments with continuous paved lowered crossing aprons and short curb transitions. Ordinary sidewalk exclusions elsewhere unchanged. Provisional construction geometry, not surveyed driveway accessibility.
- Extract common sidewalk interval/emission module; retain mesh-derived collider triangles and original 750-probe/150-step acceptance gate. Add failure-group and independent spawn/mesh diagnostics and unit fixture for landing contracts.
### Open
- Exact new revision geometry and browser tests, all broader recorded terrain defects, deployment and owner acceptance remain open.

## [0.1.3-alpha] — 2026-11-27
### Implemented; verification pending
- Prefer resident road owner with exact connected bridge endpoints. Actual North Front approach w_30751890 previously owned by bz_r89_c57, which contains neither bridge nor canal, while bz_r89_c58 contains all three connected road ways.
- Preserve source six-decimal node identity rather than merging ~4 m buckets; prevent parallel roads and numerical subdivision endpoints from creating false sidewalk breaks.
- Grade-following bridge parapets and matching endpoint-height barrier records.
- New hard regression using actual persisted DEM, hydrated hydrology, real owner topology, independent mesh rays, contiguous foot-support and six-wheel truck fit across short North Front crossing.
### Open
- The new gate may expose further defects; no complete route, terrain visual or deployed acceptance claimed. All remaining recording issues stay open.

## [0.1.2-alpha] — 2026-11-27
### Implemented; validation pending
- Owner recording at 21:52 visibly confirms v0.1.1-alpha and improved Swing Bridge, but repeated actual swimming/fall-through, terrain depressions, and concrete crossing North Front Street.
- Clip actual retaining-bank footprints against finite road and bridge approaches; keep continuous lower walls submerged; share canal/drain bed ASL with terrain.
- Retained urban channel terrain reaches original ground at the visible waterway boundary, without carving an additional trough beyond it. Natural river bank slopes preserved outside Belize City; source coordinates and widths untouched.
- Lower Haulover Creek seed geometry is suppressed only when its exact detailed source way hydrates.
- Preserve short positive road/sidewalk ribbons; markings follow longitudinal grade.
- New actual-source bank clearance regression, independent mesh rays and terrain profile checks.
### Open
- Full actual-player and six-wheel North Front traversal, precise banks and approach grades, dry land DEM and all terrain discontinuities, full browser smoke and deployment. These are targeted repairs, not complete terrain acceptance.

## [0.1.1-alpha] — 2026-11-27

### Implemented; validation pending
- Visible baked version on title and in-game HUD; release gate rejects mismatch with package, lock and changelog; browser smoke checks title/HUD against release manifest.
- Historic Swing Bridge: integrate exact two mapped side footways into one vehicular bridge assembly, rather than separate 5.35 m-clearance overpasses. Adopt provisional JICA 5.60 m carriageway and 1.54 m walkways; preserve source ways and coordinates. Rail offsets and approach joins remain unverified.
- North Front Street: short mapped bridge emits sidewalks even when endpoint DEM is dry; matched 0.16 m sidewalk step and top triangles. Avoid fake bridge-only junction trim; select nearest qualifying waterway rather than first.
- New actual-source Swing Bridge regression. Existing geometry and browser suites retained.

### Open
- Full North Front actual-player and truck routes, exact canal/road/junction/sidewalk fit, all building and camera issues, browser interaction stalls, public release identity and live smoke. Owner acceptance FAIL from prior recording; no release readiness claim.

## [0.1.0-alpha] — previous unnumbered repair baseline

- Historical baseline through e7d1be4: truck contact-plane, road and sidewalk triangle support, waterway precedence, camera clearance and initial Swing Bridge side structure. Local smoke 22 PASS, 6 FAIL, 1 NOT VERIFIED; live identity denied. Not owner accepted.


## 2026-11-28 — graded masonry sill contact repair (unreleased)
Exact b11255f6 run 46139925247: engineering/knowledge PASS; core 30/0 both, local flight 10/1, deployed flight 11/0, world 10/2 both; deployed identity verified. Local world artifact 15261643065 checkpoints report building_wall barrier chunk bz_r90_c58, foot 1.672 m, base 1.662 m, top 1.812 m. This matches the 150 mm below-floor sill emitted by buildingInteriorShell.ts; historical contact does not prove exclusive obstruction. Capsule clearance 0.14 m falls about 3 mm short on a ~0.143 m final tread. Bound near-tangent tolerance to 5 mm for building_wall barriers <=151 mm; lower sill and closed leaf remain blocking. tests/building-openings.ts adds positive/negative controls. No source/terrain changes. New CI, full-neighborhood DEM traversal and owner acceptance pending; all MS1128/MS02/011701 and global requirements OPEN. Local flight click timeout unresolved.
\n\n### 2026-11-28 — storey planning prerequisite\nEngineering-only BUILD-02 prerequisite: validate explicit sourced floor/ceiling elevations against exterior bounds; reject overlaps and missing provenance. No gameplay/version change.\n
### Uncommitted R49 source acquisition audit and global registration/datum repair
See [complete R49 register](milestone-1-master-repair-register-r49.txt). R47 failed actual GEDTM30 Area source and allowed a conflicting declared datum. `scripts/narco/importRegionalElevation.py` requires explicit reviewed Area cell-centre interpretation, validates embedded dataset/band datum against declared identity, preserves exact native centres and records registration/datum evidence. `src/world/regionalHeightfield.ts` validates new optional fields, keeps historical RHE1 readable; `regionalHeightfieldMosaic.ts` rejects mixed registration/products before alignment and requires tighter alignment than query snap. New offline `tests/regional-heightfield-registration.py`; expanded existing mosaic controls. Independent actual DTM 38880 source nodes, 39686 queries, max 1.311mm encoding error; actual original Copernicus DSM east/north seam 6360 queries and order checks, max 7.779mm. Actual wide raster 42838930 missing cells safely rejected; masked streaming, datum conversion, independent DTM source seams, full native build and runtime not implemented/verified. No production assets or version changed.

### Uncommitted R51 — exact repository recovery and RHE2 fine-grid resolution
- Replaced fixed native-index snap with checked scale-aware axis calculation; mirrored producer admission; fine and collapsed grids tested without changing RHE2 bytes or historical RHE1 schema.
- Recovered exact R37 source and verified R50 full candidate tree. Release/world integrity pass; partial fallback tests and pinned dependency blocker recorded in R51 register. No version, production world asset, remote commit or deployment change.

### Uncommitted R52 — shared native terrain axes and locked dependency recovery
- Replaced duplicate RHE1 reader/mosaic query indexing with shared checked native axis; both encoders use common grid admission. Fine-grid and actual geographical source replays pass without pack format or asset changes.
- Verified 105 locked npm tarballs; local locked-package lint, unit, world, 157 distinct geometry/source suite commands and build pass on Node 22.16.0, not pinned 22.23.5. See R52 register for split-run and lifecycle-script limitations. No version or deployment change.

### Uncommitted R53 — datum tag admission and exact-environment qualification
- Reject conflicting supported vertical datum declarations irrespective of key casing at both dataset and band scope, through the shared native source inspector. Both RHE1 and RHE2 reproduce the old failure and pass the new controls; actual GEDTM30 packs regenerate byte-identically.
- Offline npm installation with lifecycle scripts enabled passes on Node 22.16.0; exact pinned Node 22.23.5 remains unavailable. Local browser probe blocked by environment navigation policy and unavailable WebGL2. No terrain activation, version or deployment change. See R53 register for full validation status.

## Unreleased — R54 exact runtime and bounded native terrain query locality (uncommitted)
- Recover and verify official Node 22.23.5 Linux x64 runtime; install 105 exact locked packages offline with lifecycle scripts enabled, no lockfile changes.
- Add `sampleBatch` to RHE2 reader; separate bounded query-locality planner; preserve existing scalar sampling, masks and cache ownership. Actual 5,018 regional GEDTM30 queries exactly match scalar results, 2,223 missing, 52.5133% fewer range bytes (1,296,302,408 to 615,571,272), four-tile cache payload cap unchanged. New registered regression retains all prior assertions. Research only; no production terrain activation, runtime streaming, datum conversion, commit, release or deployment. See R54 register for exact execution and remaining acceptance gates.

## Unreleased — R55 masked cross-pack native terrain ownership and endpoint roundoff (uncommitted)
- Fix RHE1/RHE2 strict extent rejection at machine-roundoff-equivalent affine endpoints, retaining actual exterior rejection and bounded index uncertainty. Independent actual R54 crop failure witness and 24 endpoint controls.
- Share native lattice placement between RHE1/RHE2 mosaics and nonzero-weight bilinear sampling across both mosaics and masked scalar/batch readers. New RHE2 same-product mosaic with exact duplicate elevation/mask checks, canonical ownership, bounded summed decoded payload and pairwise overlap budget; reject incompatible products/grids.
- Actual source-derived 16-pack trimmed/overlap experiment passes 23,440 queries and reversed ordering, including 1,350 missing. R54 batch parity and I/O results retained. New registered regression. Research-only; no new production authority, survey, browser, deployment or owner acceptance; see R55 register.

## Unreleased — R56 explicit vertical reference and global geoid normalization (uncommitted)
- Preserve reviewed CRS/metre units in both research mosaic interfaces; retain unknown legacy units.
- Add hash-verified native global GTX geoid sampler, strict matching-datum WGS84 ellipsoidal adapter, atomic GTG-to-GTX producer and separate synthetic Python/registered TypeScript controls. Actual EGM96 PROJ numerical agreement and byte-identical native roundtrip verified; real EGM2008 source absent, so no Belize conversion or production wiring. See R56 register.

## Unreleased — R57 stable geoid review and primary raster identity (uncommitted)
- Validate the exact frozen geoid review snapshot, capturing each field once and ignoring unrelated properties. Reproduce and reject changed-datum accessor admission.
- Reject multi-primary-directory GeoTIFFs via shared archive admission for RHE1/RHE2/GTX; retain ordinary internal overviews. Add independent three-producer regression.
- Revalidate scoped terrain/geoid and core checks. Actual EGM2008 remains blocked; no production integration or release.

## Unreleased — R58 authentic EGM2008 complete geoid encoding (uncommitted)
- Preserve the genuine EGM2008 sample colliding with the legacy GTX NoData sentinel via explicit GUG1 format, retaining all source masks and historical GTX rejection.
- Independently verify all 37,333,440 source samples, 11,415 actual original-TIFF PROJ controls and 5,018 regional terrain normalization controls. No production integration or release. See R58 register.

### Uncommitted continuation 59 — authenticated native terrain research reads (2026-12-03 Belize)
- Fix terrain datum adapter snapshot inconsistency (retained surface kind/sample function validated exactly once).
- Add immutable reviewed SHA-256 range manifest, construction producer and bounded async cache/transport lifecycle with deduplication, cancellation, integrity checks and explicit backpressure.
- Share RHE2 layout, native addressing, decoding and locality planning between sync and async readers; reuse bilinear interpolation. Add async scalar/batch tests and independent producer test.
- Actual RHE2 5018 exact parity, 2223 null; async batch 27.3054% fewer bytes than async scalar at four 256 KiB cache chunks; actual GUG1 range checks, not async geoid sampling. Full original EGM2008 native recheck and actual EGM96/EGM2008 historical reference replays pass. Core and seven affected TS suites PASS; full inventory not rerun, no production integration or deployment. See R59 register.

### Uncommitted continuation 60 — range-backed geoid and async normalization (2026-12-03 Belize)
- Abort orphaned authenticated range transport on last cancelled reader; keep real pending accounting until settlement, reject abandoned attachment, discard late results; preserve shared subscriber behavior.
- Share GTX/GUG1 reviewed metadata, native lattice and value decoding across synchronous/asynchronous geoid; authenticate header and pole rows and query only contributing nodes, no whole-grid copy. Share async corner access with RHE2 and source datum admission/signed arithmetic with existing sync adapter.
- Actual EGM2008 global 11,415 controls, EGM96 13,955 and fully asynchronous RHE2/EGM2008 regional 5,018 (2,223 null) PASS. Geoid startup 436,012 bytes, peak observed cached payload 1 MiB. New registered async geoid regression, orphan cancellation controls and historical scoped replays pass. Research-only; no gameplay activation, production assets, commit, release or deployment. See R60 register.

### Uncommitted continuation 61 — exact HTTP and static chunk delivery (2026-12-03 Belize)
- Audit R60 authenticated cancellation and shared geoid/terrain contracts; no reproduced defect within replayed controls. Add strict same-origin 206 transport with deadlines and exact representation validation.
- Address Cloudflare static hosting constraints through separate explicit manifest-addressed bounded 200 objects, shared HTTP body/timeout policy and existing authenticated cache. Add deterministic offline partitioner with complete pack and chunk digest verification and exclusive publication; distinct descriptor identity prevents alternate-partition collisions.
- Actual 2054 objects reconstruct both native pack hashes exactly. Local HTTP 206 and static 200 each pass selected 309 worldwide and 265 regional independent-reference controls. Ten affected registered suites, two Python suites, exact typecheck/units/world/build PASS. Full 164-suite inventory not rerun; no production terrain/asset/hosting change, commit, release or deployment. See R61 register.

### Uncommitted continuation 66 — trusted terrain catalogue and release stage (2026-12-03 Belize)
- Audit R65 frontier and shared streaming contracts; fresh actual 5018-query regional and 11415 global geoid replay preserves previous numerical and I/O results.
- Add immutable externally authenticated research catalogue and explicit selected RHE2/geoid session with common resource budget, native header identity checks and close/rollback. Keep binary/range identity response checks; permit supported Fetch-decoded full manifest JSON only with exact decoded extent and subsequent manifest digest.
- Add exclusive offline static stage construction and full object/pack verification, optional trusted anchor gate in existing release preparation. Actual 2054-object stage, isolated release-preparation checks and full 5018 actual regional HTTP controls PASS. No production public assets, game activation, repository commit, release increment or deployment. See R66 register for precise validation outcomes.

### R68 engineering candidate — physical vertical reference and catalogue extent
- Bind authenticated catalogue byte extent to reusable review selection. Preserve exact H/N/h in reviewed construction candidate, with explicit ellipsoidal projection and same-datum physical arithmetic. Numeric methods retain compatibility and missing coverage. Actual 37,507 source positions retain exact R67 geometry; no live terrain, water, road, building, bridge or collision authority change. See R68 master repair register and tests/physical-vertical-reference.ts. Version retained pending production authority; owner-authorized engineering commit does not constitute deployment or visual acceptance.

### Uncommitted continuation 74 — exact full-span periodic endpoint ownership (2026-12-04 Belize)
- Re-audit R73 against its archived candidate and reproduce one-sided latitude ownership and unchecked duplicate signed-endpoint conflicts in broad native mosaics. Share canonical endpoint ownership and bounded overlap planning between RHE1 and RHE2 readers; authenticated batch keys retain original source identity.
- Check standalone full-span RHE1 duplicate endpoints before publication and RHE2 contributing seam nodes on demand. Add independent full-span, partial-latitude, raw-reader and conflict regression controls. No arbitrary trimmed global periodic chart, nonnested reconciliation, physical terrain authority, permanent asset, release version or deployment change. See R74 register for exact validation and remaining gates.

### Uncommitted continuation 75 — one-cell trimmed periodic mosaic (2026-12-04 Belize)
- Reproduce R74 missing coverage at a valid native closing cell; extend only an integral, broad same-resolution chart that is exactly one native cell short of a full revolution. Alias the first column rather than adding source samples. Preserve original sample bounds, strict phase, missing rows/masks and nonintegral/multi-cell gaps; expose the actual lookup chart in single-tier metadata.
- Extend the existing periodic seam regression with synthetic RHE1 and synchronous/authenticated RHE2 trimmed cases, reverse-order and batch checks, masks and a sparse one-arcsecond chart. No standalone trimmed reader, mixed-source, pole, live authority, version or deployment change. See R75 register for validation and remaining gates.

### Uncommitted continuation 85 — consistent derived observation admission (2026-12-04 Belize)
- Reproduce independent oracle acceptance of negative uncertainty, latitude -91 degrees and reserved `all` region overriding complete statistics. Extract narrow mirrored Python/TypeScript derived reference row contracts; reuse Python validation for reference preparation and raw audit, and TS for native replay. Reject malformed identities, coordinates, quality fields and reserved/duplicate region tags before arithmetic; bound region fanout.
- Preserve conditional reference role, original source coordinates and masks. Add 18 full-audit negatives and 24 TS negative/three positive controls. New uploaded granule manifest is an exact duplicate, not HDF5. No credential retry, physical source admission, world asset, version or deployment change. See complete R85 register for evidence.


### Uncommitted continuation R107 — immutable retirement ownership and failure reporting (2026-12-07 Belize)
- Replace disposal during live Three.js traversal with a snapshot of original owned identities; preserve shared resources, aggregate failures after exhaustive cleanup.
- Preserve ChunkRamCache null/cooldown source failure result when the reporting observer throws. Add two reproduced negative controls and repair fixtures.
- Audit archived source extents for future byte-accounting policy; no hardware budget or geographical source/asset change. See complete R107 register and execution evidence.


### R110 uncommitted engineering continuation (not a new release)
- Owner-approved physical-world-first roadmap executed: national archived road/building conflict census and reproduced West Canal source witness. Road owners receive all ready building footprints for topology and finite road/support exclusion, original centre-owned architecture unchanged. Added cache/signature invalidation and native regression. No L2 geometry, version or dependency changes; surveyed source conflicts and accessibility remain open.

### R111 uncommitted engineering continuation (not a new release)
- Reproduce and correct asymmetric co-resident entrance, footprint and prop clearance. Share exact ready road/building context without duplicating features or changing source dimensions; protect unaffected road-only bundle identity and reject inconsistent road copies before publication. Add production regression in three geographic frames and keep R110 source audit open.
- Archive 411 centreline review pairs and source acquisition findings. No persistent geography, dependency versions, release identity or deployment changed; all formal survey and physical acceptance gates remain open.

### Uncommitted R113 — native binary64 reference and audit coverage
- Owner-authorized native renderer direction; experimental headless C++20 binary64 ray/BVH and packet interface. Legacy game unchanged; no GPU backend, desktop cutover or full precision claim.
- Native lexical/include mapping and NARE metadata/extrema audit strengthened; preserve legacy saturation evidence.


### R127 uncommitted engineering continuation (not a new release)
- Enforce round-to-nearest in native exact-sign orientation; reproduce duplicate-point misclassification under directed rounding; 15 native configurations pass.
- Centralize live continuation state, blockers and next-task order; synchronize current knowledge documents and preserve historical evidence. No version, public asset, lock, branch or deployment change.

### R128 uncommitted engineering continuation (not a release)
- Verify R127 orientation/civil baseline; extend shared native admission to explicit multi-band corridors with exact cross-band connectivity and owner divided-road lane policy. Controlled archived paired-road and global negative/positive fixtures, 18 native configurations PASS. No production assets or deployment changes.
- Refresh canonical continuation, trackers, maps and full master register. Strict precision and actual source/actor/GPU/browser acceptance remain open.

### R129 uncommitted engineering continuation (not a release)
- Audit exact R128 candidate and retain passing corridor/strip contract. Add explicit anchored source admission with bounded internal boundary derivation, independent horizontal/height provenance, per-band chord claims and retained lineage. Seven native suites, 21 configurations PASS; legacy archive census identifies missing source fields. No real-world source accuracy or runtime claim.
- Update canonical handoff, source-readiness tracker, engineering knowledge, maps and full register. Strict precision and production acceptance remain open.

### R130 uncommitted engineering continuation (not a release)
- Repair permissive source census parsing and membership validation; corrected national legacy census unchanged. Recover exact original compact catalogue manifest and inventory 634 retained native roads; original PBF/catalogue Library files located but raw materialization blocked. No new production geometry or gameplay claim.
- Update canonical continuation, source-recovery evidence, active knowledge links, dependency map, open trackers and complete historical repair register. Strict precision remains failed.
