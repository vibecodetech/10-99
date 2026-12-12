# R178 — current engineering increment

R178 retains WGS84 dimensions; global source vertices binary64, two-degree index, capped angular distance is not metric survey. Fallback elevations explicitly synthetic, constrained to source dry/wet sign outside measured DEM; mapped local hydrology retains precedence.

[Audit](r178-orbit-audit.md) · [Evidence](r178-validation-evidence.txt) · [Dependency delta](r178-dependency-delta.md) · [Current handoff](continuation-state.md).

## Prior record

# R177 — Current playable flight and release handoff

R177 owner-authorized early release v0.1.140-alpha on exact R176 staged tree 0d176e0183fd8b2a086fe70ea72159bd70735779, parent R175 1a7ea06f1ab757c84dfc8030711aed3a3601f2c0. R176 recovery checksums 11/11 and scoped fixtures 62/62 PASS fresh. R177 actual policy baseline 18/40 failures, repaired 40/40 PASS. Shared playable-character local clearance above highest bed, physical support or water stage; original horizontal 12/24 and vertical 5 m/s through 15 m clearance, then .5 per second gain (1 with Shift) capped at 6000/12000 m/s per horizontal magnitude and vertical component. Fixed-step damping, stale speed limiting, lateral reset on flight exit. 60 Hz flat reference ascent to 100 km clearance: normal 32.8167 s, Shift 19.1167 s, descent to .08766 m in 18.15 s. Not browser timing. Supplemental TS5.8.3 policy-only strict PASS; test typecheck blocked by local missing Node type declarations. Added real held-key character fixture and R176 registry transaction controls to geometry runner; full pinned application, integration, build and browser NOT RUN locally. R175 hosted exact 218/218 geometry and 5382 world records PASS. Full R177 hosted gate retained, no deployment claimed at preparation. Library executable recovery denied and direct Git DNS blocked. No dependency/L2 changes. Strict precision remains historical FAIL/BLOCKED; source registry 5/20; milestone 8/139 partial, 0/139 formal; 118 aliases. Owner early commit resets cadence, R178–R181 four uncommitted rounds, R182 next scheduled commit if no earlier owner instruction. Verify hosted exact build, actual actor and registry integration before proceeding. No ETA or owner acceptance.

[R177 audit](r177-player-flight-audit.md) · [Evidence](r177-validation-evidence.txt) · [Dependency delta](r177-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r177.txt).

# R176 — shared physical wall-envelope invariant

The actual R175 [index admission](../../../../src/planet/collisionIndexAdmission.ts) checked finite ring coordinates and ordered bounds independently. [Index construction](../../../../src/planet/worldCollisionIndex.ts) uses declared wall bounds and independently includes roof triangle eaves; [slab collision](../../../../src/planet/buildingSlabCollision.ts) prefilters against the bounds. [Building construction](../../../../src/planet/chunkBuildingBuilder.ts) computes bounds from the original footprint before optional ring simplification, so conservative, not necessarily tight, envelopes are permitted. A ring outside its envelope is contradictory and may omit coverage. Reject at the shared admission boundary before indexing; do not mutate the detached snapshot, inflate walls, clip geometry, change source data or force exact extrema. Roof overhangs remain separate. This is a scoped admission invariant, not a survey or general polygon validity proof. Exact seam/polar charts, overflow, query radius, revision freshness and full caller recovery remain open.

[R176 audit](r176-ring-envelope-audit.md) · [Validation evidence](r176-validation-evidence.txt) · [Dependency delta](r176-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r176.txt) · [Static map](generated-file-map.md) · [R175 audit](r175-release-audit.md).

# Geodesy, coordinate frames, movement and physical validation

**Current checkpoint:** [R138 continuation state](continuation-state.md) controls current status, open gates, source authority and next-task order. Earlier dated evidence is historical; do not treat prior validation as fresh R138 evidence.

## R116 — current scope

R116 native binary64 physical point probes consume canonical ECEF triangles via the shared spatial64 index, require caller unit up and finite bounded distance, and classify missing/blocked/supported without falling through a rejected nearest face. [Native physical contract](native-physical64.md). Actor extents, sweeps, gravity and contact solver remain outstanding.

## R115 — current native terrain integration

Native `geodesy64::toEcef` is a pure binary64 WGS84 forward projection from explicit ellipsoid height. Independent equator/pole/dateline and Belize-coordinate controls pass. `terrain64::buildPatch` requires a source-height-to-ellipsoid-height transform; never equate existing NARE datum to WGS84 ellipsoid implicitly. Tested native patch visibility is not a collision implementation. Inverse transforms, global polar tessellation, certified geoid and Earth–Moon frame dynamics remain open. See [native terrain](native-terrain64.md).

## R114 — current native binary64 migration contract

Binary64 WGS84/ECEF/ENU authoritative coordinates, metres, velocities, physical geometry and collision are mandatory. Existing local Float32 arrays and BVH are noncompliant legacy paths. Native reference BVH is visibility-only; native collision and inertial/Earth/Moon frame transforms are still required. No change to Earth dimensions; source/datum reconciliation remains independent. Rebase for numerical conditioning, not to permit lower-precision physical computation. Read [native renderer ADR](native-renderer64.md), [precision audit](numeric-precision-audit.md), [terrain storage](native-terrain64.md) and [controlling roadmap](physical-world-roadmap.md). Earlier revision-specific evidence below remains historical; it does not describe a compliant native game.

[Knowledge hub](../README.md) · [Source inventory](source-inventory.md) · [Governance](governance.md)

Source baseline: [14d2871](https://github.com/vibecodetech/10-99/commit/14d287150e1a1f831e7986be0b46c70c928c9fed). Requirements are normative; implementation and verification are separate.

## Coordinate contract
Source [src/constants.ts](../../../../src/constants.ts), [src/types.ts](../../../../src/types.ts), [src/geodesy/wgs84.ts](../../../../src/geodesy/wgs84.ts), [src/geodesy/floatingOrigin.ts](../../../../src/geodesy/floatingOrigin.ts). WGS84 semi-major axis 6,378,137 m; inverse flattening 298.257223563; semi-minor axis derived. Earth mean radius 6,371,008.8 m; gravity constant 9.80665 m/s². GeodeticCoord latDeg/lonDeg/altMeters, EcefVec3 x/y/z metres. ENU east/north/up basis. Local chunk geometry often uses east/up/south as renderer axes; verify per builder and never confuse north with south. Keep authoritative binary64 coordinates separate from local rendering coordinates; lower-precision legacy render buffers remain noncompliant. The native target also uses binary64 rendering computations.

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

## R42 — finite barrier sweeps and collision ownership
The existing local WGS84 metre chart and source geometry are unchanged. R42 replaces missing finite horizontal capsule entry with analytic offset-side and rounded-cap checks in `sweptBarrierContact.ts`; `finiteBarrierContact.ts` preserves legacy centerline and ordinary overlap behavior. Collision correction is distinct from the physical velocity normal. `collisionCellCoverage.ts` covers crossed cells for existing steps shorter than 4.5 m, with explicit fallback when the bounded cell enumeration is excessive. `horizontalCollisionResolution.ts` owns ordered contact queries; `worldCollisionIndex.ts` owns index creation, `worldCollisionTypes.ts` contracts, and `collisionFootprintMath.ts` the original containment predicate. Exact R41 replay 780 missed/incorrect contacts, final R42 0; 240 clear controls retained. Full actual-source local geometry147/147 and units12/12 with locked Three 0.186.1, installed TS5.8.3 transform. Not pinned app build or gameplay acceptance. Constant-altitude local query, polygon CCD, multi-contact ordering, long teleports and polar/antimeridian handling remain unresolved. See [R42 register](milestone-1-master-repair-register-r42.txt).

## R43 — constant-altitude graded finite contact
`gradedBarrierContact.ts` clips affine endpoint heights against the existing fixed body interval (foot ASL +0.14m; head ASL +1.68m) before horizontal capsule entry. Short masonry height <=0.151m retains its 0.005m tangent tolerance. Exact linear roots admit finite subsegments or singleton source points; original station and ASL retained for evidence. Original source segment must remain nondegenerate. `sweptBarrierContact.ts` shares cap/circle entry. Destination and correction passes retain the query-radius halo even when long relocation is not swept. See [R43 register](milestone-1-master-repair-register-r43.txt), `tests/graded-barrier-sweep.ts`, `tests/finite-barrier-radius-coverage.ts`. R42 324 missed contact witnesses corrected locally; fixed body altitude and ordered two-pass resolution remain limitations, not full 3D continuous collision.

## R44 — chronological first finite barrier contact
`firstBarrierEntry.ts` queries all active chunk owners against the unchanged bounded original movement. `gradedBarrierContact.ts` entry-only path retains affine vertical clipping and returns analytic entry fraction from `sweptBarrierContact.ts`. Earliest fraction wins, exact ties use canonical geometry/owner key; retreat along original path by up to 0.015m. Initial-overlap inward gate preserves blocking crossing before later contact and clear retreat. `horizontalCollisionResolution.ts` still owns legacy destination/overlap and solid polygon recovery. Fixed altitude, <4.5m only, no residual within-step slide or general multi-obstacle continuous collision solver. Actual controller projects inward velocity on returned normal on subsequent movement. See [R44 register](milestone-1-master-repair-register-r44.txt), tests/ordered-barrier-entry.ts; full pinned/browser/performance pending.

## R46 — review of alternate cube-sphere math
Retain actual equiangular direction -> geodetic lat/lon -> WGS84 geodeticToEcef. Axis scaling of normalized direction deviates by ~10.69km at 45 degrees. Cross-face test verifies 1224 ECEF points at full-range height controls (max 2.64nm) but not mixed-LOD seams. Source heights EPSG:3855 orthometric need explicit vertical datum normalization before production, not directly assumed ellipsoidal.

## R49 — explicit native registration and datum source admission
See [complete R49 register](milestone-1-master-repair-register-r49.txt). R47 failed actual GEDTM30 Area source and allowed a conflicting declared datum. `scripts/narco/importRegionalElevation.py` requires explicit reviewed Area cell-centre interpretation, validates embedded dataset/band datum against declared identity, preserves exact native centres and records registration/datum evidence. `src/world/regionalHeightfield.ts` validates new optional fields, keeps historical RHE1 readable; `regionalHeightfieldMosaic.ts` rejects mixed registration/products before alignment and requires tighter alignment than query snap. New offline `tests/regional-heightfield-registration.py`; expanded existing mosaic controls. Independent actual DTM 38880 source nodes, 39686 queries, max 1.311mm encoding error; actual original Copernicus DSM east/north seam 6360 queries and order checks, max 7.779mm. Actual wide raster 42838930 missing cells safely rejected; masked streaming, datum conversion, independent DTM source seams, full native build and runtime not implemented/verified. No production assets or version changed.


## R50 — validity-aware native terrain research format (uncommitted)
[Complete R50 register](milestone-1-master-repair-register-r50.txt). R49 source admission shared via `scripts/narco/importRegionalElevation.py` (`inspect_grid`, `exact_float64`, archive and digest); conservative safe integer gate fixes silent pre-quantization loss. New `scripts/narco/importMaskedRegionalElevation.py` emits RHE2 research-only single-owner nonoverlapping row-major tile payloads. Explicit missing value bits 0x7fc00000, finite Float32 elevations, observed error check, reviewed productId, source datum/units/registration. `src/world/maskedRegionalHeightfield.ts` reads exact bounded ranges and maintains 1–16 tile LRU; valid nonzero-weight bilinear corners required. No active gameplay integration or datum conversion. `tests/masked-regional-heightfield-import.py` and `tests/masked-regional-heightfield.ts` exercise positive/negative source and range controls; TS registered in `scripts/validateGeometry.mjs`. Actual 97,200,000 cells independently verified, zero encoding error on Float32 data, 5,018 queries including 2,223 missing. Dense file 388,800,840 bytes; four 256x256 tile cache payload cap 1 MiB; observed 1.296 GB reads in random/ordered replay, not runtime-ready. Caller must verify immutable range snapshot externally. Cross-pack RHE2 mosaic, antimeridian, mixed LOD, datum transformation and full native validation not yet implemented. Prior RHE1 unchanged and fresh scoped regression PASS. All historical register bytes retained. Full checkout unavailable; no production assets or version changed.

## R56 — vertical reference before ECEF
[Complete R56 register](milestone-1-master-repair-register-r56.txt). The planetary WGS84 ECEF interface consumes ellipsoidal height h. Raw EGM96 (EPSG:5773) or EGM2008 (EPSG:3855) gravity-related H must use matching signed N = h-H; do not apply an EGM96 offset to EGM2008 or interpret unknown legacy units. `src/world/geoidUndulationGrid.ts` samples a hash-verified native global GTX grid with longitude periodicity and pole agreement; `ellipsoidalTerrainSampler.ts` enforces source/grid reference, h=H+N once and null propagation. No change to `src/geodesy/wgs84.ts` formulas or production callers. Independent PROJ 9.5.1 actual EGM96 reference 13955 height/ECEF controls PASS, 1,038,240 native values roundtrip byte-identical. Exact EGM2008 source still required for Belize; no physical or vertical survey acceptance. Bathymetry depth/sign, datum tide/epoch/reference realization uncertainty, source terrain normalization, GPU/physics/LOD integration and browser physical acceptance remain open. See [world reconstruction](world-reconstruction.md#r56--explicit-signed-geoid-normalization-research-only).

## R57 — validated immutable geoid reference

Review metadata and stored metadata must be the same snapshot. Geoid admission copies each required primitive field exactly once, validates that copy, hashes the private grid bytes, then exposes frozen metadata. Unknown or wrong datum still fails at the ellipsoidal adapter; no change to ECEF or physics. Actual EGM96 PROJ replay and full native-grid roundtrip pass; EGM2008 acquisition is still blocked. See `tests/geoid-vertical-datum.ts`, `tests/geotiff-primary-grid-admission.py`, and R57 register.

## R58 — authentic EGM2008 / explicit complete geoid encoding (uncommitted)
[Complete R58 register](milestone-1-master-repair-register-r58.txt). Original PROJ-data `us_nga_egm08_25.tif` 80,585,622 bytes, Git blob `c075cd8b6757088baf97a5f6f789f8ba8c47f9ee`, SHA-256 `4191d471eefebf24091b56dbc604353cb3b8cf8cc70e448bb9ae56a272bef17a`. The authentic valid native value at -4.875°, 81.79166666666666° equals the legacy GTX sentinel -88.88880157470703 m. `scripts/narco/importGlobalGeoid.py` now offers explicit `--format gug1`: ASCII GUG1 magic + big-endian GTX-shaped 40-byte header + complete finite Float32 native values; no reserved numeric sentinel. All actual source masks, finiteness, units, CRS, extent, pole, checksum and immutable source rules retained. GTX default retains rejection of the sentinel; GUG1 is project research format, not external GTX. `src/world/geoidUndulationGrid.ts` recognizes the separate magic, uses shared interpolation and retains legacy validation. 37,333,440 exact native sample comparisons, 11,415 direct original-TIFF PROJ references and 5,018 regional normalization controls (2,223 null) PASS; legacy EGM96 and R55 seam/batch replays PASS. Whole-grid copy/hash, no authenticated range streaming or production terrain consumer. No changed source values or production assets.

## R59 — terrain reference admission and authenticated reads (uncommitted)
`ellipsoidalTerrainSampler.ts` captures exact metadata fields and the sample method once; R58 admitted a changing surfaceKind accessor as DTM but retained bathymetry. Regression proves DTM retained, one metadata and one method read. Actual original EGM2008 bit-value recheck 37,333,440 samples, zero mismatch, one valid legacy sentinel collision, original source and GUG1 digests unchanged. Actual EGM2008 11,415 prior independent PROJ controls and regional 5,018 controls freshly replayed against final source; EGM96 13,955 controls also PASS. New authenticated async RHE2 reader reuses native coordinates/weights/validity, not a new datum formula; regional normalization experiment combines async RHE2 with existing synchronous geoid. Actual GUG1 range witness checks exact sentinel and tail; global geoid streaming/vertical adapter integration remains future. See [world reconstruction](world-reconstruction.md), [R59 register](milestone-1-master-repair-register-r59.txt). No production ECEF changes.

## R60 — authenticated range-backed geoid and asynchronous height normalization (uncommitted)
[Complete R60 register](milestone-1-master-repair-register-r60.txt). `geoidNativeLayout.ts` shares reviewed metadata snapshot, global lattice/header, periodic longitude and native value decoder between synchronous and asynchronous GTX/GUG1 readers. `asyncGeoidUndulationGrid.ts` requires branded authenticated range and exact reviewed pack SHA, checks both complete pole rows via <=64 KiB reads and validates queried nodes (not every interior value); offline semantically validated pack remains mandatory. `asyncNativeTerrainBilinear.ts` shares corner ordering with asynchronous RHE2; delegates identical arithmetic to `nativeTerrainBilinear.ts`. `terrainVerticalContract.ts` captures metadata and source method, validates matching reviewed datum and source units, preserves null, shares h=H+N. `asyncEllipsoidalTerrainSampler.ts` composes async sources, rechecks cancellation across awaits, limits 32 active queries. No changes to ECEF formulas or production consumers. Actual EGM2008 11,415 worldwide and 5,018 regional controls PASS, 2,223 null; max regional error 7.867129170335829e-10 m. Legacy EGM96 13,955 async controls PASS. Whole-grid reader remains available for construction validation. No physical accuracy or runtime performance claim.

## R61 — transport-independent vertical normalization
[Complete R61 register](milestone-1-master-repair-register-r61.txt). Both direct HTTP 206 and manifest-addressed static object 200 transport feed the unchanged authenticated native terrain and geoid samplers. Selected actual worldwide 309 and regional 265 reference queries pass on both; regional 158 valid, 107 null. Same source model and ECEF errors as selected controls; no source geometry, datum formula or physical production change. See [world reconstruction](world-reconstruction.md) for transport and publication contracts.

## R63 — bounded geoid and normalized geographical batches
`asyncGeoidUndulationGrid.sampleBatch` and `asyncEllipsoidalTerrainSampler.sampleBatch` share validated native query order and existing interpolation/datum arithmetic with scalar paths. Original coordinates are captured before awaits; normalized batch freezes its coordinate tuples before delegating to a provider, checks returned lengths and finite heights, preserves null and excludes absent terrain from geoid reads. Full actual regional 5018 scalar/batch parity, 2223 null; full global 11415 EGM2008 references PASS. No ECEF formula change, vertical offset approximation or production physical authority change. [R63 register](milestone-1-master-repair-register-r63.txt).


## R64 — actual asynchronous cross-pack vertical reference
Asynchronous masked mosaic exposes the existing DTM reference contract to `createAsyncEllipsoidalTerrainSampler`; missing terrain never receives geoid data. Independently regenerated PROJ 9.5.1 EGM2008 reference from authenticated original TIFF for 11,720 unique query positions over two R55 extracts, replayed on trimmed and overlapping layouts (23,440 total). All null coverage preserved; maximum normalized numerical discrepancy 1.9586110511227162e-10 m, not survey accuracy. Native placement, interpolation and h=H+N unchanged. Mixed-resolution/antimeridian, mesh/collision and actual physical acceptance remain outstanding.


## R65 — unchanged native and vertical numerical contract
Asynchronous chunk-frontier scheduling shares scalar nonzero-corner order and bilinear arithmetic; no geographical adjustment or datum change. Actual 5018 normalized regional results exactly equal scalar, max independent reference error 7.867129170335829e-10m; 11415 global geoid and 23440 source-derived cross-pack normalized results PASS using established PROJ references. No new survey, mesh/collision or production geodesy acceptance. [R65 register](milestone-1-master-repair-register-r65.txt).

## R67 — local candidate ellipsoid construction boundary
Actual local terrain chart accepts verified EPSG:4979 metre samples, but legacy `GeodeticCoord.altMeters`, terrain zero/water classification, channel carving, roads, building foundations, bridges and player support still share approximate ASL/ellipsoid conventions. Never feed ellipsoidal source heights into current legacy ASL height or sea-level rules independently. Candidate uses exact immutable metre grid, LocalTerrainFrame point transform and independent ECEF/ENU reference; missing coverage prevents candidate publication. Negative h is not evidence of water. Before authoritative migration establish explicit signed physical height/datum contracts for terrain, water levels/bathymetry, road/bridge/building support and collision, atomic surface handoff and mesh/contact acceptance. Numerical and CPU ray agreement is not a surveyed or live gameplay accuracy claim.

## R68 — explicit physical vertical-reference boundary (candidate)
`src/geodesy/physicalVerticalReference.ts` defines positive-up finite metres tagged EPSG:4979 (ellipsoid), EPSG:3855 (EGM2008) or EPSG:5773 (EGM96); same-location relative differences require matching datum, offsets preserve datum. Legacy unverified values are not admitted. A gravity-related height requires a matching admitted geoid contribution, an already ellipsoidal source requires null contribution (no double conversion). Both normalization adapters preserve H/N/h and source datum via the same arithmetic; existing numeric methods are compatibility views. `terrainCatalogueSession.ts` wraps detailed sampling in its existing lifetime. Actual reviewed player patch uses detailed method, stores per-vertex H/N/h Float64 arrays only for complete coverage and projects through `LocalTerrainFrame.pointEllipsoidal`. Reject inconsistent records or mixed datums; caller copies isolated. Legacy projection remains explicitly provisional and unmodified. Fresh actual 37,507 controls (33,282 valid, 4,225 null) preserve R67 positions exactly; 15,969 Belize City vertices have positive H and negative h, illustrating reference mismatch, NOT observed dry/wet classification. Original raster/PROJ independent max source 1.769e-10m, N 1.573e-13m, h 1.769e-10m. The geoid is not a tidal or surveyed water stage. Next: explicit referenced water/infrastructure levels, shared surface triangles and atomic physical authority; do not infer wetness or seat legacy structures by ellipsoid-zero threshold. See [R68 register](milestone-1-master-repair-register-r68.txt), tests/physical-vertical-reference.ts and R67 legacy differences. No live authority, geometry/collision acceptance or source resampling.


## R72 — bounded longitude chart without geographic relocation
[Complete R72 register](milestone-1-master-repair-register-r72.txt). A regional mosaic may represent negative longitude as longitude+360 in a compact chart whose cut lies in an uncovered interval greater than 180 degrees. This is periodic coordinate representation, not an elevation, datum, source sample or WGS84 ECEF transformation. Existing nonwrapping chart and conventional bounds retained; `longitudeChart` exposes the internal domain. Same-resolution integer placement, strict overlap checking, absent-node handling and source height reference unchanged. Physical terrain/water/infrastructure authority and full-globe periodic/mixed-resolution coverage are not accepted.

## R73 — regional signed meridian and nested native height selection
[Complete R73 register](milestone-1-master-repair-register-r73.txt). Exact ±180° longitude aliases identify the same WGS84 point when only one representation is inside the admitted regional chart. Adjacent exterior coordinates remain absent; complete periodic grids still require explicit duplicate-endpoint and seam validation. RHE2 explicit tier selection retains native positive-up source heights and masks, admits only identical source contracts across tiers and compares coincident coarse/fine nodes without altering their values. No vertical datum, WGS84 coordinate, ECEF or ENU transformation changed. Actual loopback catalogue test normalizes selected native detail with the existing signed geoid reference. Source node agreement alone does not validate interpolated boundary continuity, source resolution quality, water stage, road/bridge/foundation grades or live player support. Never publish a standalone mixed-resolution terrain mesh into the existing legacy height/collision authority.

### R74 — physical meridian equivalence before terrain interpolation (Experimental)
Longitude −180° and +180° identify one WGS84 meridian, not two independent terrain surfaces. A full-span native mosaic may store both endpoint columns and partial latitude coverage on either side. Shared native ownership now resolves both spellings by canonical source identity, compares all duplicated physical endpoint rows before mosaic publication and uses that owner for neighboring interpolation stencils. Standalone full-span RHE1 validates endpoints at admission; masked standalone readers check on-demand seam corners with raw native addresses unchanged. This is geographic source ownership, not ellipsoidal normalization, physical vertical reference, polar singularity resolution, LOD stitching or player/mesh/collision validation. No missing interior or latitude samples invented. Source: nativeTerrainMosaicGrid.ts, nativeTerrainMosaicOwnership.ts, regionalHeightfieldMosaic.ts, maskedTerrainMosaicOwnership.ts, maskedRegionalHeightfield.ts, asyncMaskedRegionalHeightfield.ts; regression tests/terrain-periodic-seam.ts; R74 register.

### R75 periodic sample-centre chart (research-only)
For a compatible broad same-resolution mosaic with integral native period P=360/dx and native last column P-1, the lookup domain extends one cell to index P, an alias of column 0; longitude outside the stored interval is lifted by exactly 360 degrees as needed. Existing native interpolation uses only the contributing corner nodes, so absent owners and validity masks still produce null. The chart changes no WGS84/ECEF positions, native source metres or vertical datum. The strict representable spacing/phase gate remains; no acceptance of arbitrary polar or nonnested mixed-resolution topology. See `src/world/nativeTerrainMosaicGrid.ts`, `src/world/nativeTerrainMosaicOwnership.ts`, `tests/terrain-periodic-seam.ts` and the R75 register. Live render/collision/LOD authority is unchanged.

### R76 — periodic standalone sampling contract (experimental)
Geographic longitude is conventional WGS84 [-180,180] degrees; a proved trimmed circular native axis has a logical closing cell from the last stored sample to the first physical longitude plus 360 degrees. `nativeTerrainPeriodicAxis.ts` is the shared admission rule, not a new geodetic reference or datum conversion. No virtual column may be passed to the raw source address API; only geographic sampling and its locality planning apply the alias. Missing contributing native values invalidate masked interpolation. No change to orthometric/ellipsoidal conversion, sea-level contract, infrastructure support, live collision, player or rendering authority. R76 source and geoid reference replays establish numerical consistency with prior archived controls, not independent terrain survey accuracy. Pole singularities and geographic/physical LOD transitions remain unverified.

### R77 — exact native polar topology (experimental)
At WGS84 latitude ±90°, longitude labels converge to one physical geodetic position. Native pole-row admission now checks that all source representations of that point agree within the existing format contract (RHE1 same-pack exact decoded equality and cross-pack quantization tolerance; RHE2 exact Float32/mask agreement). Only exact-pole geographic queries alias a canonical native column; ordinary nearby coordinates retain the original rectangular lattice and mask semantics. Disjoint longitude sectors and explicitly selected nested tiers compare their shared physical pole. The new admission limit is 16,384 stored pole nodes per reader, not a measurement or accuracy tolerance. No large-polar-grid bulk admission, source blending, vertical transformation, physical mesh/LOD continuity or render/collision authority is established. See `nativeTerrainPolarRows.ts`, `nativeTerrainMosaicOwnership.ts`, `tests/terrain-polar-ownership.ts` and R77 register.

### R78 — polar reference validation at native scale (experimental)
Physical exact-pole equivalence and original near-pole coverage are unchanged from R77. The admission work bound is now the existing native pack extent, rather than a separate 16,384-node cutoff. RHE2 validates contiguous native tile rows via the same canonical decoder used for ordinary sampling; raw storage and datum contracts are unchanged. The 1,296,001-column synthetic fixture represents one-arcsecond longitude placement only, with two polar latitude rows. It establishes alias and source-integrity correctness, not a surveyed polar terrain, physical mesh, LOD, sea level, infrastructure elevation or collision contract. See R78 register and `tests/terrain-polar-bulk.ts`.

### R83 conditional physical height comparisons
Construction-only: compare ATL08 ellipsoidal midpoint h and historical GNSS HAE against separately normalized DTM h=H+N using authenticated archived EGM2008 grid. Difference is observed h minus model h; no conversion of old benchmark orthometric heights, no water inference, no independent survey claim. Native and independent raster arithmetic validated with explicit masks, common-coverage subset and finite uncertainty qualification. See world-reconstruction.md and R83 register. Live physical reference and mesh/collision authority are unchanged.

### R86 local terrain publication
The 620 m local WGS84 chart, source height interpretation and physical seating remain unchanged. `microTerrainMeshTransaction.ts` stages Float32 vertices, colors, normals and bounds and validates finite encoded output before publication; no partial resident mesh mutation when the sampler or construction callback fails. R85 defect reproduced after 16 accepted vertices, then invalid sample 17: 48 changed components with unchanged update version. R86 identical control: zero changed components. `LocalEnvironment` withdraws invalid local cutout metadata and does not certify a failed revision. This is mesh/lifecycle integrity, not authoritative vertical datum integration, actual collision parity, or GPU/physical acceptance. See unified-construction.md and R86 register.

### R87 — revision-consistent detailed physical residency
The active collision registry installs prebuilt `IndexedChunk` objects after all replacement geometry and door poses are prepared. Existing local WGS84 charts and approximate legacy ASL semantics are retained; no new antimeridian/polar detailed collision chart. Nonfinite/reversed envelope bounds explicitly reject before conservative metric selection. Same-ID replacement and failure retain physical support, old door poses and resident revision until commit. Door diagnostics are subordinate to physical and visual pose publication. Retire only superseded resources; test actual CPU scene and ray probes. The R87 archived chunk comparisons preserve exact previous geometry/physical bundle bytes rather than demonstrate surveyed improvements. Full physical terrain/water/infrastructure shared reference, rendered/collision LOD and live player acceptance remain open. See unified-construction.md and R87 register.

### R88 — provisional physical water reference (Implemented locally)
A positive legacy bed elevation is not evidence of dry ground. `legacyTerrainSupport.ts` compares the final carved bed to its local mapped channel stage in the same existing approximate game metre reference; exact mapped stage equality is dry, and no geoid/ellipsoid transform is performed. The shared bank envelope is unchanged from channel carving; coastal channel stage is the existing rendered stage (+0.04 m river/canal, −0.18 m drain), inland stage includes the existing interpolated source-relative offset. Unmapped negative height retains the legacy zero water plane; buried channel excluded. Collision can retain underlying water stage while higher bridge/road/structure support wins; this separates the local water plane from support elevation. Source observations, geoid research and surveyed datum acceptance remain separate. Numeric collider/terrain interfaces are not yet fully datum-qualified; no scientific terrain authority or GPU/LOD/player acceptance. See R88 register, unified-construction.md and tests/terrain-water-support.ts.

### R89 — physical footprint and provisional terrain seating (Implemented locally)
`TerrainSample.elevationMeters` is explicitly documented as legacy-game-asl, not a reviewed geoid or ellipsoid datum. Local mesh seating consumes the R88 dry classification; elevation relative to zero cannot distinguish a mapped dry bank from a submerged inland bed. Explicit stage contradictions reject. `surfaceTopElevation.ts` centralizes triangle/analytic strip and annulus top evaluation, used by both physical grounding and ground-top seating in `worldCollisionSystem.ts`. Seating remains a visual-only downward cap with existing 8 cm offset; distinct highest reachable collider vs lowest ground top arbitration is intentional. Analytic finite endpoint reach 0.28 m retained. No complete datum-qualified surface publication, polar collision chart or terrain render/collision surface parity claim. See unified-construction.md, tests/micro-terrain-seating.ts, complete R89 register.

### R90 — legacy stage semantics at planetary and player boundaries
Terrain sample heights remain provisional `legacy-game-asl` metres, not scientifically normalized ellipsoidal heights. Shared stage validation never promotes dry ground based on height sign and rejects inconsistent wet metadata. Detailed vertex ECEF remains projected using the legacy height convention; separate displacement along geodetic normal represents local water stage only. Actual Macal four-level replay confirms encoded positions and lifted stage against independent projection of sampled values. Camera endpoint floor and spawn eligibility use the same stage, not an assumed sea plane. Scientific datum migration, source independence and complete physical authority/LOD remain unverified.

### R93 — shared camera terrain metrics (uncommitted)

Physical camera queries use `GeospatialPipeline.samplePhysicalTerrain` → `sampleTerrainCore` → `terrainWaterStage`. All heights remain in the same provisional positive-up legacy game ASL reference. For bed `b`, camera altitude `h`, classified wet stage `s`: AGL = max(0,h−b); dry minimum = b+2.2 m; wet minimum = b+2 m; submerged iff b ≤ h < s and a valid wet stage exists. Measurement anchor = s for wet, b for dry. Source failures reject destination publication. No new vertical-datum admission, tide model, surveyed validation or bridge/structure camera sweep. Existing untagged negative wet fallback remains zero; known dry classification is respected, not inferred independently by the camera. `tests/free-flight-stage.ts` validates signed stages, projection/rebasing and actual Macal archived samples.


### R94 — signed height references and initialization isolation (uncommitted)
Maintain WGS84 ECEF/ENU geometry, provisional legacy positive-up ASL bed/stage, AGL=max(0,alt-bed), nearest clearance=min(AGL,abs(alt-stage)) for wet classification or AGL on dry land. Never convert a negative dry bed to zero. Aerial marker elevation is classified surface+38 m. Automatic flight speed retains existing multiplier and cap, using nearest clearance. Camera idle bed seating preserves commanded travel. Found atlas-first TDZ from constants.ts→americasAtlas.ts→geodesy→constants.ts; extracted exact ordered presets to geospatial/locationPresets.ts and updated devDrawerView.ts. Tests location-preset-initialization.ts verifies 172 presets and independent initialization; no physical constants changed. No surveyed datum conversion or native heightfield admission.


### R96 — resident dry support, provisional reference retained
LocalTerrainSurface uses exact resident Float32 ENU triangles, WGS84 normal ray, signed provisional game height reference and a shared clip core. Both projected tangent position and interpolated grid position must be inside the admitted core, with nearest CPU canal-mask admission and all-dry triangle vertices. Infrastructure retains existing priority. Wet bed/stage and nonadmitted raw fallback are unchanged. Independent mesh rays verify numerical consistency, not datum or real-world accuracy; archive mixed shoreline differences remain open. See unified construction and R96 register.


## R110 independent source scale screen
The offline `scripts/narco/auditArchivedRoadBuildingConflicts.py` uses WGS84 source degrees, caller-selected metre CRS (Belize EPSG:32616) and WGS84 inverse lengths; distinct from runtime `localWgs84Metric` and `ChunkGeodeticProjection`. Projected areas/widths are screening estimates with projection and source uncertainty. Archived road width fields are not cadastral evidence. Do not scale Earth, fit source geometry blindly or infer parcels from residual space. Fresh `world-metric-scale.ts` and `downtown-scale.ts` remain independent finite reference controls; full survey and physical source-to-mesh census are not accepted.


## R112 — Mandatory binary64 precision gate

Owner directive: 64-bit mandatory everywhere, no 32-bit exception approved. See [complete precision audit and migration gate](numeric-precision-audit.md). Phase 1 now includes explicit precision tracing and versioned data migration planning. Strict gate FAIL/BLOCKED; renderer replacement and nonphysical encoded-format scope require architectural decision. Preserve R110/R111 repairs and all 139 requirements/118 aliases. No runtime migration or physical acceptance claimed.


## R127 — enforced orientation execution contract

R127 reproduces an exact-sign contract violation under a non-nearest FP mode: R126 yields +1 instead of zero for two identical represented points under FE_TOWARDZERO. New `std::fegetround()` guard rejects all unsupported modes before orientation arithmetic and leaves caller mode unchanged. New regression fails R126, passes R127; all 15 native configurations PASS, 407,304 rational oracle checks with zero mismatches, 3 rounding-mode controls per orientation configuration. Source-only 9 geometry + 3 units, world 5382/5382, release consistency, precision negative controls and synthetic recovery PASS. Strict precision FAIL; full locked R127 web/strict test/browser/GPU/actor gates NOT RUN. No geometry, assets, dependencies, version or deployment changes. Exact R122 GitHub/Cloudflare baseline verified. [Current handoff](continuation-state.md).

[Complete R127 register](milestone-1-master-repair-register-r127.txt).


## R136 — represented native terrain axes

The native terrain grid now rejects collapsed represented axes and performs exact source-node sampling. This does not qualify source elevations or replace the native solid triangle index for support.

[Audit](r136-terrain-axis-audit.md) · [Evidence](r136-terrain-axis-evidence.txt) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r136.txt).


## R137 — scoped continuation

WGS84 toEcef rejects non-nearest mode before projection; terrain patch assembly rejects leaked callback mode before further node work. No datum inference or physical actor integration. [Audit](r137-terrain-rounding-audit.md) · [Evidence](r137-terrain-rounding-evidence.txt) · [Complete register](milestone-1-master-repair-register-r137.txt).


## R138 — scoped continuation

TriangleIndex and renderer enforce the existing geodesy/terrain rounding contract. Physical probe inherits traceImpl guard. Diagnostic packet tests independently preserve visible/solid separation, not actor collision acceptance.

[Audit](r138-spatial-role-audit.md) · [Evidence](r138-spatial-role-evidence.txt) · [Full register](milestone-1-master-repair-register-r138.txt).


## R166 layered support and hosted closure

R166 global legacy L3 vertical contact: apply reach before triangle max, choose ground min, preserve per-face slab contact predicates and spawn/cover policy. No source/coordinate/metric, actual physical footprint or datum change; multi-height controlled fixture proves grouping invariance only. North Front raw terrain below road is not a collider absence.

[Audit](r166-layered-support-audit.md) · [Evidence](r166-layered-support-evidence.txt) · [R165 hosted evidence](r165-hosted-validation-evidence.txt) · [Register](milestone-1-master-repair-register-r166.txt).


## R168 — finite vertical selection contract

Directional grounding requires finite current altitude before any registry lookup; explicit interval endpoints must be finite and ordered, equal endpoints valid, omitted endpoints unbounded. Actual triangle tops admitted before reduction, preserving grouped/split invariance and the 0.32 m reach threshold. Spawn remains explicitly distinct. No change to approximate legacy datum, projection, geometric dimensions or slab contact arithmetic. Invalid state throws RangeError; caller recovery/physical data qualification remain open. [R168 audit](r168-vertical-query-audit.md) · [Evidence](r168-validation-evidence.txt) · [Dependency delta](r168-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r168.txt) · [Map](generated-file-map.md).


## R169 — shared public collision-query domain

Canonical WGS84 latitude +/-90 and longitude +/-180, finite signed height and finite nonnegative radius/margin required before lookup. Empty registry does not waive admission. Exact canonical pole and seam endpoints may be admitted; detailed local chart support remains limited. Explicit spawn ignores only its unused directional altitude; zero-radius and negative-elevation queries remain valid. Direct low-level helpers/collider data and caller recovery are separate contracts. No datum, scale or reach change. [R169 audit](r169-collision-query-audit.md) · [Evidence](r169-validation-evidence.txt) · [Dependency delta](r169-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r169.txt) · [Map](generated-file-map.md).


## R172 — analytic physical-top contract

Canonical query coordinates and ordered selection apply before all top calculations. Legacy disk/strip calculations admit finite positive metres-per-degree scales, used canonical coordinates, signed finite elevations and nonnegative extents (annulus inner ≤ outer). Nonfinite derived projection/station/distance/selected elevation rejects explicitly. Actual triangles retain priority; unused analytic metadata is not a direct-query operand, but index publication owns its used fields. No geodesy formula change, polar/seam solution, full collider admission or visual acceptance. [R172 audit](r172-analytic-surface-audit.md) · [Evidence](r172-validation-evidence.txt) · [Dependency delta](r172-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r172.txt).


## R173 — detached spatial index admission

Validate canonical typed geometry before cell allocation, including finite signed elevations, nonnegative extents, ordered volume intervals/annuli and finite triangle vertices. Reuse shared physical-query admission. Reserve safe integer ranges before all four collider loops; reject rather than truncate excessive rectangles. Provisional caps: 65536 cells/collider, 2000000 primary references/build. Existing nonpolar, nonwrapping chart limitations and packed key domain remain. Geometry topology, ring-envelope agreement, immutable prepared index ownership and real-world source accuracy remain open. [R173 audit](r173-index-admission-audit.md) · [Evidence](r173-validation-evidence.txt) · [Dependency delta](r173-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r173.txt).


## R174 — immutable L3 physical ownership

Construction geometry remains mutable until the detached builder copies its plain-data bundle. The owned graph is recursively frozen and validated, cell membership sealed behind a private Map lookup, and only completed builder-issued indexes are admitted by the registry. Read-only CollisionBundleSnapshot and ReadonlySpatialCell express the ownership contract. No change to dimensions, coordinates or source geometry; snapshot overhead, revision freshness, ring-envelope consistency, derived overflow, query-radius coverage and seam/pole charts remain unverified. [R174 audit](r174-prepared-index-audit.md) · [Evidence](r174-validation-evidence.txt) · [Dependency delta](r174-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r174.txt).


## R175 — cumulative collision integration

Full exact R174 executable tree geometry runner 218/218 PASS, including all new admission/ownership fixtures and actual bridge/road/building/vehicle and neighborhood transactions. Strict precision inventory still FAIL/BLOCKED (26 runtime candidate files, 262144 legacy samples, 821 national lower saturations). No measured source/visual acceptance or changed permanent assets; ring-envelope consistency, derived arithmetic, query radius, revision freshness and resource profiling remain open. [R175 audit](r175-release-audit.md) · [Evidence](r175-validation-evidence.txt) · [Complete register](milestone-1-master-repair-register-r175.txt).


## R193 cumulative release gate

R193 / v0.1.146-alpha cumulative R191–R193 source release (2026-12-12 America/Belize). R190 f18f21e137dfc307acd5f52ec3aa53bff7e63371 hosted build 45efa912-807b-4a6e-94f5-fe6ac2ee0d4f FAIL 233/235; R187 73ccf278b504e2e3075adfe7c3be9d6a633f3c38 remained deployed at preparation (Worker d6fb574a-9c9a-46fe-be1f-e402abb77c45 100%). R191 historical actual pinned Three/BVH repaired both constructor-bypassing fixtures; 15/15 scoped tests. R192 exact tree and archive identities reverified. R193 fresh 69,345 LRU controls, 618,730 bounded/unbounded versus frozen R190 metric comparisons (118,450 rejections, 323,758 eligible), mutation control (old self-comparison PASS on reversed sign, new FAIL), scoped strict tsc and runner syntax PASS. Local metric uses archived geodesy excerpts; no full pinned application or archived index rerun. Source archive and binary dependencies located but raw access blocked; unchanged hosted full gates required before deployment. 237 registered suites, no removed tests. Source release not deployment/owner acceptance. World entry 5–10 min owner report OPEN; no end-to-end speedup measured. 8/139 historical partial, 0/139 formal, 118 aliases; source registry last 5/20; strict precision FAIL/BLOCKED historically. No permanent asset/dependency change. R194 first uncommitted round: verify exact hosted terminal result, repair failures before further features; profile whole actor entry only after release gate. No ETA.

[r193-release-audit.md](r193-release-audit.md) · [r193-validation-evidence.txt](r193-validation-evidence.txt) · [r193-dependency-delta.md](r193-dependency-delta.md) · [milestone-1-master-repair-register-r193.txt](milestone-1-master-repair-register-r193.txt) · [r192-hydrology-query-audit.md](r192-hydrology-query-audit.md) · [r192-validation-evidence.txt](r192-validation-evidence.txt) · [r192-dependency-delta.md](r192-dependency-delta.md) · [milestone-1-master-repair-register-r192.txt](milestone-1-master-repair-register-r192.txt)
