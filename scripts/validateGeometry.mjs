/**
 * R248 registers native breakline topology and archived Swing Bridge river projection. See r248-breakline-audit.md.
 * R247 registers finite transition precision and waterway surface seam parity. See r247-surface-precision-audit.md.
 * R246 registers retained-bank-terrain.ts, including measured landward grade rays. See r246-bank-contact-audit.md.
 * R242 runs tests/continuous-channel-terrain.ts for ground-only coverage, depth and foundation contacts. See r242-terrain-integrity-audit.md.
 * R240/R241 register recovered canal-bank-cut-face.ts and waterway-junction-openings.ts. See r241-waterway-junction-audit.md.
 * R239 registers tests/canal-edge-continuity.ts. See r239-audit.md.
 * R238 registers tests/character-barrier-slide.ts for checked tangent steps. See r238-audit.md.
 * R237 runs tests/bank-transition-overlap.ts for dry grade continuity and mesh support. See r237-audit.md.
 * R236 registers tests/terrain-feature-refinement.ts. See r236-audit.md.
 * R235 registers tests/canal-terrain-grade.ts. See r235-audit.md.
 * R234 registers tests/canal-terrain-cutout.ts. See r234-audit.md.
 * R233 registers tests/canal-bank-seams.ts. See r233-audit.md.
 * R232 registers tests/canal-constraints.ts. See r232-audit.md.
 * R231 adds tests/canal-footbridge.ts and tests/channel-ribbon-joins.ts. See r231-audit.md.
 * scripts/validateGeometry.mjs — Registers tests/architecture-stream.ts and tests/hydrology-candidate-window.ts.
 * Implemented R211. See tests/architecture-stream.ts, r211-map.md, r211-release-audit.md and CHANGELOG.md.
 * File: scripts/validateGeometry.mjs — R211 CPU validation entry.
 * Invoked by package.json test:geometry. Owns process status only, no runtime
 * state or units. Sequential child processes via node:child_process and tsx.
 * Nonzero exits accumulate and fail the run. See CHANGELOG.md and
 * r208-release-audit.md. Registers tests/mesh-quad-normal-parity.ts.
 * Purpose: execute every geometry and source regression and preserve failure evidence.
 * R207 registers mesh-disk-normal-parity.ts; sloped fan geometric normals and exact position/UV parity.
 * R206 registers mesh-box-buffer-parity.ts; exact oriented-box append and physical face controls.
 * R204 registers prop-building-clearance-index.ts; exact cell ownership and extreme query controls.
 * R190 registers terrain-physical-projection.ts; exact shared height/stage parity.
 * R197 registers chunk-construction-profile.ts; deterministic bounded phase timing.
 * R195 registers resident-asset-signature.ts; exact split-context equality.
 * R194 registers construction-elevation-trace.ts; frozen trace snapshot parity.
 * R192 registers hydrology-metric-bounds.ts; conservative rejection parity.
 * R191 registers construction-coordinate-lru.ts; exact numeric pair recency and bounds.
 * R189 reconciles both staged workstreams; registers terrain-mutation-gate.ts,
 * scene-membership-publication.ts and terrain-scene-membership.ts.
 * R189 registers bootstrap-mirror-readiness.ts (verified runtime readiness before optional writes).
 * R188 registers terrain-entry-warmup.ts (ready coverage before optional detail).
 * R187 registers terrain-cache-cleanup.ts (actual full retirement fault controls).
 * R186 registers terrain-tile-publication.ts; retains R185 mesh admission controls.
 * R185 registers terrain-resident-victim.ts and terrain-cache-coarse-reclamation.ts.
 * R149 registers tests/source-archive-admission.mjs for bounded L1 byte verification.
 * R133 registers tests/catalogue-json.mjs for canonical source parsing.
 * R78 registers terrain-polar-bulk.ts (bounded full native pack polar rows).
 * R77 registers terrain-polar-ownership.ts (exact physical pole ownership).
 * R74 registers terrain-periodic-seam.ts (coincident full-span endpoint ownership).
 * R73 registers terrain-mixed-resolution.ts (explicit nested resolution tiers).
 * R72 registers terrain-antimeridian-mosaic.ts (bounded regional signed-longitude seam).
 * R68 registers physical-vertical-reference.ts (datum-aware construction records and relative height).
 * R67 registers player-terrain-patch-review.ts (exact player micro-grid candidate and lifecycle).
 * R66 registers terrain-asset-catalogue.ts (trusted static release and session).
 * R61 registers http-terrain-range.ts and http-terrain-chunks.ts (ephemeral loopback HTTP, no external providers).
 * R62 registers terrain-streaming-budget.ts (shared multi-pack resource accounting).
 * File: scripts/validateGeometry.mjs; engineering regression orchestration.
 * Responsibility: execute all registered tests, never alter test results or production assets.
 * Non-responsibilities: geometry, collision, survey and visual acceptance.
 * Depends on: node:child_process, tsx, tests listed below (including downtown-scale.ts, albert-street-evidence.ts albert-frontage-repair.ts urban-detail-repair.ts and hotel-crossings.ts).
 * Consumers: package.json test:geometry, .gitlab/ci/engineering.yml; historical workflow inactive.
 * v0.1.34 also runs tests/world-metric-scale.ts.
 * R33 also registers tests/atlas-national-scale.ts (ellipsoid distance and atlas chart).
 * R35 registers channel-bank-grade.ts (graded retaining-wall mesh and finite cuts).
 * R41 registers building-foundation-continuity.ts (mixed dry grade and unresolved gaps)
 * and finite-short-barrier-contact.ts (global finite wall/rail/body contact).
 * R40 registers building-facade-directional-clearance.ts (finite oriented sweep),
 * building-access-resolution.ts (actual final access/grade orchestration).
 * R38 adds building-entry-contact-coverage.ts and building-entry-side-contact.ts
 * for bounded entrance grid, toe grade and native side collision; retain earlier suites.
 * v0.1.122 corrective: building-envelope-source-contract.ts and planet-mesh-scale.ts
 * check actual native roof dimensions and ellipsoid mesh scale; retain all original suites.
 * R37 registers building-entry-vertical-access.ts for clearance-derived steps,
 * actual mesh/support and foundation aperture checks.
 * v0.1.35 also runs tests/local-physical-offsets.ts.
 * v0.1.36 also runs tests/local-terrain-scale.ts.
 * R91 registers foliage-stage-transaction.ts (resident instance publication).
 * R93 registers free-flight-stage.ts, scene-input-routing.ts and scene-world-presentation.ts.
 * R94 registers ground-relative-detail.ts, scene-simulation-routing.ts and scene-hud-presentation.ts and location-preset-initialization.ts.
 * R98 registers sector-pack-invalidation.ts and terrain-buffer-budget.ts.
 * R99 registers chunk-inspection-demand.ts (physical demand isolation).
 * R100 registers title-destination-catalogue.ts; R101 registers atlas-travel-gate.ts; R102 registers xr-entry-request.ts.
 * R97 registers world-streaming-leases.ts and terrain-cache-admission.ts
 * (production cache admission across generation invalidation and globe-route pressure).
 * R95 registers local-frame-terrain.ts, scene-flight-return.ts and parked-vehicle-residency.ts.
 * R90 registers terrain-stage-eligibility.ts and character-view-input.ts.
 * R89 registers micro-terrain-seating.ts for wet bed and exact top footprints.
 * R88 registers terrain-water-support.ts for shared local bed/stage and truck support.
 * R108 recovery registers owned-buffer-ledger.ts (physical buffer ownership).
 * R111 registers resident-building-access-context.ts (symmetric access).
 * R110 registers resident-building-road-context.ts (foreign road occupancy).
 * R87 registers chunk-replacement-transaction.ts for staged neighborhood ownership.
 * R86 registers micro-terrain-transaction.ts and local-patch-publication.ts for
 * resident mesh failure atomicity and local patch revision/cutout lifecycle.
 * v0.1.37 also runs tests/hydrology-metric-scale.ts.
 * v0.1.38 also runs tests/settlement-ground-scale.ts.
 * v0.1.39 also runs tests/inland-terrain-continuity.ts.
 * v0.1.40 also runs tests/terrain-atlas-query-parity.ts.
 * v0.1.42 adds road-surface-appearance.ts (actual geometry/support parity).
 * v0.1.43 dimensional-inspection.ts: customary, acre/route, building datum and sign fixtures.
 * v0.1.44 road-paint-junction-parity.ts: actual mesh rays and negative support.
 * v0.1.45 road-grade-continuity.ts: hill crest, mesh/support and phase.
 * v0.1.46 building-ground-access.ts: datum, grade coverage and alternate doorway.
 * v0.1.47 street-frontage-median.ts: finite frontage, median cuts, actual library source.
 * v0.1.51 princess-margaret-terminal.ts: exact pair and guarded terminal mesh.
 * v0.1.50 road-width-defaults.ts: real-world reference fallback and physical width.
 * v0.1.49 library-concrete-frontage.ts: source concrete, frontage, support parity.
 * v0.1.48 storey-mask-repair.ts: narrow physical circulation and finite wet mask.
 * State: process exit status; deterministic test order; child process execution only.
 * Public: CLI; units: suite counts. Fail any nonzero or failed spawn; no silent skips.
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/validation.md; CHANGELOG.md.
 * Also runs coastal-building-ground.ts (actual source/DEM coastal ownership).
 * Also runs building-openings.ts (physical door, glazing, collision and state).
 * Also runs building-roof-parity.ts (actual roof mesh versus physical support).
 * Also runs building-two-storeys.ts (physical upper slab, stair and collision regression).
 * Also runs compound-building-massing.ts, building-foundation-skirt.ts, building-multi-storeys.ts,
 * building-room-partitions.ts and building-footprint-index.ts.
 * v0.1.32 also runs waterway-rail-policy.ts and road-dimension-policy.ts.
 * v0.1.33 runs construction-elevation-dependencies.ts; exact sampling and invalidation.
 * v0.1.61 registers adaptive-median-caps.ts; metric chord and layer seam probes.
 * v0.1.62 sidewalk-continuation.ts: source split and nonvehicle junction mesh/support.
 * v0.1.63 median-station-continuity.ts: exact source station, offset seam mesh/support.
 * v0.1.64 drain-cover-continuity.ts: finite covers, bent seams and recovery.
 * v0.1.65 curved-road-continuation.ts: shared bent cross-way road and sidewalk section.
 * v0.1.66 junction-gap-surfaces.ts: finite area, residual ray/support and T-side continuity.
 * v0.1.67 short-median-continuity.ts: mismatched finite paired subdivisions.
 * v0.1.68 narrow-median-taper.ts: finite varying width and independent clearance.
 * v0.1.69 sidewalk-corner-returns.ts: tangent corner and exact support.
 * v0.1.70 junction-corner-apron.ts: mixed finish finite wedge area and physical support.
 * v0.1.71 roundabout-approach-sidewalks.ts: actual MS212549 archived route positive/negative coverage.
 * v0.1.75 roundabout-approach-widths.ts: exact archived northern approach road width and mesh/support footprint.
 * v0.1.80 median-road-footprints.ts: finite profile/grade/vehicle overlap and mesh/support.
 * v0.1.82 civil-corridor-integration.ts: actual Belcan archive, measured core cut and median parity.
 * v0.1.94 ordinary-divider-polygons.ts covers both sides and genuine openings.
 * v0.1.95 median-owner-continuation.ts checks directed owner-way splits.
 * v0.1.96 compact-roundabout-ownership.ts: actual mapped Queen Street core,
 * independent mesh/support, exterior approaches, grade and median controls.
 * v0.1.96 paired-carriageway-paint.ts: actual emitted partial-pair paint controls.
 * v0.1.99 median-turf-seams.ts and median-footprint-index.ts: independent
 * material/support and bounded exact broad-phase parity controls.
 * v0.1.100 median-station-partition, civil-bounded-index, building-corridor-clearance and civil-finish-paint.
 * v0.1.113 registers recorded-dry-ground.ts and finite-channel-ownership.ts.
 * Staged civil-source-evidence.mjs and terrain-source-detail.mjs validate native source contracts.
 * Continuation 15: finite-sidewalk-polygon-mesh.ts verifies exact residual
 * area, original grade planes, curb boundaries and clipped paint.
 * R39: shared entrance admission, exact flight contract and native blocked doorway.
 * R42: finite-barrier-sweep.ts checks cap contacts and index seam traversal.
 * R43: graded-barrier-sweep.ts checks height-clipped finite faces;
 * finite-barrier-radius-coverage.ts checks destination-only radius seams.
 * R44: ordered-barrier-entry.ts checks first contact across registration orders.
 * R45: inland-bridge-grade.ts and elevation-binary-contract.ts check mapped
 * river crossing grade, native mesh/registry and malformed terrain data.
 * R50: masked-regional-heightfield.ts validates bounded masked native reads.
 * R54: masked-terrain-query-batch.ts validates exact ordered results and reduced reads.
 * R55: masked-regional-heightfield-mosaic.ts validates cross-pack masks and ownership.
 * R59: authenticated-terrain-range.ts verifies bounded asynchronous chunk integrity and RHE2 parity.
 * R60: async-geoid-normalization.ts verifies range-backed geoid and shared height normalization.
 * R56: geoid-vertical-datum.ts validates explicit datum admission, periodic GTX and height conversion.
 * R64: async-masked-terrain-mosaic.ts validates shared-session ownership, overlap and batches.
 * R65: async-terrain-chunk-frontier.ts validates authenticated corner locality and dependency order.
 * R47: regional-heightfield-mosaic.ts tests aligned trimmed source seams,
 * overlap conflicts and coverage; Python source admission tested separately.
 * R46: bridge-profile-range.ts and regional-heightfield.ts validate finite
 * source endpoints, range, native compact tile and seam contracts;
 * cube-sphere-geodetic-contract.ts retains exact WGS84 face-edge mapping.
 * R96: resident local terrain ray parity, mask transaction and archived dry/mixed replay.
 * R178 registers global-land-mask.ts and global-land-mask-source.mjs (source and payload identity).
 * R182 registers provisional-climate.ts (regional moisture and terrestrial palette continuity).
 * R183 registers sampled wet/dry grid topology and actual terrain mesh controls.
 * R178 registers flight-camera-near.ts and retains actor/frustum and terrain integration.
 * R177 registers player-flight-altitude.ts and retains actor integration.
 * R174 registers prepared-collision-ownership.ts for immutable/authentic publication.
 * R173 registers collision-index-admission.ts and collision-index-budget.ts
 * for detached index, bounded enumeration and atomic replacement.
 * R172 registers analytic-surface-admission.ts for finite metric and analytic top operands.
 * R171 registers direct-physical-query-admission.ts for lower-level physical query guards.
 * R169 collision-query-admission.ts checks invalid physical-query rejection before lookup.
 * R166 layered-surface-support.ts checks grouping-independent vertical reach,
 * ground seating and slab contacts across three local charts.
 * Status: implemented, new suites full CI validation pending.
 */
import {spawnSync} from 'node:child_process';
// Run every TypeScript fixture even after a failure to retain diagnostics.
const tests=['terrain-breakline-topology','archived-waterway-projection','terrain-transition-precision','waterway-surface-seams','retained-bank-terrain','continuous-channel-terrain','waterway-junction-openings','canal-bank-cut-face','canal-edge-continuity','character-barrier-slide','bank-transition-overlap','terrain-feature-refinement','canal-terrain-grade','canal-terrain-cutout','canal-bank-seams','canal-constraints','channel-ribbon-joins','canal-footbridge','architecture-stream','hydrology-candidate-window','mesh-quad-normal-parity','chunk-traversal','road-ownership','road-geometry-ownership','north-front-traversal','bridge-parity','search-dedup','corridor-reconstruction','physical-corridor-surfaces','geodetic-bridge-traversal','terrain-coverage','provisional-climate','terrain-grid-topology','terrain-grid-topology-mesh','terrain-cache-admission','terrain-resident-victim','terrain-tile-publication','terrain-cache-coarse-reclamation','terrain-cache-cleanup','terrain-mutation-gate','scene-membership-publication','terrain-scene-membership','terrain-entry-warmup','bootstrap-mirror-readiness','terrain-physical-projection','terrain-buffer-budget','camera-clearance','dump-truck','north-front-truck','road-surface-parity','waterway-precedence','swing-bridge-assembly','channel-road-continuity','north-front-real-crossing','north-front-landing','median-drain-parity','urban-engine-continuity','downtown-scale','albert-street-evidence','albert-frontage-repair','urban-detail-repair','prop-building-clearance-index','mesh-box-buffer-parity','mesh-disk-normal-parity','hotel-crossings','reality-first','coastal-building-ground','building-openings','building-roof-parity','horizontal-contact-evidence','building-two-storeys','layered-surface-support','collision-query-admission','direct-physical-query-admission','analytic-surface-admission','collision-index-admission','collision-index-budget','prepared-collision-ownership','building-envelope-source-contract','building-entry-vertical-access','building-entry-contact-coverage','building-entry-side-contact','building-entry-admission','building-entry-plan-contract','building-entry-admission-native','building-facade-directional-clearance','building-access-resolution','compound-building-massing','building-foundation-skirt','building-foundation-continuity','finite-short-barrier-contact','finite-barrier-sweep','graded-barrier-sweep','finite-barrier-radius-coverage','ordered-barrier-entry','building-multi-storeys','building-room-partitions','building-footprint-index','building-ridge-roofs','building-concave-stairs','building-construction-policy','waterway-rail-policy','road-dimension-policy','construction-elevation-dependencies','construction-coordinate-lru','construction-elevation-trace','chunk-construction-profile','resident-asset-signature','hydrology-metric-bounds','world-metric-scale','planet-mesh-scale','atlas-national-scale','channel-bank-grade','local-physical-offsets','local-terrain-scale','micro-terrain-transaction','micro-terrain-seating','local-terrain-surface','local-canal-mask-transaction','archived-local-terrain-surface','terrain-stage-eligibility','character-view-input','foliage-stage-transaction','free-flight-stage','scene-input-routing','scene-world-presentation','ground-relative-detail','scene-simulation-routing','scene-hud-presentation','location-preset-initialization','title-destination-catalogue','atlas-travel-gate','xr-entry-request','local-frame-terrain','scene-flight-return','parked-vehicle-residency','local-patch-publication','chunk-replacement-transaction','owned-buffer-ledger','resident-building-road-context','resident-building-access-context','hydrology-metric-scale','settlement-ground-scale','inland-terrain-continuity','terrain-water-support','inland-bridge-grade','bridge-profile-range','elevation-binary-contract','regional-heightfield','regional-heightfield-mosaic','masked-regional-heightfield','masked-terrain-query-batch','masked-regional-heightfield-mosaic','geoid-vertical-datum','authenticated-terrain-range','async-geoid-normalization','http-terrain-range','http-terrain-chunks','terrain-streaming-budget','world-streaming-leases','sector-pack-invalidation','chunk-inspection-demand','async-masked-terrain-mosaic','terrain-antimeridian-mosaic','terrain-mixed-resolution','terrain-periodic-seam','terrain-polar-ownership','terrain-polar-bulk','async-terrain-chunk-frontier','terrain-asset-catalogue','player-terrain-patch-review','physical-vertical-reference','cube-sphere-geodetic-contract','terrain-atlas-query-parity','road-surface-appearance','dimensional-inspection','road-paint-junction-parity','road-grade-continuity','building-ground-access','building-compound-grade','street-frontage-median','storey-mask-repair','library-concrete-frontage','road-width-defaults','princess-margaret-terminal','measured-princess-margaret','character-flight','player-flight-altitude','flight-camera-near','global-land-mask','roundabout-curves','path-curve-continuity','median-boundary-continuity','ribbon-boundary-join','adaptive-median-caps','sidewalk-continuation','median-station-continuity','drain-cover-continuity','curved-road-continuation','junction-gap-surfaces','short-median-continuity','narrow-median-taper','sidewalk-corner-returns','junction-corner-apron','roundabout-approach-sidewalks','roundabout-approach-widths','median-road-footprints','civil-corridor-integration','civil-ownership-repair','inferred-sidewalk-fragments','curb-finish-policy','widening-dividers','paired-median-edge-fit','median-way-continuation','complex-divider-polygons','ordinary-divider-polygons','median-owner-continuation','compact-roundabout-ownership','paired-carriageway-paint','split-roundabout-ownership','median-continuity-bounds','median-turf-seams','median-footprint-index','median-station-partition','civil-bounded-index','building-corridor-clearance','civil-finish-paint','divider-area-reconstruction','divider-road-edge-reconstruction','recorded-dry-ground','finite-channel-ownership','civil-physical-footprints','civil-area-partition','resident-civil-crossings','civil-physical-surfaces','civil-roundabout-holes','civil-ground-replacement','civil-native-occupancy','civil-relation-planning','civil-ground-grid-partition','recorded-dry-ground-policy','civil-reviewed-ground','building-native-entry','building-native-entry-mesh','native-crossing-ladder','native-crossing-passage','covered-culvert-surface','native-civil-evidence','finite-sidewalk-vehicle-cuts','archived-subsurface-migration','finite-sidewalk-polygon-mesh','native-divider-sidewalk-ownership'];
let failed=0;
for(const test of tests){
  console.log('=== '+test+' ===');
  const result=spawnSync(process.execPath,['--import','tsx','tests/'+test+'.ts'],{stdio:'inherit'});
  if(result.status!==0){failed++;console.error('FAIL '+test, result.error??result.status);}
}
// Construction provenance uses native JS fixtures alongside geometry tests.
const sourceTests=['road-semantics','civil-source-evidence','terrain-source-detail','source-archive-admission','elevation-baker-staging','asset-batch-publication','civil-relations','site-source-evidence','osm-pbf-extraction','catalogue-json','covered-waterway-overview','global-land-mask-source'];
for(const test of sourceTests){
  console.log('=== '+test+' ===');
  const result=spawnSync(process.execPath,['tests/'+test+'.mjs'],{stdio:'inherit'});
  if(result.status!==0){failed++;console.error('FAIL '+test,result.error??result.status);}
}
const total=tests.length+sourceTests.length;
console.log('Geometry regressions: '+(total-failed)+'/'+total+' passed');
process.exitCode=failed?1:0;
