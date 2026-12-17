# 10-99 — Backend and world-engine changelog

Companion to [overall release history](CHANGELOG.md) and [player-visible changelog](CHANGELOG_FRONTEND.md). This ledger includes offline construction, native engine, simulation, persistence, networking and validation changes. Internal improvements do not establish visual or physical acceptance. Staged entries are not deployed.

## [0.1.181-alpha] — 2026-12-17

- R265 reconstructs the lamina with surface-conforming vascular marks, a narrow petiole collar, finer coastal outlines and tapered terminal woody paths. Independent vascular and twig-tip fixtures enter the unit gate.
- Default forest 3,187,016 triangles under the existing 3,200,000 budget. Three instead of four retained shoots per fork; visual density, frame time, fork union and collision still require acceptance. Static exports retain their original geometry.

[Audit](10-99/knowledge/project_engineering_reference/artifacts/r265-leaf-detail.md)

## [0.1.180-alpha] — 2026-12-17

- R264 introduces shared species-specific leaf profiles and twig-relative opposite or alternate nodes, with petioles, curved blades, midribs, lower surfaces and diagnostic features. Integrated the leaf anatomy regression into the unit gate.
- Canopy shoot density was reduced to stay within the forest triangle budget. Fine surface traits remain stylized; fused junctions, visual acceptance and frame-time performance are pending. Static exports retain their original geometry.

[Audit](10-99/knowledge/project_engineering_reference/artifacts/r264-leaf-anatomy.md)

## [0.1.179-alpha] — 2026-12-17

- Tree construction now sweeps each full trunk, main limb, curved root and prop-root fork through shared cross-sections. One radius and frame at each bend replaces separate segment rims.
- Independent woody paths intersect at forks. Fused branching solids, collision and owner close-up acceptance remain open. Previously exported static meshes retain their original vertices.

[Audit](10-99/knowledge/project_engineering_reference/artifacts/r263-woody-paths.md)

## [0.1.178-alpha] — 2026-12-17

- PlantMesh.blade now records actual blade-row offsets across interleaved vein geometry. The production unit gate checks emitted connectivity for eight leaf shapes.
- Topology is verified locally. Hosted rendering, visual fidelity, woody junctions and collision require separate evidence.

[Audit](10-99/knowledge/project_engineering_reference/artifacts/r262-blades.md)

## [0.1.177-alpha] — 2026-12-17 (R259–R261)

- R259–R260 archive a native continuous sweep kernel with shared rings, capped ends, sparse-input rejection and finite-output admission. R261 registers its topology and rejection regression in the standard unit-test gate.
- The sweep is experimental and not wired into the vegetation renderer. Fused trunk/root/branch junctions, collision, visual acceptance and hosted validation remain separate gates.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r261-versioned-build.md)

## [0.1.176-alpha] — 2026-12-16 (R256)

- R256 introduces seeded tree architecture, four coastal profiles, dry and wet habitat checks, selectable forest members and conditional browser-local Earth overlays.
- Habitat and anatomy are procedural approximations. Forest regeneration changes the western shelf. Local placements require matching terrain, have no physical collision and do not publish to other players.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r256.md)

## [0.1.175-alpha] — 2026-12-16 (R255)

- R255 preserves static scene matrices through ObjectLoader, checks finite snapshot data and compares JSON numbers exactly with equivalent signed zeros.
- Static authored transforms use local matrices with automatic updates disabled. Camera controls remain available. Browser visuals, owner acceptance and Earth placement remain unverified.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r255-release.md)

## [0.1.174-alpha] — 2026-12-16 (R254)

- R254 adds native resident-scene JSON serialization, preserving actual displaced vertex buffers, indices, instance matrices and colors, materials, authored transforms and view metadata. Generic raw buffer geometry prevents parametric serialization from losing terrain or rock deformation. No new dependencies or Earth asset changes.
- R253 hosted geometry 264/264 and forest geometry 169 rays passed. Five existing local CPU regressions rerun PASS; new actual Three.js snapshot round-trip registered for hosted validation. Static solid snapshot excludes editor helpers and does not guarantee pixel-identical rendering across renderers; unsupported textured/animated assets reject explicitly. GLB fidelity, arbitrary external scene import, physical traversal and Earth publication remain separate gates.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r254-export-fidelity.md)

## [0.1.173-alpha] — 2026-12-16 (R253)

- R253 registers the reviewed one-acre procedural forest generator with deterministic seeded layout, bounded recipe admission, native terrain/vegetation/detail mesh assembly and resource ownership. Generated scenes persist through existing workspace revisions and share static export geometry. No real Earth placement or permanent world asset mutation.
- Local exact recipe/layout/model and five CPU regression suites passed. Actual Three.js geometry suite and hosted build pending at commit; WebGL, GLB round-trip, instance color fidelity, animation, LOD, physical collision and Earth placement not accepted. Forest is fictional; one generated environment per workspace; no arbitrary code execution or authenticated server publication.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r253-forest.md) · [Asset generation FAQ](10-99/knowledge/project_engineering_reference/artifacts/pocket-asset-generation-faq.md)

## [0.1.172-alpha] — 2026-12-16 (R250–R252)

- R250–R252 restore strict stylesheet admission, preserve workspace precision, replace creative localStorage writes with native IndexedDB transactions and non-destructive migration, and reconcile viewport resources by object identity. No permanent Earth asset changes.
- Scoped strict TypeScript and four CPU regression suites passed; native IndexedDB browser smoke blocked by managed browser policy. Full hosted build, runtime GLB/WebGL and owner acceptance remain separate gates. Browser-local data is not durable server storage or authenticated Earth publication; previous terrain acceptance remains open.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r252-pocket-release.md)

## [0.1.171-alpha] — 2026-12-16 (R249)

- R249 adds a validated local metric workspace schema, revisioned browser-local saves, immutable local asset-library snapshots, portable JSON and GLB export without modifying Earth construction.
- Full integrated and browser validation pending. Local sandbox is not authenticated admin publication; Earth placement, collision/physics simulation, arbitrary mesh editing and durable server storage remain planned. R248 terrain acceptance remains open.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r249-pocket-dimension.md)

## [0.1.170-alpha] — 2026-12-16 (R248)

- R248 introduces finite-ring intersection discovery and shared-edge partitioning before the existing terrain label transition pass; real channel footprint corners use the original construction metric rather than approximate tangent rotation.
- Exact isolated topology modules passed strict TypeScript and 63 synthetic configurations (478 emitted faces) plus shared-edge and invalid/remote controls. Integrated grade, archived river projection, production build, performance and owner acceptance pending. This is not yet a full constrained interior triangulator or a survey. No added concealment assets.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r248-breakline-audit.md)

## [0.1.169-alpha] — 2026-12-16 (R247)

- R247 narrows finite-feature terrain edge brackets from 53.6 mm to 2 mm, excludes adjacent same-way exterior excavation at surviving dry contacts, and reconciles compatible river water, bed and retaining joint sections. Waterway diagnostics follow actual visible owned wet ribbons.
- 3960 isolated bracket cases plus one invalid control passed; registered two-sided mesh rays and emitted river seam/overlay tests await hosted execution. Exact constrained triangulation, independent cross-way intersections, raster ocean boundaries, building/ground seams, wet collision parity and owner acceptance remain open. No new concealment assets or surveyed precision claim.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r247-surface-precision-audit.md)

## [0.1.168-alpha] — 2026-12-16 (R246)

- R246 separates surviving retaining-bank land contact from the ocean mask. The finite contact suppresses its own exterior bed fade and supplies a distinct dry terrain refinement label; wet overlaps and crossing openings retain their existing ownership.
- Exact isolated dimension-policy modules passed 1008 local checks. New full-mesh landward grade regression, complete hosted build, visual acceptance and wet collision parity remain pending; no additional concealment assets or survey claim.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r246-bank-contact-audit.md)

## [0.1.167-alpha] — 2026-12-16 (R243–R245)

- R243–R245 restore publication and rollback tests with the production mask. The shared terrain sampler now preserves deeper source elevations under raised banks and fades that constraint across the existing 0.8 m transition.
- Synthetic terrain checks do not establish surveyed depths, wet collision parity, deployment or owner acceptance.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r245-audit.md)

## [0.1.166-alpha] — 2026-12-16 (R242)

- R242 replaces destructive channel terrain masking with finite downward bed constraints on the continuous terrain mesh. Retained foundations grade to adjoining deeper waterway beds without reintroducing transverse barriers.
- Exact scoped scalar modules passed 1661 local cases. Registered ground-only mesh, foundation and shader regressions, complete build, deployed runtime and owner acceptance are pending. Bed depths and local taper dimensions remain provisional.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r242-terrain-integrity-audit.md)

## [0.1.165-alpha] — 2026-12-16 (R240–R241)

- R240–R241 recover finite canal lining and introduce a shared local wet-boundary plan for coastal structures, channel banks and tidal terrain-mask admission.
- Scoped geometry algorithm and raw outlet fixtures passed; full integration, hosted validation, underwater views, performance and owner acceptance remain open. Provisional widths and bed elevations are not surveys.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r241-waterway-junction-audit.md)

## [0.1.164-alpha] — 2026-12-15 (R238–R239)

- R238–R239 share a native linear distance field across channel cutouts and terrain support. Blocked character motion now checks tangent travel against active colliders.
- Tight corners and openings below texture resolution remain approximate. Full route and owner acceptance remain open.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r239-audit.md)

## [0.1.163-alpha] — 2026-12-15 (R235–R237)

- R235–R237 use constructed canal grades, refine finite boundaries between equal terrain labels and blend overlapping dry bank transitions. Parallel canal wall clearance now uses pavement width independently of railing evidence.
- Bank transitions use a provisional 2 m falloff. Subcell coverage, true wall placement, GPU performance and owner acceptance remain open.

[Engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r237-audit.md)

## [0.1.162-alpha] — 2026-12-15 (R234)

- R234 separates local masked canal terrain vertices from the source excavation; ordinary elevation and physical water/bed queries are unchanged. Base and refinement probes use the same immutable chart.
- Scoped numeric fixture passed. Full integration, browser/GPU, collision acceptance, terrain deformation, road gaps, parcel geometry and performance remain open.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r234-audit.md)

## [0.1.161-alpha] — 2026-12-15 (R233)

- R233 shares bounded bend sections across canal walls, coping, rails and terrain cutouts. Ground-level canals use vertex bank grades.
- Visual confirmation pending. Road openings, narrow walls, terminal contours and building clearances remain under review.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r233-audit.md)

## [0.1.160-alpha] — 2026-12-15 (R232)

- R232 uses independent transverse bridge spans to constrain unmeasured canal widths across native packs. Detailed and overview hydrology share the estimated profile.
- Engineering estimates only. Bank ends, property boundaries, building support and road conflicts remain under review.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r232-audit.md)

## [0.1.159-alpha] — 2026-12-15 (R231)

- R231 derives canal footbridge grades from connected pedestrian paths and preserves separate highway and river profiles. Compatible open channel bends share water and bed endpoints.
- Engineering candidate. Player traversal, bank walls, canal ends, parcel alignment and overseas terrain remain open.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r231-audit.md)

## [0.1.158-alpha] — 2026-12-15 (R228–R230)

- R228 and R229 validate the current mapped water footprint before publishing terrain cutouts during warmup and active rendering.
- R230 clips same-grade pavement and junction fill against vehicle decks. Ground paths respect building footprints. Mesh, paint and collision use the surviving surfaces.
- Engineering candidate. Parcel dimensions, canal bank support, complete street traversal and player acceptance remain open.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r230-audit.md)

## [0.1.157-alpha] — 2026-12-15 (R224–R227)

- R224–R226 correct polar ocean topology, share mapped marine material and finite tangent clipping, and retain the same terrain-anchored geometry above and below the water surface.
- R227 verifies the exact R223 tree and pinned Three.js packages, exercises the actual stock material shader hooks and adds an isolated WebGL readback fixture.
- Pinned Three.js CPU material and lifecycle, scoped typecheck, terrain palette, free-flight stage, scene presentation and packaged world checks passed. Full application validation and build need the hosted locked dependency graph; local WebGL context creation failed. No verified visual or FPS improvement.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r227-release-audit.md)

## [0.1.156-alpha] — 2026-12-15 (R221–R223)

- R221 scopes saved door poses to their owning chunk and checks duplicate leaf identities before attaching reconstructed architecture.
- R222 resolves competing coastline sources, refines mixed terrain triangles for both rendering and collision, and rebuilds five architecture packets with v2 cache keys.
- CPU checks matched 680 shoreline observations at two resolutions. The largest remaining measured offset was 1.068 m. Narrow channels, distant transitions, frame time and visual acceptance remain open.

[Release audit](10-99/knowledge/project_engineering_reference/artifacts/r223-release-audit.md)

## [0.1.155-alpha] — 2026-12-14 (R218–R220)

- R218 shares the physical collision record contract across architecture worker admission, cache checksum generation and persistent reads; R219 rejects invalid door, sign and inspection metadata using one shared validator.
- R220 rejects duplicate door pose IDs across incoming and retained architecture packets before atomic worker-batch admission. Valid historical checksum layout and the existing reconstruction fallback are unchanged.
- Fresh scoped checks passed 549 assertions and 200,000 angular comparisons, with strict scoped TypeScript using isolated adapters. Full pinned application, real historical archive integration, geometry, production build and browser/GPU/player validation were not run locally; the mandatory hosted pipeline is unchanged.
- No geographical asset or dependency change, no verified entry-time, FPS or visual gain. Synchronous fallback ownership, physical reconstruction and owner acceptance remain open. R217 is the last independently verified deployed baseline at preparation.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r220-release-audit.md).

## [0.1.154-alpha] — 2026-12-14 (R215–R217)

- R215–R216 enforce exact structural packet admission for workers and persistent checksums, preserving valid historical digest ordering and the native per-owner rebuild path.
- R217 rejects nonfinite Float32 mesh attributes at both admission boundaries and rechecks the absolute worker deadline after validation; no coordinate or source mutation.
- Fresh scoped regressions passed 200,000 angular comparisons, 10 explicit boundary controls, 28 seam checks, 46 deadline checks, 80 owner checks, 61 shape checks, 69 cache checks and 27 finite-attribute checks; scoped strict TypeScript passed with test adapters. Full pinned application, production build and actual browser/GPU/IndexedDB gameplay were not executed locally; mandatory hosted validation remains unchanged.
- No verified loading-time, FPS or visual improvement; semantic record validation, under-60-second entry, physical accuracy and owner acceptance remain open. R214 is the last independently confirmed hosted release at preparation.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r217-release-audit.md).

## [0.1.153-alpha] — 2026-12-14 (R212–R214)

- R212 uses periodic longitude separation for the shared architecture overlap guard. R213 enforces the existing absolute monotonic worker deadline and retires superseded destination tickets before cancellation or claim.
- R214 admits only complete requested occupied-owner batches before changing the architecture plan; incomplete or misrouted responses fall back without overwriting retained packets.
- Scoped replay passed 200,000 angular comparisons, 10 boundary controls, 26 seam and 40 deadline/lifecycle assertions, 65 owner-admission assertions, and strict TypeScript with test adapters. Full pinned local validation and actual worker/mesh/GPU gameplay were not run; the unchanged hosted build gate remains mandatory.
- No verified loading-time, FPS or visual improvement. Live entry under 60 seconds, geographical authority, strict numerical precision and owner acceptance remain open. R211 is the last independently confirmed hosted release at preparation.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r214-release-audit.md).

## [0.1.152-alpha] — 2026-12-14 (R209–R211)

- R209–R211 move building construction to a worker and reuse verified geometry and collision records from project archives or IndexedDB. Nearby terrain samples reuse conservative water and coastline candidate lists.
- Initial static packets cover one measured Belize City context. Other selections can build on demand. Projection, roads and collision indexing still cost main-thread time. Live entry under 60 seconds remains unverified.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r211-release-audit.md).

## [0.1.151-alpha] — 2026-12-14 (R206–R208)

- R206 removes temporary corner arrays and a closure from oriented box construction while retaining five exposed faces.
- R207 derives sloped disk normals from the emitted fan triangles. R208 computes a separate normal per quad triangle and isolates collapsed faces.
- Triangle positions, UVs, asset versions and collision rules are unchanged. Player-visible quality, loading time and frame rate still require independent smoke testing.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r208-release-audit.md).

## [0.1.150-alpha] — 2026-12-14 (R203–R205)

- R203: reject contradictory spawn diagnostic event, phase and reason combinations; preserve the raw console artifacts and distinguish evidence from player admission.
- R204: replace string spatial cell keys and per-query deduplication sets with numeric rows and exact canonical cell ownership in the shared building-clearance index.
- R205: cap derived cell work per ring, per index and per query; oversized finite footprints and broad queries retain exact polygon scan fallback. Iterate vertex bounds without spread and reject invalid coordinates. No physical geometry is removed.
- Recovered R204 17/17 and embedded R203 7/7 checksums; fresh 11 diagnostic tests, 90 transition controls, 50,646 synthetic clearance comparisons and 310 additional bounded-index controls passed. Scoped strict TypeScript passed with exact distance excerpt and structural type adapter. No full local pinned application, production build, or interactive browser/GPU validation.
- 241 geometry/source suites registered; unchanged Cloudflare full predeployment gate mandatory. Exact archive query replay is not full scene or collision validation. No permanent asset or dependency version changes. Strict precision, geographical authority, full dependency mapping and owner acceptance remain open.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r205-release-audit.md).

## [0.1.149-alpha] — 2026-12-14 (R200–R202)

- R200: partition complete CPU chunk construction into 15 bounded subphases without changing physical construction order, aggregate timing or ordinary-frame profiler allocation.
- R201: share strict JSON admission across both browser diagnostic streams; reject duplicate decoded keys, non-JSON constants, inconsistent partial timing and impossible successful zero-build reports.
- R202: reduce exact elevation-cache allocation by storing singleton latitude rows directly and promoting only for distinct longitudes. Preserve the exact coordinate key, LRU order, capacity, invalidation and source-evaluation contracts.
- Authenticated exact R199 Git tree and pinned Three/BVH tarballs, reconstructed exact cumulative source. Ten targeted real CPU geometry/engine suites, 69,345 LRU oracle checks plus 10 adaptive controls, 275,000 trace operations, Python diagnostics and packaged-world 5,382 records passed; scoped strict TypeScript passed. Two complete timing pairs; an additional pair did not finish. No full local application typecheck, all-suite pinned run, production build or browser execution.
- Local TypeScript 5.8.3 execution adapter replaces unavailable pinned tsx only for scoped validation; unchanged hosted validation chain required before deployment. Strict precision, geographical authority, full dependency mapping and owner acceptance remain open. No permanent world asset or dependency-version changes.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r202-release-audit.md).

## [0.1.148-alpha] — 2026-12-14 (R197–R199)

- R197: add bounded CPU construction phase profiling to destination preparation, with separate browser diagnostics and no change to physical publication or actor admission rules.
- R197–R198: reuse the existing local-frame building-only prop clearance index for resident physical occupancy, preserve native ground as a separate predicate, and reconcile both exact unpublished source lineages without discarding their tests or evidence.
- R199: reject incomplete returned chunk-count reports in the shared browser diagnostics parser; preserve valid partial failure reports, zero-ready and all-retained returns. Fresh four negative controls and 40,000 enumerated count states passed.
- Fresh exact profiler 20,000 transitions and scoped strict TypeScript passed. Fresh Python diagnostics: six distinct test methods passed (ten discovery executions including duplicated imported methods); 40,000 count-state controls passed. Historical 240/240 geometry applies only to the profiling lineage; merged pinned application, geometry, production build and browser remain unverified.
- Full local exact checkout and pinned dependencies remain inaccessible. Source release uses the unchanged hosted validation gate before deployment, not a waiver of that gate. Strict precision, geographical authority, complete dependency mapping and owner acceptance remain open. No permanent asset or dependency-version changes.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r199-release-audit.md).

## [0.1.147-alpha] — 2026-12-12 (R194–R196)

- R194: replace per-sample decimal-string dependency keys with exact adaptive numeric rows and ordered snapshots; retain original bounds, overflow, signed-zero, consistency and invalidation behavior.
- R195: retain local and shared construction context as three exact serialized strings rather than repeatedly nesting and escaping the complete neighborhood. Preserve every existing physical dependency and access-road scope; no hashes or approximate equality.
- R196: centralize production signature assembly and extend the independent legacy-equality regression to actual source records, road ownership and elevation sample order. An omitted shared-road component is rejected by the new regression; recover and reconcile interrupted R195 evidence.
- Fresh R194 275,000 reference operations; R195 117,992 exact string equality comparisons; R196 1,024 actual signature comparisons and 32 local-field/sampler-order controls passed. Intentional omission of road context fails, restored exact source passes. Scoped source checks only; full R196 pinned application, 239-suite hosted geometry and browser/GPU validation outstanding at source publication.
- Full local pinned archive/dependencies unavailable. Unchanged hosted build gates required before deployment. Strict precision, geographical authority, civil realism, whole-entry measurement and full semantic/runtime mapping remain open. No permanent world asset or dependency-version changes.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r196-release-audit.md).

## [0.1.146-alpha] — 2026-12-12 (R191–R193)

- R191: replace prototype-only terrain regression fixtures with constructed lifecycle owners; retain original physical and shader assertions. Replace decimal-string construction memo lookup with an exact bounded numeric-coordinate LRU.
- R192: conservatively reject out-of-range finite hydrology chords before full projection; preserve exact distance, side, interpolation, width-aware eligibility and source precedence.
- R193: independently compare both bounded and unbounded metrics with the frozen R190 projection; a reversed-side mutation passes the prior self-comparison but fails the repaired regression. Reconcile the engineering archive, dependency map and release ledgers.
- R190 hosted build failed 233/235 geometry suites (two constructor-bypassing terrain fixtures); R191 historical pinned Three/BVH scoped repairs passed. R193 fresh 69,345 LRU controls and 618,730 metric comparisons passed using native TypeScript transform and archived geodesy excerpts. Scoped strict source checks passed.
- Full local pinned source archive and dependencies inaccessible; unchanged hosted application/typecheck/unit/world/237-suite geometry/build gates must pass before deployment. Browser/GPU and owner acceptance separate. Strict precision, geographical authority, civil realism and semantic mapping remain open. No permanent world asset or dependency version change.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r193-release-audit.md).

## [0.1.145-alpha] — 2026-12-11 (R188–R190)

- R188: enforce exclusive planetary terrain lifecycle ownership through streaming, cleanup and terminal disposal; retain complete ready coverage while deferring optional entry refinement.
- R189: reconcile terrain scene membership around throwing attachment/removal callbacks, initialize transforms before notifications, and defer optional verified bootstrap mirrors until runtime readiness.
- R190: use the shared corrected physical DEM projection without redundant global coastline-distance and presentation noise; keep exact construction samples in a bounded least-recently-used memo. Add exact parity regression and archived entry CPU benchmark.
- Exact R187 tree and Three.js 0.186.1 authenticated. Seven reconciled targeted suites and 2,062 exact terrain height/stage parity probes passed; retained physical terrain and construction checks passed. Local pinned full application/production build unavailable; hosted full validation remains a separate gate.
- Strict precision, source authority, detailed civil reconstruction, full static semantic/runtime mapping and owner acceptance remain open. No dependency version or persistent world asset change.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r190-entry-performance-audit.md).

## [0.1.144-alpha] — 2026-12-11 (R185–R187)

- R185: retain the six root faces and frame-protected terrain while allowing dormant level 1–3 tiles to yield slots when no safe detail victim exists.
- R186: publish replacement cache and mesh ownership before obsolete geometry retirement; propagate disposal failures without orphaning logical buffer leases.
- R187: detach cache ownership before full cleanup, attempt every retirement, preserve single or aggregate errors, reject cleanup reentry and retire the material even when tile retirement fails.
- Exact uploaded R184 source tree and pinned Three.js 0.186.1 authenticated; actual CPU terrain admission, disposal faults, 280-frame route, tile buffer and topology tests passed. Full pinned application build, hosted validation, browser/GPU and owner acceptance are separate gates.
- Strict precision, measured DEM/bathymetry/landcover, source-constrained coastlines, seams, collision and historical civil defects remain open. No permanent world assets or dependency versions changed.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r187-release-audit.md).

## [0.1.143-alpha] — 2026-12-11 (R182–R184)

- R182: replace abrupt rectangular provisional humidity regions with continuous bounded climate envelopes and blend terrestrial albedo across legacy classification boundaries. Discrete biome labels and vegetation density retain their prior rules at fixed climate inputs.
- R183: resolve ambiguous wet/dry terrain-grid diagonals using the shared physical center classification; retain vertex coordinates, source heights, skirts, fixed buffer layout and collision authority.
- R184 fresh exact scoped tests: climate 36,744/36,744; topology 607/607; isolated strict source typecheck passed. Full pinned application and actual Three.js mesh test are required in the hosted build; GPU and owner acceptance remain unverified.
- Measured global DEM/bathymetry/landcover, source-constrained coastlines, LOD seams, streaming performance, historical civil defects and strict precision remain open. No permanent world data or dependency change.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r184-release-audit.md).

## [0.1.142-alpha] — 2026-12-11 (R179–R181)

- R179: preserve binary64 longitude and near-pole precision in the archived Natural Earth land-mask query; prioritize nearby edge buckets without changing the stored coastline.
- R180: replace the altitude/distance-only terrain refinement policy with framebuffer-aware projected grid spacing. Retain atomic coverage, existing tile grid and memory budgets.
- R181: retain the last valid viewport height during transient zero-height canvas states; reject malformed dimensions. No new external dependency or persistent terrain modification.
- Fresh local R179 numerical controls 1218/1218, R180 baseline 61/61 and R181 expanded terrain controls 69/69 passed; coverage regression and isolated strict TypeScript checks passed. Full pinned application, hosted build and browser/GPU acceptance remain separate gates.
- Regular-grid coastline loss, DEM seams, measured global elevations, bathymetry, land cover, high-speed swept collision, streaming timeouts and strict precision remain open. The legacy browser reference is not a completed native engine.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r181-release-audit.md).

## [0.1.141-alpha] — 2026-12-11 (R178)

- R178: replace hand-authored global land polygons and coastline perturbation with archived Natural Earth 5.1.1 1:10m source coordinates, native binary64 indexed land/water queries, deterministic offline reconstruction and project-owned generated payload. Preserve detailed Belize DEM/hydrology precedence.
- R178: remove the procedural orbital texture baker and satellite-style albedo/normal/specular/night overrides. Render streamed WGS84 terrain geometry using sampled vertex colors and geometry normals; retain local water handoff and physical patch cutout.
- R178: separate physical camera projection from detached inspection, remove high-speed chase lag, release forced street-chunk residency for airborne actors at 18 km clearance, and preserve actor focus and descending re-admission.
- R177 hosted build passed 219/219 geometry suites and deployed v0.1.140-alpha. R178 fresh local exact-source flight 40/40 and camera policy 23/23 passed; independent source-index parity 317/317 passed. Full hosted release, generated archive reproducibility, shader execution, actor frustum and user smoke must pass separately.
- Global measured relief/bathymetry, narrow inland waterways, coarse mesh shoreline interpolation, high-speed swept collision, streaming timeouts and strict numeric precision remain open. Provisional fallback elevations are explicitly classified as synthetic.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r178-orbit-audit.md).

## [0.1.140-alpha] — 2026-12-11 (R176–R177)

- R176: reject wall rings outside their collision envelope before index allocation, retaining conservative bounds and separately indexed roof eaves.
- R177: local-clearance adaptive playable character flight, bounded descent and lateral velocity reset on flight exit; preserve existing WGS84 and collision integration.
- Retain R176 regression controls and add flight-policy, actual controller and registry transaction tests.
- R176 scoped 62/62 and R177 altitude policy 40/40 passed locally. Full pinned application, integrated actor and registry fixtures, world integrity and production build must pass hosted validation; owner acceptance separate.
- Strict physical precision, high-speed swept collision, streaming performance, source qualification and world reconstruction remain open; no permanent world asset changes.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r177-player-flight-audit.md).

## [0.1.139-alpha] — 2026-12-11 (R171–R175)

- R171–R172: shared direct and analytic physical-query admission rejects invalid coordinates, heights, intervals, metric scales and used geometry operands before returning a hit or miss.
- R173–R174: validate detached collider bundles and bound cell enumeration; publish independent immutable collision snapshots with authenticated preparation and typed read-only query views. Rejected replacements preserve previous physical support.
- R175: recover exact application/native/build inputs and all locked dependencies, reconcile stale recovery files, and synchronize release metadata and engineering continuity.
- Exact source application typecheck, unit tests, production build and packaged-world integrity passed. Full geometry/native evidence is recorded in the R175 engineering audit; hosted release identity and interactive owner acceptance are separate.
- Strict planetary precision, source qualification, geometry envelope consistency, query-radius coverage, snapshot performance and real-world visual acceptance remain open.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r175-release-audit.md).

## [0.1.138-alpha] — 2026-12-11 (R166–R170)

- R166–R167: shared native terminal stream admission rejects failed reads and trailing bytes while accepting clean EOF with caller-enabled exceptions; structural, authenticated, scene and terrain readers retain exact wire formats.
- R166–R169: global physical support eligibility before reduction, finite ordered vertical intervals, and canonical coordinate, height and radius admission at public collision-query boundaries. Preserve valid reach, spawn and signed-height semantics.
- Fresh scoped browser-source regressions (1,247 admission and 378 layered checks, six adjacent suites), supplemental strict TypeScript and six optimized native runners passed. Full pinned application and hosted build must be verified separately.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r170-release-audit.md).

## [0.1.137-alpha] — 2026-12-10 (R161–R165)

- R161–R162: shared native stream capacity admission eliminates speculative header-driven allocation; structural, authenticated, terrain and scene readers preserve exact format and role contracts.
- R163–R164: resumable content-addressed locked npm recovery and verified portable partial transfers, no new dependencies. R165 re-audit and cumulative publication. Seven actual payloads recovered, 98 missing locally; hosted application gate separate.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r165-release-audit.md).

## [0.1.136-alpha] — 2026-12-10 (R156–R160)

- Native L3 residency preflight before borrowed copies or moved ownership; bounded oversized rejection and immutable snapshot rollback. Knowledge Base path migration and source provenance admission repaired; full native optimized and source-registry regressions pass. No new runtime dependencies or permanent assets.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r160-release-audit.md).

## [0.1.135-alpha] — 2026-12-10 (R153–R155)

- Primary engineering deployment, disabled preview/version URLs, explicit Wrangler config, and repository homepage synchronization; preserve all build validation. No new runtime engine or dependency changes.
- [Release audit](10-99/knowledge/project_engineering_reference/artifacts/r155-publication-audit.md).

## [0.1.134-alpha] — 2026-12-10 (R151–R152)

- Shared canonical release heading parser, strict UTF-8, duplicate detection and fenced-example handling; fresh scoped regressions pass. Stable README and knowledge-base handoff; no dependency, simulation or world asset changes. [Audit](10-99/knowledge/project_engineering_reference/artifacts/r152-release-audit.md).

## [0.1.133-alpha] — 2026-12-10 (R145–R150)

- **R150:** require current version and date parity across all three ledgers; stale ledger rejection and final release audit.

- **R149:** global bounded source archive hash-only verification; eliminate whole-file verification and final-path stat/reopen race; register regression and repair fixture dependency closure. [Audit](10-99/knowledge/project_engineering_reference/artifacts/r149-source-archive-audit.md).

- **R148:** Validate canonical JSON, strict UTF-8, release identity, and the retained release history floor. No world data or dependency change.

- **R145 — catalogue file admission:** pin root, path, extent and digest; validate regular-file descriptors at open, bound reads and close on failure or cancellation. Repair stale PBF race fixture to require observed replacement. No package dependency changes. [Audit](10-99/knowledge/project_engineering_reference/artifacts/r145-file-admission-audit.md).
- **R146 — manifest bootstrap:** replace unrestricted manifest read with bounded descriptor admission and matching exclusive writer; schema-1 metadata limit 1 MiB. Recover complete source tree and locked dependency archive; complete synthetic PBF integration and 210 geometry regressions pass. [Audit](10-99/knowledge/project_engineering_reference/artifacts/r146-manifest-admission-audit.md).
- **R147 — construction identity:** require independently retained manifest SHA-256 in the construction adapter and `--native-source-catalogue-sha256=<digest>` alongside `--native-source-catalogue=<root>`. Reject absent, invalid or mismatching pins before artifact IO; diagnostic validation without a pin remains untrusted. Import CLI emits the observed, validated manifest identity for separate retention. No signing/provider-authentication claim. [Audit](10-99/knowledge/project_engineering_reference/artifacts/r147-catalogue-pin-audit.md).
- Preserve complete registers, actual regression evidence and bidirectional static map; formal physical-world acceptance unchanged.

## [0.1.132-alpha] — 2026-12-08 (R143–R144)

- Pin expected file path, extent and SHA-256 at invocation rather than dereferencing caller-owned mutable metadata after suspension. Canonical rows use the same consumed bytes. No dependency or permanent asset changes. Cloudflare exact engineering build success verified in R146. [Published audit](10-99/knowledge/project_engineering_reference/artifacts/r144-commit-audit.md).

Earlier backend history remains in [CHANGELOG.md](CHANGELOG.md); this specialized ledger begins with the verified R144 baseline. Do not invent retroactive release evidence.
