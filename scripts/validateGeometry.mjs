/**
 * Purpose: execute every geometry regression and preserve all failure evidence.
 * File: scripts/validateGeometry.mjs; engineering regression orchestration.
 * Responsibility: execute all registered tests, never alter test results or production assets.
 * Non-responsibilities: geometry, collision, survey and visual acceptance.
 * Depends on: node:child_process, tsx, tests listed below (including downtown-scale.ts, albert-street-evidence.ts albert-frontage-repair.ts urban-detail-repair.ts and hotel-crossings.ts).
 * Consumers: package.json test:geometry, .gitlab/ci/engineering.yml; historical workflow inactive.
 * v0.1.34 also runs tests/world-metric-scale.ts.
 * R33 also registers tests/atlas-national-scale.ts (ellipsoid distance and atlas chart).
 * R35 registers channel-bank-grade.ts (graded retaining-wall mesh and finite cuts).
 * v0.1.122 corrective: building-envelope-source-contract.ts and planet-mesh-scale.ts
 * check actual native roof dimensions and ellipsoid mesh scale; retain all original suites.
 * R37 registers building-entry-vertical-access.ts for clearance-derived steps,
 * actual mesh/support and foundation aperture checks.
 * v0.1.35 also runs tests/local-physical-offsets.ts.
 * v0.1.36 also runs tests/local-terrain-scale.ts.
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
 * Knowledge: .aistudio/knowledge/project_engineering_reference/artifacts/validation.md; CHANGELOG.md.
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
 * Status: implemented, new suites full CI validation pending.
 */
import {spawnSync} from 'node:child_process';
const tests=['chunk-traversal','road-ownership','road-geometry-ownership','north-front-traversal','bridge-parity','search-dedup','corridor-reconstruction','physical-corridor-surfaces','geodetic-bridge-traversal','terrain-coverage','camera-clearance','dump-truck','north-front-truck','road-surface-parity','waterway-precedence','swing-bridge-assembly','channel-road-continuity','north-front-real-crossing','north-front-landing','median-drain-parity','urban-engine-continuity','downtown-scale','albert-street-evidence','albert-frontage-repair','urban-detail-repair','hotel-crossings','reality-first','coastal-building-ground','building-openings','building-roof-parity','horizontal-contact-evidence','building-two-storeys','building-envelope-source-contract','building-entry-vertical-access','compound-building-massing','building-foundation-skirt','building-multi-storeys','building-room-partitions','building-footprint-index','building-ridge-roofs','building-concave-stairs','building-construction-policy','waterway-rail-policy','road-dimension-policy','construction-elevation-dependencies','world-metric-scale','planet-mesh-scale','atlas-national-scale','channel-bank-grade','local-physical-offsets','local-terrain-scale','hydrology-metric-scale','settlement-ground-scale','inland-terrain-continuity','terrain-atlas-query-parity','road-surface-appearance','dimensional-inspection','road-paint-junction-parity','road-grade-continuity','building-ground-access','building-compound-grade','street-frontage-median','storey-mask-repair','library-concrete-frontage','road-width-defaults','princess-margaret-terminal','measured-princess-margaret','character-flight','roundabout-curves','path-curve-continuity','median-boundary-continuity','ribbon-boundary-join','adaptive-median-caps','sidewalk-continuation','median-station-continuity','drain-cover-continuity','curved-road-continuation','junction-gap-surfaces','short-median-continuity','narrow-median-taper','sidewalk-corner-returns','junction-corner-apron','roundabout-approach-sidewalks','roundabout-approach-widths','median-road-footprints','civil-corridor-integration','civil-ownership-repair','inferred-sidewalk-fragments','curb-finish-policy','widening-dividers','paired-median-edge-fit','median-way-continuation','complex-divider-polygons','ordinary-divider-polygons','median-owner-continuation','compact-roundabout-ownership','paired-carriageway-paint','split-roundabout-ownership','median-continuity-bounds','median-turf-seams','median-footprint-index','median-station-partition','civil-bounded-index','building-corridor-clearance','civil-finish-paint','divider-area-reconstruction','divider-road-edge-reconstruction','recorded-dry-ground','finite-channel-ownership','civil-physical-footprints','civil-area-partition','resident-civil-crossings','civil-physical-surfaces','civil-roundabout-holes','civil-ground-replacement','civil-native-occupancy','civil-relation-planning','civil-ground-grid-partition','recorded-dry-ground-policy','civil-reviewed-ground','building-native-entry','building-native-entry-mesh','native-crossing-ladder','native-crossing-passage','covered-culvert-surface','native-civil-evidence','finite-sidewalk-vehicle-cuts','archived-subsurface-migration','finite-sidewalk-polygon-mesh','native-divider-sidewalk-ownership'];
let failed=0;
for(const test of tests){
  console.log('=== '+test+' ===');
  const result=spawnSync(process.execPath,['--import','tsx','tests/'+test+'.ts'],{stdio:'inherit'});
  if(result.status!==0){failed++;console.error('FAIL '+test, result.error??result.status);}
}
// Construction provenance uses native JS fixtures alongside geometry tests.
const sourceTests=['road-semantics','civil-source-evidence','terrain-source-detail','civil-relations','site-source-evidence','osm-pbf-extraction','covered-waterway-overview'];
for(const test of sourceTests){
  console.log('=== '+test+' ===');
  const result=spawnSync(process.execPath,['tests/'+test+'.mjs'],{stdio:'inherit'});
  if(result.status!==0){failed++;console.error('FAIL '+test,result.error??result.status);}
}
const total=tests.length+sourceTests.length;
console.log('Geometry regressions: '+(total-failed)+'/'+total+' passed');
process.exitCode=failed?1:0;
