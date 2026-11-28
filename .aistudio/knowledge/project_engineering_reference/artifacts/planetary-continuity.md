# Planetary continuity — 2026-11-27 owner recording remediation

Baseline [25d70e0](https://github.com/vibecodetech/10-99/commit/25d70e08b7042d2b6afb4275e388361977b17124). Recording Screen Recording 2026-11-27 200457.mp4, 183 seconds. Owner reported flicker, lag, land fading during ascent/descent. HUD plateau ~856.8 m at 2:36–2:40 and land loss ~1740 m at 2:42–2:50. Full space flight not shown. These are observations, not profiler measurements.

## Implemented source changes (acceptance pending)
- [terrainCoverage.ts](../../../../src/planet/terrainCoverage.ts): atomic ready parent/child frontier, hysteresis, elapsed build budget. [terrainQuadtree.ts](../../../../src/planet/terrainQuadtree.ts): pin six roots, geodetic altitude, bounded cutout, remove synthetic shoreline noise and undefined reversed smoothsteps. Build remains synchronous; no claimed FPS gain.
- [terrainTile.ts](../../../../src/planet/terrainTile.ts) and [oceanSystem.ts](../../../../src/planet/oceanSystem.ts): distant water representation lifts only submerged render vertices, local unmasked ocean disc fades 700–1400 m, stable curvature math and outward slope. Bathymetry source and collision unchanged. Coastline sampling, local land masking and water handover need visual evidence.
- [localEnvironment.ts](../../../../src/planet/localEnvironment.ts): matching patch/cutout radius shrinks 1200–2400 m rather than abrupt 1650 m cut. Foliage still has a visibility threshold.
- [narcoElevationGrid.ts](../../../../src/world/narcoElevationGrid.ts) and [geospatialPipeline.ts](../../../../src/geospatial/geospatialPipeline.ts): actual grid revisions instead of every repository cache event. Hydrology still changes its own revision; tile freshness on changed source requires further work.
- [narcoChunk3dManager.ts](../../../../src/planet/narcoChunk3dManager.ts): fixed 3x3 residency during vertical ascent, no 900 m 5x5 burst; distant detailed coverage reduced relative to previous 5x5. Separate distant city LOD remains needed.
- [freeFlightController.ts](../../../../src/dev/freeFlightController.ts) and [earthSceneScript.ts](../../../../src/planet/earthSceneScript.ts): actual integrated speed, distance accumulator, combined input normalization and same-frame orientation. Developer teleport separate. No spacecraft simulation claimed.
- [geodetic bridge regression](../../../../tests/geodetic-bridge-traversal.ts): failed baseline negative control tested only a flat deck vertical ray. Replaced with independent 3D vertex displacement check and deliberate mesh displacement while keeping all positive parity/traversal assertions. Baseline engineering run 46094215010 failed; browser 46094214975 failed; map passed. Fresh tests required.

```mermaid
flowchart TD
 A[Ready root coverage] --> B{All four children ready?}
 B -->|No| C[Keep parent and queue missing children]
 B -->|Yes| D[Select complete descendant frontier]
 D --> E[Atomic visible frontier]
 C --> E
 E --> F[Bounded detail builds for next frame]
```

## Active full audit scope — no closed items inferred
A planetary A01–A12; B performance B01–B12; C flight C01–C12; D overpass D01–D14; E school E01–E12; F drainage F01–F12; G roads G01–G14; H monument H01–H12; I character/camera I01–I12; J materials/lighting/vegetation/architecture/water/atmosphere. Total 118 audit entries including observations, investigations and proposed improvements. Related [reconstruction research](../../belize_city_reference_reconstruction/artifacts/research.md), [validation](validation.md), [physics](geodesy-physics.md), [quality](quality-register.md). Source evidence and owner acceptance separate. No invented surveyed school boundaries or architectural dimensions.

## Acceptance
Zero visible gaps and unintended position changes on a continuous ascent/descent crossing 100 m, 900 m, 1650 m, 4500 m, 10 km, 30 km, 100 km, 400 km and returning to original location. Repeat nadir/horizon, cold/warm and hardware/software renderer. Record exact frame times, ECEF, speed, distance, tile coverage and source/deployed SHA; no teleport for the measured leg. Preserve ground support, collision and geography. 60 FPS is a proposed target on an agreed machine, not measured. Full orbit flight, worker streaming, edge morphing, GPU performance, complete city LOD, detailed local reconstruction, animation and owner acceptance remain unverified/open. No background work claim.

## Flight diagnostics and modularization
- Shared shader extracted verbatim into [terrainMaterial.ts](../../../../src/planet/terrainMaterial.ts) so terrain streaming and material responsibilities are distinct. The quadtree is now 387 physical lines, down from 644 in the preceding repair; not a complete source-wide refactor.
- Actual frame time/session maximum, terrain CPU build time/count, structural frontier failure count and flight distance exposed through developer HUD. These are CPU/structural observations, not independent visual GPU coverage.
- [planetary_flight.py](../../../../tests/browser/planetary_flight.py) drives normal developer UI with one setup teleport and continuous E/Q motion across altitude gates through 400 km and return to near ground. Checks integrated distance, geographic continuity, active tiles and structural frontier, captures checkpoint screenshots. Nadir/horizon views and independent pixel/mesh coverage still require validation. Full smoke may exceed software runner time; record actual result.
- High-altitude labels no longer claim an actual orbit merely from altitude; detached developer camera no longer displays parked player's support as camera support.
- Further school research: https://commons.wikimedia.org/wiki/File:Pallotti_High_Belize.jpg (historical 2006 image), https://www.pallotti.edu.bz/ and https://www.moecst.gov.bz/directory-of-secondary-schools-2025/ establish school identity and location, not surveyed perimeter dimensions. https://www.breakingbelizenews.com/2024/09/06/flooded-campus-forces-pallotti-high-school-to-conduct-classes-online-on-friday-school-asks-for-help/ documents campus flooding and Princess Margaret Drive canal. Fence alignment, actual gates and architectural geometry remain unverified; do not invent placement or claim completed reconstruction.

## Follow-up regression evidence
- Engineering [46097046539](https://github.com/vibecodetech/10-99/actions/runs/46097046539), baseline 6f9cd8a: world integrity, type check, unit, production build PASS; geometry FAIL at overpass triangle centroid 17.504386009679056,-88.19674543561185. Independent legacy position mismatch measured 2.8030688297621946 m; vertical legacy ray alone missed it. Terrain coverage regression PASS. Hosting acceptance skipped.
- Numerical reconstruction of packaged mapped polyline identifies a narrow miter triangle at the north switchback, with steep effective grade when adjacent vertices have different elevations. Modelled level turns yield max grade ~9.28° in flat-ground fixture (not actual runtime or survey). Updated pallottiBridgeProfile flattens adjacent turn segments and redistributes rise over remaining ramps, without relocating source coordinates. Regression now checks every triangle against configured 44° maximum and reports full missing-hit details. Fresh CI and real player traversal pending. No thresholds weakened.

## Validated overpass and additional ground/camera work
- Engineering [46097233485](https://github.com/vibecodetech/10-99/actions/runs/46097233485) for 77bac5d: world, typecheck, unit, 10/10 geometry, build and hosting limits PASS; 376 actual-frame triangle samples, max mesh/collider delta 0.00009452458471059799 m, 3062 bidirectional centreline steps. Negative legacy offset 2.8030688297621946 m. These are controlled fixtures, not complete player or surveyed acceptance.
- Local micro-terrain now keeps immutable construction xz for canal masks/drape and projects actual vertices to WGS84 ENU; foliage anchors use same projection. Foliage allocation capacity no longer depends on last visible count, preventing permanent shrink after repopulation. Still procedural foliage, not reference-quality vegetation.
- Camera point clearance respects finite rail and solid building bounds, with sampled third-person arm contraction before and after damping. New camera-clearance regression; not exact swept sphere or universal render collision; first-person and rendered-only props remain outside this repair.
- Full per-item scope is maintained in [recording audit register](recording-audit-register.md). No item is closed by implementation alone.

## v0.1.6-alpha urban aerial handoff repair

Owner 22:59 recording shows extensive apparent flooding at 247–391 m ASL although street level dry; precise cause not independently rendered. Source confirms coarse terrain previously skipped local coastline/hydrology and unmasked ocean disc exceeded micro patch. urbanTerrainPolicy.ts makes mapped hydrology independent of LOD in existing city envelope. terrainTile.ts records sampled revision; terrainQuadtree.ts replaces stale selected detailed urban tiles within existing bounded queue, keeps previous until built. terrainMaterial.ts lifts submerged tile vertices for urban handoff; oceanSystem.ts confines disc to cutout using world-space radius, earthSceneScript.ts supplies exact current patch. Other global behavior unchanged. Potential residual coast/river interpolation, cutout boundary precision, underwater visuals and coarse tile stale samples remain. No actual FPS or flood acceptance claimed; browser aerial visual comparison required. tests/urban-engine-continuity.ts checks real DEM classification agreement, not rendered pixels.
