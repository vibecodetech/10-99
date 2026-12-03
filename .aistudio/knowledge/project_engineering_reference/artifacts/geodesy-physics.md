# Geodesy, coordinate frames, movement and physical validation

[Knowledge hub](../README.md) · [Source inventory](source-inventory.md) · [Governance](governance.md)

Source baseline: [14d2871](https://github.com/vibecodetech/10-99/commit/14d287150e1a1f831e7986be0b46c70c928c9fed). Requirements are normative; implementation and verification are separate.

## Coordinate contract
Source [src/constants.ts](../../../../src/constants.ts), [src/types.ts](../../../../src/types.ts), [src/geodesy/wgs84.ts](../../../../src/geodesy/wgs84.ts), [src/geodesy/floatingOrigin.ts](../../../../src/geodesy/floatingOrigin.ts). WGS84 semi-major axis 6,378,137 m; inverse flattening 298.257223563; semi-minor axis derived. Earth mean radius 6,371,008.8 m; gravity constant 9.80665 m/s². GeodeticCoord latDeg/lonDeg/altMeters, EcefVec3 x/y/z metres. ENU east/north/up basis. Local chunk geometry often uses east/up/south as renderer axes; verify per builder and never confuse north with south. Keep authoritative high precision coordinates separate from local renderer floats.

```mermaid
flowchart LR
  A[WGS84 lat lon altitude] --> B[ECEF metres]
  B --> C[ENU tangent basis]
  B --> D[Floating-origin offset]
  C --> E[Physical local motion]
  D --> F[Render-local coordinates]
  E --> B
  F --> G[Independent mesh raycast]
  G --> H[Compare physical support]
```

Geodetic to ECEF formula (reference): N=a/sqrt(1-e² sin²φ); X=(N+h)cosφ cosλ; Y=(N+h)cosφ sinλ; Z=(N(1-e²)+h)sinφ. Angles radians inside trig. ECEF inverse/ENU basis and geodesic distance are exported by wgs84.ts; reference equation is not proof of implementation accuracy. Altitude comments conflate ellipsoid and approximate mean sea level: datum reconciliation is an explicit unresolved risk, not an accepted geoid conversion. FloatingOrigin default recenter threshold 256 m; transform focus and all dependent instances coherently. Never alter logical position on origin shift.

## Character parameters (configured values, not measured results)
| Parameter | Value |
|---|---:|
| Height / standing eye / crouched eye | 1.8 / 1.64 / 1.05 m |
| Walk / run / sprint | 1.45 / 3.7 / 6.8 m/s |
| Crouch | 0.88 m/s |
| Swim / swim sprint | 1.95 / 2.85 m/s |
| Initial jump speed | 5.05 m/s |
| Maximum configured walkable slope | 44° |
| Coyote time / jump buffer | 0.12 / 0.12 s |
| Fixed simulation step | 1/60 s |
| Max steps per rendered frame | 15 (0.25 s catch-up) |

Source [src/constants.ts](../../../../src/constants.ts), [src/character/fixedStepClock.ts](../../../../src/character/fixedStepClock.ts), [src/character/characterController.ts](../../../../src/character/characterController.ts). Config values do not prove exact observed velocity, jump height or slope behavior. FixedStepClock tracks simulated/dropped seconds and rejects nonfinite/nonpositive elapsed time. Pause/reset belongs to scene orchestration.

```mermaid
xychart-beta
  title "Configured character speeds (not measured)"
  x-axis ["Crouch","Walk","Swim","Swim sprint","Run","Sprint"]
  y-axis "m/s" 0 --> 7
  bar [0.88,1.45,1.95,2.85,3.7,6.8]
```

## Physical collision
[src/planet/worldCollisionSystem.ts](../../../../src/planet/worldCollisionSystem.ts) defines SurfaceStripCollider, SurfaceDiskCollider, BarrierSegmentCollider, BuildingCollider and ChunkCollisionBundle. Register/unregister active bundle with GPU lifecycle; querySurface selects supporting elevation, querySpawnSurface resolves spawn support; resolveHorizontalMovement handles vertical barriers/building footprints with player altitude bounds. This is analytical collision, not a claim of universal rigid body simulation, mesh-exact walls or all ceilings.

```mermaid
sequenceDiagram
  participant C as CharacterController
  participant W as WorldCollisionSystem
  participant R as Rendered mesh probe
  C->>W: Query supporting surface at player position
  W-->>C: SurfaceCollisionSample
  C->>W: Resolve horizontal movement
  W-->>C: Corrected position / hit kind
  R->>R: Independently intersect actual triangles
  R-->>W: Compare elevation and support identity (diagnostic)
```

The last arrow is an evidence comparison, not an asserted production call. Validate rendered and physical support independently; a collider reporting its own elevation twice is not independent. Require floor identity, vertical tolerance, negative below-deck/adjacent-canal probes, rail barrier grade and opening tests, slope and step tests, world seams, building footprints and off-edge cases. Establish per-test tolerances from the physical contract, not post hoc values. Existing test files: [tests/bridge-parity.ts](../../../../tests/bridge-parity.ts), [tests/physical-corridor-surfaces.ts](../../../../tests/physical-corridor-surfaces.ts), [tests/surface-parity.ts](../../../../tests/surface-parity.ts), [tests/chunk-traversal.ts](../../../../tests/chunk-traversal.ts). Further physics limits: complete 3D collision, ceilings, pole/sculpture collision and water-volume physics remain open or unverified.

## Local scale regression (v0.1.8-alpha)

[tests/downtown-scale.ts](../../../../tests/downtown-scale.ts) separates exact source road geodesic length, projected source polyline length, actual emitted road mesh width, standing visual rig bound and source polygon clearance. Independent GeographicLib reference from packaged coordinates: Albert w_30669714 555.000936537 m, Bishop w_30669495 214.885019917 m. The local tangent construction constants are approximations; projection reverses the legacy mapping to WGS84. Camera uses 62 degree vertical FOV (68 sprint) and a contracting chase arm; neither is a geographical rescale. No camera change made. New regression is not full runtime travel-distance measurement or owner acceptance. See [world reconstruction](world-reconstruction.md). No global scale adjustment.

## v0.1.34 — world scaling, first execution slice
Baseline 569db05ddce01f2dbb1e762b9c9b524e1349d493: migration/engineering (44/44 geometry)/production/knowledge/handoff PASS; all local browser suites FAIL, Cloudflare first GitLab build success (public release bytes not independently retrieved in this turn). Source audit found fixed 111132 m/degree latitude, approximate longitude and inconsistent 10000/12000 m/degree clamps in detailed construction, physical contact and camera. At 17.4956° independent GeographicLib inverse gives 11.06747047 m north and 10.62019886 m east per 0.0001°. At 89° east is 0.19493267 m per 0.0001°, so a 12000 m/degree clamp is not a physical metric. New src/geodesy/localWgs84Metric.ts shares exact ellipsoid differential metre scale (h=0) with detailed manager, collision index and queries, camera; source coordinates unchanged. tests/world-metric-scale.ts registers independent references, real projection vertices and camera negative/positive controls. No arbitrary global rescale, geoid conversion or survey. Remaining local approximation consumers: character spawn/slope probes, hydrology, local terrain, settlement fallback, atlas/minimap, vehicles, other construction helpers; polar/antimeridian chart and broad world scale acceptance remain OPEN. New CI/owner validation pending. This is the first ordered slice, not a removal of any backlog requirement.

## v0.1.35 — local physical character and truck probes
Verified baseline f0aa2303214ad7b9c3196148ccf8dc3fae931954: pipeline 3127541135 engineering/production/knowledge/handoff PASS, 45/45 geometry; local core 23/7, flight 10/1, world 9/1 PASS/FAIL; Cloudflare build 2d81eb65-6bb5-4996-b9d0-60cfd6bf757c success; deployed browser jobs NOT RUN. No subsequent source commit at baseline check. Source audit: characterController.ts used fixed 111132 and clamped longitude for spawn candidates and slope probes while real integration uses ECEF; building escape mutated ring center during scanning. New src/geodesy/localEnuOffset.ts shares existing truck tangent displacement with character probe paths. src/character/characterSpawnLocation.ts owns bounded sampled dry/escape search, fixed center, first-ring collider preference, explicit-altitude bypass. src/vehicle/dumpTruckWorld.ts shares displacement and localWgs84Metric for ranking. Tests tests/local-physical-offsets.ts measure independent ECEF axes, high-latitude/polar/antimeridian offsets and actual candidate radius/selection. These tests do not establish polar/antimeridian collision or terrain topology. New CI pending. Stage 1 remains OPEN: terrain and hydrology, settlement/overview chart, other metric consumers, geoid/DEM datums, surveyed architecture, complete actual movement and global consistency. No raw geographic data changed.

## v0.1.36 — local physical terrain chart
Baseline 9edbf444ed051b9afbc447c1ff050ff33a596c9b, pipeline 3127755310: source integrity, engineering 46/46 geometry, production, knowledge and handoff PASS; all three local browser suites FAIL, handoff lists 7 core, 1 flight, 2 world failures. Cloudflare build success; deployed smoke NOT RUN. localEnvironment.ts retained the former 111132/12000 clamp and mean-radius construction offsets; this compressed real rendered patch width at high latitude and allowed invalid pole samples. New src/planet/localTerrainFrame.ts uses a near-side WGS84 ellipsoid intersection along the anchor normal, shared by microTerrainGeometry.ts, localCanalMask.ts and biomeFoliageLayer.ts. Regional baked drape uses localWgs84Metric for approximate UV extents; existing procedural foliage seeds are identity inputs only. tests/local-terrain-scale.ts independently measures actual emitted vertices on a 620 m grid, poles/seam, unchanged immutable grid, dry support seating and negative bathymetry. New CI pending. No change to raw elevations, vertical datum, coarse terrain selection or permanent assets. Full terrain accuracy remains open: DEM quality/datum, measured slopes/grades, shader cutout/shore/road/ground visual parity, actual player support. Hydrology/legacy settlement and broader global topology remain open.

## v0.1.37 — physical hydrology query slice
Baseline 01661844ff4c6bcd1c0f06455bcd06f8f3cc5e6f, pipeline 3127862493 engineering PASS, 47/47 geometry including physical local terrain chart; browser suites in flight at audit. narcoHydrology.ts retained fixed latitude 110670, clamped longitude 12000 and fixed neighboring angular cells. At high latitudes a physical 40 m query may span many 0.01 degree cells. New hydrologySegmentGrid.ts indexes shortest angular longitude chords and discovers candidates using conservative physical-radius angular envelopes, including wide channel half-width and local antimeridian wrap. hydrologySegmentMetric.ts caches ellipsoid ECEF endpoints and measures closest finite chord in local east/north axes, retaining directed coast side. No source positions, widths or beds changed. New tests/hydrology-metric-scale.ts exercises actual public queries, independent equatorial distance, finite endpoints, high latitude/seam and wide channel. Long/polar-spanning geodesic arc topology, survey and hydrology/terrain/mesh physical acceptance remain OPEN. Engineering branch CI pending; protected main preserved during prior browser run.

### v0.1.37 candidate latency repair
HydrologySegmentGrid now caches complete immutable candidate unions by physical query cell envelope, 32 entries / 32768 total references, clears on ingestion, no truncation. HydrologyMetricQuery reuses caller-owned distance result; empty query avoids frame allocation. tests/hydrology-metric-scale.ts checks reuse, hydration and oversized coverage. No new survey/datum or projection acceptance. Browser issue #13 candidate latency and root cause unresolved; see continuous-repair-loop.md.

## v0.1.38 — provisional settlement ground scale
Baseline 7fdba89ff10d0d90167c9e8851e7f0c40b665c8e v0.1.37 candidate, full CI blocked by quota; main remains 0166184. Legacy settlementBuilder.ts sampled ground using fixed 111132 m/degree latitude, 10000 m/degree longitude clamp and mean-radius curvature while emitting actual local metre geometry. New settlementGroundFrame.ts delegates source sampling and local projected elevation to the validated localTerrainFrame.ts and inverse occupancy uses same plane with far-side rejection. Existing authored offsets, layouts, terrain samples' datum, visibility, feature widths and resource lifecycle retained. tests/settlement-ground-scale.ts covers physical offsets, poles/seam, finite bounds, invalid samples and legacy negative control; 49 suites registered. No survey, atlas/minimap parity, hardcoded legacy structure elevation or collision acceptance. Full CI NOT RUN at commit. See stage-1-dimensional-milestones.md.

## v0.1.39 inland relief cache dependency
National DEM-dependent tile cache refresh uses separate DEM revision and sampled package coverage; urban hydrology refresh unchanged. Actual source has Maya relief, but stale inland tiles could retain fallback heights. New fixture tests/inland-terrain-continuity.ts. Coarse DEM, water stages, vertical datum and physical acceptance remain open. See MS1129 recording register. Candidate CI pending.

### v0.1.39 inland water-stage integration
inlandRiverDatum.ts derives provisional offset from raw DEM at natural river endpoints outside coastal city, smoothly transitions at 8–16 m source elevations. narcoHydrology uses closest finite chord parameter; chunkCorridorTopology and chunkChannelGeometry share endpoint stages, character water/spawn/camera reads sampled stage, bridge foundations use local positive terrain. Actual Macal source fixture appended. No actual survey, geoid conversion, global water or gameplay acceptance; coastal compatibility and all regression suites must pass. Oversized existing controller/topology remain refactor debt. CI pending.

### MS1129 national terrain and inland water
Validated exact cd582c978f0addb2fabdb88fecdfe6f3b3e69338 (50/50): national DEM refresh covers cached inland tiles; estimated local river stages shared across sampler, geometry, swim/spawn/camera and elevated bridge foundations. Macal fixture 113.676669 m raw, 112.677388 m water, 109.237388 m bed. Source-specific vertical datum conversion and surveyed hydraulic profiles remain open. v0.1.40 terrainSampleCore.ts retains same calculations and provenance while height-only calls skip climate/biome classification; tests/terrain-atlas-query-parity.ts checks cold/hydrated equivalence. No scale or datum change.


## v0.1.122-alpha — R31–R35 candidate integration
See [cumulative checkpoint](consolidated-repair-working.md) and [full R35 historical register](milestone-1-master-repair-register-r35.txt). Runtime atlas uses shared WGS84 surface distances and ECEF/ENU projection; exact physical aliases handled, tangent bearing is not exact global azimuth. Acquisition envelope 68,290.545 km² differs from the SIB reported national area (~22,965.425 km²; 8,867 sq mi). Boundary polygons, source datum and national physical extent are not certified. No rescaling. Terrain height no longer selected by render LOD; positive inland provisional offsets extend to canals/drains. Graded bank mesh and source-relative freeboard, actual native support/rail and tidal-stage evidence pending. Offshore signed 16-bit saturation remains open. Numerical scoped regression success is not full physical or gameplay acceptance.


## R36 — planetary physical scale audit (v0.1.122-alpha)
Source axes WGS84 a=6,378,137 m, b=6,356,752.314245179 m; equatorial diameter 12,756,274 m, polar diameter 12,713,504.628490358 m, circumference 40,075,016.68557849 m. TerrainTile constructs ECEF metres relative to tile anchor; FloatingOrigin translates; ChunkGeodeticProjection converts source-coordinate local offsets to ENU. R35 exact Cloudflare atlas/terrain checks passed. New planet-mesh-scale.ts tests actual six-root and detailed positive-height terrain geometry, 3969 top vertices, diameters, floating-origin invariance and quarter arcs with independent constants; native execution pending. New native source-envelope test checks actual 16 x 14 m roof in two hemispheres. No arbitrary scale or speed change. Developer flight default 120m/s plus altitude adaptation and 5x boost can alter perceived travel time, not physical scale. Country/district polygon, DEM detail, true source architecture and browser visual scale remain unresolved. See [R36 register](milestone-1-master-repair-register-r36.txt).
