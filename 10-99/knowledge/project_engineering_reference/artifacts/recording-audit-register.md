# R178 — current engineering increment

R178 two owner videos: new missing-body and coastline distortion, prior speed improvement acknowledged. See exact hashes and sampled observations in audit; A07/A10/A12 remain partial, new camera policy and streaming demand implemented, browser acceptance open.

[Audit](r178-orbit-audit.md) · [Evidence](r178-validation-evidence.txt) · [Dependency delta](r178-dependency-delta.md) · [Current handoff](continuation-state.md).

## Prior record

# Full recording audit register — 118 tracked requirements

[Hub](../README.md) · [Planetary continuity and exact evidence](planetary-continuity.md). Scope derived from the owner recording audit, 2026-11-27. Items mix observed defects, hypotheses and quality targets. No owner acceptance or complete closure asserted. Source references are subsystem candidates, not proof of complete causal relationships.

## A — Planetary rendering

Source anchors: terrainQuadtree.ts, terrainMaterial.ts, localEnvironment.ts, oceanSystem.ts. See [source inventory](source-inventory.md) and generated current-revision map.

| ID | Requirement | Current evidence/disposition |
|---|---|---|
| A01 | Land disappears during ascent | Parent retention + patch handoff; runtime open |
| A02 | Ocean/background visible beneath inland infrastructure | Ocean handoff revised; visual open |
| A03 | Land returns after disappearance | Atomic frontier; runtime open |
| A04 | Abrupt local/planet terrain handoff | Matched shrinking cutout; visual open |
| A05 | Infrastructure without supporting land | Coverage and water fixes; visual open |
| A06 | LOD coverage gaps | Terrain selection fixtures PASS; rendered coverage open |
| A07 | Irregular coast shapes | Remove synthetic shoreline noise; geography open |
| A08 | Infrastructure altitude visibility thresholds | OPEN — investigation, evidence or implementation required |
| A09 | Depth precision and overlapping flicker | OPEN — investigation, evidence or implementation required |
| A10 | Detail to distant imagery continuity | Terrain water/material handoff; visual open |
| A11 | Atmosphere to space continuity | OPEN — investigation, evidence or implementation required |
| A12 | Full surface-space-surface journey | Continuous browser case authored; NOT VERIFIED |

## B — Performance

Source anchors: terrainCoverage.ts, terrainQuadtree.ts, narcoChunk3dManager.ts. See [source inventory](source-inventory.md) and generated current-revision map.

| ID | Requirement | Current evidence/disposition |
|---|---|---|
| B01 | Extended aerial stalls | CPU budget + revision fix; profiling open |
| B02 | HUD altitude plateau | Frame time diagnostics; root cause unmeasured |
| B03 | Downward flicker | Hysteresis and continuity; visual open |
| B04 | Synchronous mesh building | Elapsed synchronous budget; workers open |
| B05 | 900 m chunk rebuild burst | Stable 3x3 radius; distant LOD open |
| B06 | Queue reconstructed each frame | OPEN — investigation, evidence or implementation required |
| B07 | Allocation/disposal churn | OPEN — investigation, evidence or implementation required |
| B08 | GPU upload stalls | OPEN — investigation, evidence or implementation required |
| B09 | Distant building detail | OPEN — investigation, evidence or implementation required |
| B10 | Vegetation/fence/marking aliasing | OPEN — investigation, evidence or implementation required |
| B11 | Floating-origin inconsistencies | Flight orientation and exact projections; runtime open |
| B12 | Predictive streaming | OPEN — investigation, evidence or implementation required |

## C — Flight

Source anchors: freeFlightController.ts, earthSceneScript.ts, terrainQuadtree.ts. See [source inventory](source-inventory.md) and generated current-revision map.

| ID | Requirement | Current evidence/disposition |
|---|---|---|
| C01 | Continuous physical flight | Continuous input case authored; NOT VERIFIED |
| C02 | Smooth acceleration/deceleration | OPEN — investigation, evidence or implementation required |
| C03 | Frame-stall discontinuities | Actual speed/distance and frame metrics; stalls open |
| C04 | Geodetic altitude | Geodetic altitude implemented; typecheck PASS at 77bac5d |
| C05 | Local-normal orientation | Same-frame orientation implemented |
| C06 | Origin shifts | Floating origin unchanged; continuous case records shifts |
| C07 | Geographic tracking | Continuous case checks coordinates; NOT VERIFIED |
| C08 | Predictive descent loading | OPEN — investigation, evidence or implementation required |
| C09 | Earth curvature/horizon | OPEN — investigation, evidence or implementation required |
| C10 | Atmospheric density/scattering | OPEN — investigation, evidence or implementation required |
| C11 | Stars/sun/limb | OPEN — investigation, evidence or implementation required |
| C12 | Developer vs spacecraft physics | HUD no longer labels altitude as orbit |

## D — Overpass

Source anchors: chunkPedestrianBridge.ts, pallottiBridgeProfile.ts, worldCollisionSystem.ts. See [source inventory](source-inventory.md) and generated current-revision map.

| ID | Requirement | Current evidence/disposition |
|---|---|---|
| D01 | All switchbacks traversal | 3062 centreline fixture steps PASS; actual player open |
| D02 | Jump/landing every deck | OPEN — investigation, evidence or implementation required |
| D03 | Full-width deck parity | 376 actual-frame fixture triangles PASS; owner open |
| D04 | Railing joints | Shared rail endpoints implemented; visual open |
| D05 | Protective fence extent | Provisional tall fence extended earlier; reference extent open |
| D06 | Deck thickness/underside | OPEN — investigation, evidence or implementation required |
| D07 | Support columns | OPEN — investigation, evidence or implementation required |
| D08 | Ramp/sidewalk transitions | OPEN — investigation, evidence or implementation required |
| D09 | Landing dimensions | Level switchback profile, 44° fixture acceptance PASS; dimensions open |
| D10 | Lighting | OPEN — investigation, evidence or implementation required |
| D11 | Underpass clearance | OPEN — investigation, evidence or implementation required |
| D12 | Concrete/steel materials | OPEN — investigation, evidence or implementation required |
| D13 | Fence collision during jump | Finite contacts implemented; actual jump coverage open |
| D14 | Actual grade/width survey | Fixture grade PASS, survey open |

## E — Pallotti

Source anchors: chunkBuildingBuilder.ts, source research. See [source inventory](source-inventory.md) and generated current-revision map.

| ID | Requirement | Current evidence/disposition |
|---|---|---|
| E01 | Full height fence | OPEN — investigation, evidence or implementation required |
| E02 | Fence alignment/elevation | OPEN — investigation, evidence or implementation required |
| E03 | Posts/foundations/materials | OPEN — investigation, evidence or implementation required |
| E04 | Footprints/wings | OPEN — investigation, evidence or implementation required |
| E05 | Heights/floors | OPEN — investigation, evidence or implementation required |
| E06 | Roofs | OPEN — investigation, evidence or implementation required |
| E07 | Windows/doors/columns | OPEN — investigation, evidence or implementation required |
| E08 | Grounds | OPEN — investigation, evidence or implementation required |
| E09 | Signage | OPEN — investigation, evidence or implementation required |
| E10 | Landscaping | OPEN — investigation, evidence or implementation required |
| E11 | Grounding | OPEN — investigation, evidence or implementation required |
| E12 | School approach | OPEN — investigation, evidence or implementation required |

## F — Drainage

Source anchors: chunkChannelGeometry.ts, localEnvironment.ts, localCanalMask.ts. See [source inventory](source-inventory.md) and generated current-revision map.

| ID | Requirement | Current evidence/disposition |
|---|---|---|
| F01 | Disconnected sections | OPEN — investigation, evidence or implementation required |
| F02 | Isolated water polygons | OPEN — investigation, evidence or implementation required |
| F03 | Land intrusion | Projected local patch/canal mask; runtime open |
| F04 | Wall heights/alignment | OPEN — investigation, evidence or implementation required |
| F05 | Open/covered transitions | OPEN — investigation, evidence or implementation required |
| F06 | Crossings | OPEN — investigation, evidence or implementation required |
| F07 | Rail continuity/openings | OPEN — investigation, evidence or implementation required |
| F08 | False support | Existing geometry fixtures PASS; full traversal open |
| F09 | Sidewalk edges | OPEN — investigation, evidence or implementation required |
| F10 | Water color/depth | OPEN — investigation, evidence or implementation required |
| F11 | Outlets/culverts | OPEN — investigation, evidence or implementation required |
| F12 | Adjacent ground elevation | Exact patch and infra support alignment; runtime open |

## G — Roads

Source anchors: chunkRoadBuilder.ts, chunkCorridorTopology.ts. See [source inventory](source-inventory.md) and generated current-revision map.

| ID | Requirement | Current evidence/disposition |
|---|---|---|
| G01 | Roundabout connections | OPEN — investigation, evidence or implementation required |
| G02 | Asphalt overlaps | OPEN — investigation, evidence or implementation required |
| G03 | Lane widths | OPEN — investigation, evidence or implementation required |
| G04 | Lane markings | OPEN — investigation, evidence or implementation required |
| G05 | Crosswalk placement | OPEN — investigation, evidence or implementation required |
| G06 | Sidewalk intersections | OPEN — investigation, evidence or implementation required |
| G07 | Curb height/shape | OPEN — investigation, evidence or implementation required |
| G08 | Driveways | OPEN — investigation, evidence or implementation required |
| G09 | Grass wedges | OPEN — investigation, evidence or implementation required |
| G10 | Connecting road shapes | OPEN — investigation, evidence or implementation required |
| G11 | Traffic islands | OPEN — investigation, evidence or implementation required |
| G12 | Elevation transitions | OPEN — investigation, evidence or implementation required |
| G13 | Asphalt filtering | OPEN — investigation, evidence or implementation required |
| G14 | Signs/furniture | OPEN — investigation, evidence or implementation required |

## H — Monument

Source anchors: nationalFlagsMonument.ts, chunkRoundaboutBuilder.ts. See [source inventory](source-inventory.md) and generated current-revision map.

| ID | Requirement | Current evidence/disposition |
|---|---|---|
| H01 | Sculpture geometry | OPEN — investigation, evidence or implementation required |
| H02 | Pedestal proportions | OPEN — investigation, evidence or implementation required |
| H03 | Stone/metal materials | OPEN — investigation, evidence or implementation required |
| H04 | Flagpole count/height | OPEN — investigation, evidence or implementation required |
| H05 | Flag design/cloth | OPEN — investigation, evidence or implementation required |
| H06 | Landscaping/pathways | OPEN — investigation, evidence or implementation required |
| H07 | Curbs/paint | OPEN — investigation, evidence or implementation required |
| H08 | Monument collisions | OPEN — investigation, evidence or implementation required |
| H09 | Species/placement | OPEN — investigation, evidence or implementation required |
| H10 | Shadows | OPEN — investigation, evidence or implementation required |
| H11 | Street furniture | OPEN — investigation, evidence or implementation required |
| H12 | Reference dimensions | OPEN — investigation, evidence or implementation required |

## I — Character

Source anchors: characterController.ts, humanRig.ts, cameraArm.ts, cameraObstruction.ts. See [source inventory](source-inventory.md) and generated current-revision map.

| ID | Requirement | Current evidence/disposition |
|---|---|---|
| I01 | Human appearance | OPEN — investigation, evidence or implementation required |
| I02 | Walk/run animation | OPEN — investigation, evidence or implementation required |
| I03 | Acceleration/stopping animation | OPEN — investigation, evidence or implementation required |
| I04 | Foot placement | OPEN — investigation, evidence or implementation required |
| I05 | Foot IK | OPEN — investigation, evidence or implementation required |
| I06 | Jump/landing animation | OPEN — investigation, evidence or implementation required |
| I07 | Camera penetration | Camera obstruction implementation pending validation |
| I08 | Third-person collision avoidance | Sampled finite camera sweep, regression pending |
| I09 | Character mesh penetration | OPEN — investigation, evidence or implementation required |
| I10 | Surface interaction | OPEN — investigation, evidence or implementation required |
| I11 | Locomotion transitions | OPEN — investigation, evidence or implementation required |
| I12 | Camera stability | Same-frame flight orientation and camera checks; smoke open |

## J — Visual fidelity

Source anchors: worldMaterialLibrary.ts, atmosphereSystem.ts, oceanSystem.ts. See [source inventory](source-inventory.md) and generated current-revision map.

| ID | Requirement | Current evidence/disposition |
|---|---|---|
| J01 | Lighting/shadows | OPEN — investigation, evidence or implementation required |
| J02 | Materials | OPEN — investigation, evidence or implementation required |
| J03 | Vegetation | Foliage allocation/projection repaired; actual species open |
| J04 | Architecture | OPEN — investigation, evidence or implementation required |
| J05 | Water | Water handoff revised; visual open |
| J06 | Atmosphere | OPEN — investigation, evidence or implementation required |


Count correction: the ten original categories contain 118 entries, not 122. All enumerated IDs are retained; no scope was removed.


## Owner recording follow-up — 2026-11-27 21:42 America/Belize

**Status: owner gameplay acceptance FAIL; deployed revision NOT VERIFIED.** The earlier 21:07 recording re-upload is byte-identical (SHA-256 7ca84d31f116db52629a024a6d4928e396b49867618e54d09bbfe55badc3eeca, 114.7 s). The new 58.3333 s recording has no visible release SHA. Source baseline e7d1be41d42298686846447def88ff05da12d470: engineering run 46102054954 PASS, knowledge run 46102054876 PASS; browser run 46102054897 local 22 PASS/6 FAIL/1 NOT VERIFIED, live release identity access denied. Do not attribute the owner recording to the repaired SHA or reopen owner testing solely from engineering PASS.

| Owner time | Observed result / acceptance obligation |
|---|---|
| 0–6 s, North Front Street near rounded 17.4963 N, -88.1874 | HUD 0.1 to -2.0 m ASL, swim; camera below visible infrastructure. Reproduce bank/sidewalk/approach support, distinguish legitimate water entry from collision loss using exact coordinates and contact triangles. |
| 8–16 s, same crossing | HUD 1.1, 0.9, then -1.2 m ASL swim under North Front Street (Bridge) at 12 s; at 16 s near 0 m ASL walk. Visible overlapping deck/terrain and disjoint concrete/rail elements. Actual player altitude/state failure, not camera-only. |
| 19–35 s | Player jumps to 2.1 m and sprints at 2.2–2.4 m ASL; irregular pavement, sidewalk joins, terrain wedges. |
| 37–45 s, Queen Street/Swing Bridge/Albert Street | 3.3 m ASL at 39 s, 6.8 m at 42 s on raised pedestrian structure; returns to 2.2 m on Albert Street. Incorrect generic elevated footways remain. |
| 45–58 s, Albert/Carl Lindberg Rogers Street | Building/sidewalk alignment, irregular pavement boundaries and generic architecture remain visually unacceptable. |

**Confirmed source cause of the Swing Bridge arches:** persisted chunk bz_r89_c58 contains vehicular bridge w_29371236 (secondary, named Swing Bridge, raw width 7 m) and parallel footways w_1075806123, w_1249368644 (both bridge=true, unnamed, raw width 2.2 m). Approximate local projection of mapped footway centres places them about 3.5–3.8 m from carriageway centre. chunkRoadBuilder.ts bridge pass dispatches all three separately; chunkBridgeBuilder.ts routes the footways into chunkPedestrianBridge.ts, which imposes generic 5.35 m clearance, independently of vehicular deck and existing integral sidewalks. The preceding open-top vehicular fix does not correct this route. Preserve source ways, reconstruct a single historic bridge assembly with integral side walkways and no duplicate independent elevated surfaces; validate mesh/collision, mapped positions and attachment transitions. Do not globally disable pedestrian overpasses.

**Research:** JICA Preparatory Survey for the Project for the Replacement of the Swing Bridge in Belize, final report, Fig. 2-2-2 (printed p. 2-5), https://openjicareport.jica.go.jp/pdf/12394235.pdf, extracted cross-section describes existing 5.60 m carriageway, 1.54 m sidewalks, approx 9.5 m overall width (section on alignment); screenshot retrieval failed, verify dimension placement before adopting full section. Historic photos https://belizing.com/3/Belize-City-Swing-Bridge/ and https://lovefm.com/historic-belize-city-swing-bridge-set-for-replacement-with-japans-assistance/ show low integral walkway rails, not elevated independent arches. November 4 2026 report https://lovefm.com/temporary-swing-bridge-crossing-80-complete-traffic-delays-expected/ describes temporary crossing still under construction; do not substitute future replacement geometry for historical baseline without an explicit epoch decision.

**Open work:** full actual North Front bridge approach and both sidewalk routes, independent mesh/collision probes and six-wheel contacts; actual player walk/run crossing both directions without false swimming, test true water entry as negative control; integrate the three Swing Bridge source ways, add real-chunk regression (not isolated vehicular bridge), check width/approach datum and actual player crossings; public exact-release identity and live smoke. No new source repair claimed by this audit.

### Repair implementation — v0.1.1-alpha

Implemented exact-ID integrated Swing Bridge footway dispatch (swingBridgeAssembly.ts, chunkBridgeBuilder.ts, chunkCorridorTopology.ts) with provisional historical cross-section and matching sidewalk top triangles; new tests/swing-bridge-assembly.ts exercises three actual source features on controlled DEM. North Front short canal bridge now emits sidewalks irrespective of endpoint terrain; 0.16 m matched step and no fake bridge-only junction trim. Nearest waterway selected by distance. Actual approaches, canal extent, full route and all other open owner findings remain unverified. See root CHANGELOG.md; no source data overwritten. Full CI pending.

## Owner recording — 2026-11-27 21:52 America/Belize (75.67 s)

Visible HUD version v0.1.1-alpha throughout; exact deployment SHA NOT VERIFIED. Swing Bridge integrated yellow walkway visibly improved. Owner acceptance FAIL: sampled HUD around 2 s Queen Street 17.4956,-88.1870 -1.3 m swim; 10 s Swing Bridge 1.9 m run; 14–18 s Queen/North Front -0.2 m walk/run beneath infrastructure; 26–34 s water-colored depressions beside pavement; 50–54 s North Front crossing 17.4963,-88.1873/4 1.9–2.0 m sprint/fall; 58–62 s -1.1 m swim; 70–74 s 1.1–1.2 m run/idle at 17.4964,-88.1873 with visible transverse concrete. HUD coordinates rounded, not exact mesh probes.

v0.1.2-alpha targeted implementation: channelRoadClearance.ts finite wall/road overlap added to markWaterwayCrossings; chunkChannelGeometry.ts submerges lower wall and shares bed datum; channelTerrainProfile.ts constrains retained channel carving to wet footprint; narcoHydrology.ts suppresses lower Haulover seed after exact rw_947451685 hydration; chunkRoadBuilder.ts keeps short positive ribbons; chunkRoadMarkings.ts grade-following lines. Actual packaged North Front source fixture tests/channel-road-continuity.ts probes bank surfaces; full real DEM crossing and player acceptance not established. Source data unchanged. Validation pending.

## v0.1.3-alpha — closure gate / source repair

Actual packaged road ownership evidence: w_30751890 is present in bz_r89_c57, bz_r89_c58 and bz_r90_c57; only bz_r89_c58 contains w_1092725323, w_1092725322 and rw_1092724525. Prior lexical ownership selected bz_r89_c57; different local topology at shared abutment is a confirmed source defect. New chunkRoadOwnership.ts prefers exact connected bridge context and retains deterministic fallback. Node quantization now matches source six-decimal precision; parallel and artificial interior endpoints cannot create T-junction cuts. Generic bridge parapets follow grade in mesh and barrier heights. New tests/north-front-real-crossing.ts uses real packaged DEM/hydrology, resident owner emission, 15 cm support and independent mesh probes across road and two sidewalk transects, and 25 cm truck fit. This is a hard regression gate, not actual UI locomotion or owner visual acceptance. Prior v0.1.2-alpha engineering PASS, local browser 29 PASS/2 FAIL, public release NOT VERIFIED. Full closure requires: exact route positive/negative probes, owner or independently reviewed visual evidence for each recorded road/terrain location, actual player/truck movement and exact live release. No defect marked resolved solely from source edits.

## v0.1.4-alpha — North Front sidewalk seam remediation

v0.1.3-alpha engineering run 46107333954 FAIL: geometry 18/19; real crossing 750 sequential foot probes, 105 failed checks, 150 truck steps completed. Example at d=6.573 m, side=-3.65, previous 2.04375 m ASL, canal bed -2 m. Failures can cascade after a single support loss; not 105 independently confirmed holes. Owner screenshot subsequently showed public v0.1.2-alpha; public exact SHA denied. New northFrontLanding.ts derives shared endpoint miters from exact source ways w_30751890, w_1092725323, w_1092725322; road and bridge top surfaces use them. roadSidewalkSpans.ts replaces deleted landing approach sidewalk intervals with lowered paved aprons, using existing cut intervals and provisional 0.6 m ramp transition. Existing ordinary sidewalks unchanged. chunkRoadMarkings.ts supports independent endpoint curb step. Original real crossing gate retained and augmented with independent spawn/mesh diagnostic and failure-group counts. tests/north-front-landing.ts exercises join and interval contracts. CI pending; no complete closure claimed. Oversized topology module remains mandatory refactor candidate; no source geography relocated.

## Owner recording — 2026-11-27 22:49 Belize (265.633 s), v0.1.4-alpha

66 sampled views plus enlarged HUD. 0–24 s North Front Street pavement gaps, exposed bridge foundations and canal-wall geometry; 24–44 s Hydes Lane/New Road buildings over apparent water, banks; 44–64 s New Road/Queen Street generic facades/setbacks; 64–80 s North Front/Swing waterfront; 80–118 s Carl Lindberg Rogers/Water Lane building-road conflicts, jutting sidewalks, markings; 118–188 s Albert Street repeated junction gaps, grass wedges, generic commercial frontage; 188–208 s atlas transition; 208–214 s Belcan Flag Roundabout; 214–232 s Princess Margaret Drive exposed drainage, HUD at approx 228 s 17.5051,-88.1964 -0.8 m ASL run; 236 s 1.9 m fall; 244–265 s run/sprint near median, inconsistent water/land boundaries. First ~188 s largely free-flight; penetration in free flight is NOT proof of character collision failure. Rounded HUD coordinates are not exact probes.

Actual source pack r9_c5, bz_r90_c57: nearest detailed drain rw_1297755939 approx 1.84 m from rounded point (unmeasured default 0.9 m width, legacy raw width 6); footway w_1075585378 approx 3.23 m; road w_376125506 approx 8.82 m, corrected central canal rw_553113466 farther away. Rounding uncertainty exceeds these distances; cannot assert exact drain entry or whether real drain covered. Do not blanket cover open channels. Existing median boxes were level at midpoint while collider interpolated different endpoint datum and rounded caps; drain cover strip likewise not exact finite slab. v0.1.5-alpha replaces both with exact emitted top triangles and grade-following median geometry. New tests/median-drain-parity.ts synthetic positive/negative probes and actual source identity check, not full route. All remaining recorded defects open. v0.1.4-alpha North Front real DEM 750 probes and 150 truck steps zero failures, 20/20 geometry PASS, owner new footage confirms visible version; exact live SHA not independently verified.

## Owner recording — 2026-11-27 22:59 Belize (48.1 s), v0.1.5-alpha

24 two-second views and HUD crops. 0–22 s Albert Street, Albert West, South Street: roadway overlaps with facades/steps, inconsistent sidewalks/grass setbacks, generic facades, markings. 24–26 s median/curve and white edges; 28 s Swing Bridge underwater jagged terrain at -1.4 m ASL; 30–32 s Queen Street; 34 s New Road 49.7 m ASL, 36 s 246.9 m, 38–44 s 321.7 m near 17.4999,-88.1895, apparent extensive urban flooding and sharp distant boundary; 46 s Douglas Jones Street 390.8 m. All sampled HUD Free-Flight; no actual player fall-through established. Stationary samples may be intentional; profiler evidence required. ENG-01–12 register in conversation: obstruction, widths, sidewalk gaps, generic facades, paint, junctions, underwater mesh, Queen frontage, aerial flood, LOD boundaries, possible stall, street details. All owner acceptance open.

v0.1.6-alpha: urbanTerrainPolicy.ts, geospatialPipeline.ts, terrainTile.ts, terrainQuadtree.ts, terrainMaterial.ts, oceanSystem.ts, earthSceneScript.ts share urban hydrology, bounded stale tile replacement, local water handoff. buildingRoadClearance.ts and building emitters constrain projected stairs/columns, roadMarkingPolicy.ts suppresses provisional opposing lines on narrow exact ways/explicit single lane. Source dimensions and coordinates unchanged. Tests urban-engine-continuity.ts actual DEM 625 samples plus negative/positive policy fixtures; GPU flood cause not independently reproduced. Building envelope/collider conflicts, corner pavement and individual facades remain open. Prior v0.1.5-alpha engineering and Cloudflare check PASS, public identity failed, local smoke running at baseline inspection.

## v0.1.7-alpha — ENG-09/ENG-10 terrain cache continuation

v0.1.6-alpha engineering 46110320405 and knowledge 46110320406 PASS; 22/22 geometry suites, 625 LOD sampler probes, 750 foot/150 truck steps. Public endpoint denied identity verification. Actual tile membership replaces centre/LOD-only refresh policy; stale visible terrain takes priority over optional refinement, still under bounded synchronous budget. Extended actual grid fixture verifies refresh eligibility for coarse and boundary geometry, not GPU pixels. CI pending. ENG-09/10 remain open until aerial acceptance; ENG-01–08/11/12 unchanged. See [planetary continuity](planetary-continuity.md) and CHANGELOG.md.

## Owner recording — 2026-11-27 23:12 Belize (49.57 s), v0.1.7-alpha

Third-person Albert/Bishop Street, 17 sampled views, HUD version visible. Cramped street space, apparent footprint intrusion, repetitive oversized-looking windows and generic buildings, abrupt sidewalks. No exact player GPS or physical camera/FOV measurements from footage. Source pack r8_c5 actual audit detects ~100/568 sampled Albert centreline positions inside eight mapped building polygons; not a global Earth scale diagnosis. Independent WGS84 lengths Albert 555.001 m, Bishop 214.885 m. Bishop w_30669495 no sampled centreline conflicts and ~4.24 m minimum side clearance; provisional 5.5 m carriageway overlay (raw 4 m) constrained by existing sidewalk and margin, guards source endpoints and absence of explicit tags. Albert legacy synthetic edge lines suppressed, no coordinate or wall relocations. New scale test with actual mesh/rig and negative controls; owner acceptance open. ENG-01/02/03/04/05/06 and broader source registration unresolved. v0.1.7-alpha engineering 46110651093 and map 46110651133 PASS; owner recording demonstrates visible version, not exact deployed SHA. See canonical research and world-reconstruction for evidence. No claim of full repair.

## Owner recording — 2026-11-27 23:23 Belize (36.17 s), v0.1.8-alpha

Albert Street southbound vicinity King Street, HUD 17.4936,-88.1874 to 17.4921,-88.1877 rounded, 2.7 m ASL; third-person run/sprint. 0–4 s relatively open, 6–30 s walls and corners intrude, 30–36 s constrained corridor. ENG-01/02/03/04/06 owner acceptance FAIL. New paired source footways isolate predominantly west side conflict: ~57/169 road samples, 0/171 east and 113/168 west samples inside mapped polygons. Trial clip rejected, significant area loss for several buildings. No source geometry changed. v0.1.8 engineering run 46111572805 PASS 23/23 geometry; Bishop mesh width 5.4778899 m, rig height 1.7961400 m, negative compression 2.73894495 m. Knowledge 46111572810 PASS. v0.1.9-alpha targeted facade protection plus inspector provenance and actual pack regression; no claim of wall repair. See canonical research. New validation pending.

## v0.1.10-alpha — physical repair attempt for 23:23 owner recording

ENG-01/02/03/04/06: 32 provisional ground envelope overlays (same original footprint, derived geometry for mesh/collision), no raw record changes; 3,713 preliminary coordinate probes clear. Four significant area reductions explicitly documented and awaiting independent source. Shallow storefronts, constrained flat roofs, red lowered sidewalk crossings implemented; exact real wall and curb shape, remaining citywide architecture and utility details not accepted. New tests/albert-frontage-repair.ts includes actual pack, source guard, full centreline, independent mesh/collision probes in flat fixture; CI pending. v0.1.9 engineering run 46112230222 and knowledge 46112230170 PASS, browser status not verified. See canonical research and CHANGELOG. Owner acceptance remains FAIL until actual deployed smoke.

## Owner recording — 2026-11-27 23:42 Belize, v0.1.10-alpha (87.53 s)

Sampled 22 views at 4 s intervals and full 10 s HUD frame; predominantly free-flight. 0–28 s Albert and adjacent Carl Lindberg Rogers Street vicinity: entire sidewalk red (confirmed material routing error), angular/disconnected pavement transitions and anonymous facades. 28–40 s vegetation penetrates a roof (trunk/crown), 40–48 s generic repetitive low-rise facades, 48–64 s uniform roofs/vegetation and empty grounds; 64–87 s angular junction/pavement and uniform markings. Albert corridor visually clearer, no full walking/vehicle proof. Root causes: chunkRoadBuilder passed redCurb as full sidewalk buffer; prop clearance only road/water, generic biome occupancy building centroid radius 11 m; shutter RGB/UV arguments reversed; existing named building records not rendered as text and extractor excludes many facility tags. v0.1.11-alpha repairs: narrow road-facing 0.12 m curb lip/riser, no standalone footway paint, concrete support unchanged, roundabout outer lip material only; polygon-aware urban and biome prop clearance with sampled tree base; bounded improved foliage, wall joinery and source-backed sign atlas, named facility importer extension. New urban-detail-repair regression. Existing map unchanged. Prior v0.1.10 engineering run 46112939651 PASS 25/25; 257 mesh/collision probes, max 0.000524 m. New CI pending. Unverified exact curb paint intervals, broader corner geometry, individual buildings, utilities, actual tree placement, performance, owner acceptance.

## Owner recording — 2026-11-27 23:58 Belize (140.43 s)

v0.1.11-alpha visible. 0–20 s: concrete pedestrian strips continue across vehicle intersections; narrow road-facing curb paint is visible. 20–100 s: named facades, generic building forms and solid inaccessible entrances, irregular grass verges. 100–140 s: developer/free-flight views and angular intersections, building/road conflicts and visible raised pavement. Owner explicitly identifies inaccurate building scale and requires all buildings to have realistic walkable interiors, citing Princess Hotel and elevator. Root cause confirmed for hotel source: 7 m generic height vs six reported floors. v0.1.13-alpha: finite direct vehicle crossing cuts, Albert asphalt flush spans/paint, provisional 20.2 m hotel mass with six facade levels and experimental ground-floor shell; upper levels remain solid. Wider intersection, source survey, full interiors, elevators and owner acceptance open. New regression CI pending.


## Owner recording — 2026-11-28 00:42 Belize (139.03 s)
[Issue #1](https://github.com/vibecodetech/10-99/issues/1) preserves eight timestamped defect groups, original upload hash and acceptance tests. Recorded v0.1.14-alpha, exact SHA unverified. MS1128-01 waterfront water/base conflicts; MS1128-02 channel accuracy unverified, swimming observed; MS1128-03 generic exterior; MS1128-04 empty walkable hall; MS1128-05 terrain penetration; MS1128-06 overlapping structures; MS1128-07 missing real upper floors/stairs/elevator (free-flight not a player collision probe); MS1128-08 generic site/promenade. v0.1.16-alpha implements exact-source replacement for proven wrong coast chord and shared bounded floor grade adjustment; detailed source measurements and limits in world-reconstruction.md, new tests coastal-building-ground.ts and reality-first.ts. All eight acceptance items remain open until exact-SHA tests and visual/physical retest; no claim of complete repair. Latest inspected prior HEAD be7a5e8 engineering/knowledge PASS, both local/deployed world suites PASS (10 each); deployed flight FAIL close-drawer click timeout; other cases in progress. Prior 5c51837 local core 28 PASS/1 FAIL Belmopan spawn remained at prior location; prior local/deployed flight PASS, local/deployed world PASS. Preserve previous active run; new commit triggers independent retest.

## Owner manual smoke — 2026-11-28 00:56 Belize (188.5333 s)
Source `Screen Recording 2026-11-28 005637.mp4`, 1906×912 at 30 FPS, SHA-256 `65fa74fcfff7fc8a8090eaa9c2ed10398a34cbe567c24f81d34ad3a4c06f1fc3`. Owner upload only; not copied to repository. Sampled frames at ~4 s spacing, selected full-resolution frame 00:04. HUD v0.1.16-alpha, Princess Margaret Drive, Belize City; exact deployed SHA in video unverified. All timestamps approximate and visual evidence distinct from measured physics.
| ID | Time | Finding and acceptance |
|---|---|---|
| MS02-01 | 00:00–01:16 | Empty oversized hall; reconstruct actual rooms/corridors and building-specific spaces. OPEN BUILD-03/06. |
| MS02-02 | 00:04–00:20 | Decorative door/window-like panels; no functional open/close demonstrated. Shared physical leaf and interaction required globally. |
| MS02-03 | 00:20–00:48 | Opaque facade windows, no genuine aperture. Require physical opening, frame, actual pane and collision; operable sash where real. |
| MS02-04 | 00:20–00:52 | Exterior-style facades, awnings and windows inside outer shell. Verify building-part ownership, no arbitrary deletion. |
| MS02-05 | 00:40–00:48 | Narrow passage between overlapping-looking structures; measure real clearance and relation. |
| MS02-06 | 00:48–01:04 | Green terrain at floor edges and beside walls. Actual DEM test max penetration .742707941 m; floor/site ownership remains open. |
| MS02-07 | 00:00–01:16 | No demonstrated room systems, stairs, elevators, furnishings/services. |
| MS02-08 | 01:20–01:28 | Permanently open bare hotel entrance; real door, safe threshold and access required. |
| MS02-09 | 01:28–01:40 | Generic access roads, landscaping and site geometry. |
| MS02-10 | 01:40–01:48 | Nearby generic house entrance is decorative; no actual operation demonstrated. All real buildings must be reconstructed. |
| MS02-11 | 01:48–02:36 | Irregular waterfront sidewalk joints/transitions; verify road/footway topology and support parity. |
| MS02-12 | 01:52–02:36 | Waterfront edge protection and site details need source verification; not every waterfront has railings, do not invent. |
| MS02-13 | 02:40–03:00 | Repetitive facade and provisional uniform tower/annex mass. |
| MS02-14 | throughout | Generic surfaces, missing real interior lighting, furniture and material variation. |
| MS02-15 | throughout | Upper storeys inaccessible/unfinished, no demonstrated vertical routes. |
Owner explicitly requires every actual door to open/close and real windows rather than facade decals. Scope global. v0.1.16 exact SHA 8be12998 engineering 29/29 geometry PASS; COAST_BUILDING min signed land 7.787 m all 22 vertices across cold/overview/detail, 900 actual DEM floor probes, zero wet, max terrain above floor .742707941 m. Local and deployed world runs 140897185102/140897184898 each 9 PASS 1 FAIL: reached inferred hotel entry interior horizontally at 1.40 m ASL, active surface TERRAIN not building_floor. Local artifact 15251894272 report/trace/screenshot retrieved; original test not weakened. Actual route crossing PASS; both flight suites PASS; deployed core 27 PASS/2 FAIL (Manuel Esquivel/Belmopan spawn unchanged). Severe software frame delays remain. v0.1.17 implements shared physical ground windows, doors and clearance-checked threshold steps; pending exact-SHA testing, not acceptance. Track in owner issue #1 and reality-acceptance.json. All MS02 acceptance remains OPEN.


## v0.1.17 runtime regression / release lag — owner 2026-11-28
Owner screenshot shows v0.1.16-alpha title. Deployed run 46119580237 initially served old 8be12998 and then verified exact 91c06b57 v0.1.17 title; release lag confirmed, owner browser cache not established. Six local/deployed startup cases FAIL due 30 s click timeout. Retrieved actual local artifact 15253610442 report/trace/screenshot: 04_cold_swing_bridge_spawn elapsed 46.72 s, screenshot after failure shows actual Swing Bridge player and v0.1.17 HUD; zero observed network/page errors. New v0.1.18 batch and spawn reservation/preparation changes target avoidable cost and race, not proven closure. 04b startup latency required separately; subsequent genuine gameplay allowed only after actual spawn. MS02-01–15 and MS1128-01–08 remain open, previous 30/30 geometry PASS not enough. Keep issue #1 open and inspect new exact-SHA browser and deployment evidence.


## Owner recording — 2026-11-28 01:17 Belize (v0.1.17-alpha)
Prior chat analysis of Screen Recording 2026-11-28 011701.mp4 (reported 3m43s, exact deployed SHA unverified): 00:00–00:18 waterfront/foundation/footway seams; 00:18–00:30 median/sidewalk transitions; 00:30–00:55 provisional building shape/height/roof and land; 00:55–01:20 empty interiors, overlaps, fake upper levels; 01:20–01:55 repetitive facade/entry; 01:55–02:40 unfinished residential geometry; 02:40–03:00 hotel massing/overlap; 03:00–03:30 angular shore/terrain; 03:30–03:43 abrupt road/median/pedestrian connections. Approximate visual observations, developer free-flight is not proof of ordinary player collision. Original upload not copied to repository, no hash claimed here. Global requirement: independently establish actual land/building dimensions and functional construction, not map-based acceptance. v0.1.19 implements shared roof support and source extents correction, not surveyed building/land reconstruction. All prior MS02/MS1128 and new findings OPEN.

## v0.1.18 exact-SHA automated results
7a4e9cafc2d893940efbf54e30f4c7188fae5ad2; run 46120234356 local core 25 PASS/4 FAIL/1 NOT VERIFIED, deployed core 26/3/1; flight 11/0/0 each, world 10/2/0 each; repair queue and handoff PASS. Engineering/knowledge PASS. Deployed exact identity confirmed. Startup latency 5/6 PASS, local core 38.06 s click case FAIL, actual spawn later PASS. Manuel Esquivel, Belmopan, offshore spawn fail in both cores; local core artifact 15253913319 report and trace read, three explicit 'Destination infrastructure could not load. Retry when assets are available.' messages in trace. No per-ID load status or exact admission/timeout root determined. Hotel doorway and door cycle both fail to reach inside target, remaining around 17.504788,-88.188373 at 1.675 m ASL; closed/open cycle not accepted. Maximum frames 35–48 s in software renderer; not real hardware performance. Preserve all failures; next bounded repair should expose per-ID destination admission/load/deadline status and reproduce real DEM full-neighborhood doorway contact. No unchanged-code retries or weakened smoke.


## v0.1.19 exact-SHA follow-up
f8b126e0, run 46122312010 attempt 1: engineering/knowledge PASS, exact deployed identity PASS, smoke queue 10 failures. Hotel entry/cycle fail locally and deployed near longitude -88.188373, target -88.1883555; cause unproven. Manuel Esquivel/Belmopan both cores; local lighthouse and flight drawer timeout. Local offshore PASS. Handoff artifact 15254667377 downloaded; gameplay media not independently inspected in this iteration. Owner MS02/MS1128/011701 remain OPEN. v0.1.20 fail-fast gate is not building or destination acceptance.


## v0.1.21 deferred verified chunk mirror
v0.1.20 exact SHA 4161fd4a, run 46125938663 attempt 1: engineering/knowledge PASS, deployed identity verified; core local 25/4/1, deployed 28/2/0; flight 11/0/0 each; world 10/2/0 each; queue 10 issues. Local core trace artifact 15256296206: deadline pending bz_r82_c42, bz_r78_c28/c29, bz_r90_c60. Pack HTTP 200 in 17–34 ms; exact stalled internal stage not established. Hotel threshold/cycle still fail in both worlds. Optional IndexedDB write was awaited before verified RAM publication; v0.1.21 defers serialization and mirror write behind a task boundary, checks generation before starting, logs mirror failure without rejecting RAM. This removes a proven critical-path dependency, not proof of deadline root cause. No source or acceptance changes; exact-SHA smoke pending.



## 2026-11-28 exact-SHA v0.1.21 route failure checkpoint
Run 46131198525 attempt 1, SHA 817b1fcd6f8163283929518616a805a89303bf61: engineering/knowledge PASS; deployed identity verified; local core 27/3/0, deployed core 29/1/0, flight 11/0/0 each, world 10/2/0 each, queue eight. Manuel Esquivel and Belmopan cases no longer fail in this run; no global acceptance. Core HUD locator timeouts at Belcan, Princess Margaret Drive and lighthouse; game main-thread/software-renderer versus harness cause unresolved. Hotel entry and door cycle fail both targets near longitude -88.188373 at 1.675 m ASL. Local world artifact 15258695175 report, route fixture, screenshot 27 and video index inspected: player visible at provisional threshold beside facade; outside terrain 1.40 m, last sample 1.675 m; fixture explicitly flat-ground/live-terrain unverified. Nearest Building inspector is not collider identity. Video index NOT VERIFIED (ffprobe unavailable in CI); no video acceptance. New route_failure_evidence.py captures unexpected timeout screenshot, last telemetry, actual live diagnostics and capture errors without replacing original failure; expected closed-door negative control excluded. No geometry/source/acceptance changes. Next identify actual blocking collider and threshold elevation using full-neighborhood DEM/contact probes. All MS02/MS1128/011701 requirements remain OPEN.


## Exact revision 7a63b231 — hotel contact evidence continuation
Run 46135227326 attempt 1: engineering/knowledge PASS; local core 28/2, deployed core 29/1, local flight 10/1, deployed flight 11/0, both world 10/2; exact deployed identity verified. Local world artifact 15259083276 report route_failures: both failures stand on BUILDING_ENTRY, named Ramada by Wyndham Princess provisional entry steps, support 1.6747 m ASL. No structural terrain frontier failure; nearest-building inspector shows unrelated retail 42.6–42.7 m away and cannot identify a blocker. Software frame maximum 35.75 s local, 47.91 s deployed. Belcan HUD timeouts and local flight click timeout remain performance/harness/game unresolved; hotel shared construction/contact candidate, exact collider unproven. New bounded historical contact evidence records actual resolving chunk, kind, building ID/name or generic barrier, position, foot and collider vertical interval, exposed in developer diagnostics and existing route failure checkpoint. It is historical and may be stale; barriers lack source IDs. No geometry, acceptance or release version change. Next inspect exact-SHA route checkpoint and implement shared repair with full-neighborhood DEM regression. All owner MS1128/MS02/011701 and reality requirements OPEN.


## 2026-11-28 — graded masonry sill contact repair (unreleased)
Exact b11255f6 run 46139925247: engineering/knowledge PASS; core 30/0 both, local flight 10/1, deployed flight 11/0, world 10/2 both; deployed identity verified. Local world artifact 15261643065 checkpoints report building_wall barrier chunk bz_r90_c58, foot 1.672 m, base 1.662 m, top 1.812 m. This matches the 150 mm below-floor sill emitted by buildingInteriorShell.ts; historical contact does not prove exclusive obstruction. Capsule clearance 0.14 m falls about 3 mm short on a ~0.143 m final tread. Bound near-tangent tolerance to 5 mm for building_wall barriers <=151 mm; lower sill and closed leaf remain blocking. tests/building-openings.ts adds positive/negative controls. No source/terrain changes. New CI, full-neighborhood DEM traversal and owner acceptance pending; all MS1128/MS02/011701 and global requirements OPEN. Local flight click timeout unresolved.
\n\n### 2026-11-28 — storey planning prerequisite\nOwner 2026-11-28 07:45: only ground floors physically real; upper storeys fake. BUILD-02–06 remain OPEN. Explicit elevation validation is a prerequisite only, not physical reconstruction or acceptance.\n

## Owner 07:45 and 08:48 observations / v0.1.22-alpha
Owner reports only ground floors are physical; source confirms existing upper proxies. Owner 08:48 GitHub-check recording shows 10/11 checks; exact 7e750c4 automated suite 105 PASS/1 FAIL. Artifact 15267108729 local core trace and screenshot show Princess Margaret Drive arrival but telemetry read timeout; Issue #26 comment 7240970307. Owner FIFO priority Issue #1 first. New actual inferred two-storey slab, stairwell, treads, guards, upper glass and overhead collision integrated behind explicit evidence/clearance gate; not a real building acceptance. Legacy city pack dc05aef4: 12,804 records, no explicit storey count provenance in schema. Hotel six-storey overlap excluded; all original MS1128/MS02/011701 and BUILD-02–06 OPEN. New CI and owner evidence pending.

## Owner smoke MS03 — 2026-11-28 09:16:47 Belize
Source Screen Recording 2026-11-28 091647.mp4, 127.600 s, 1918×908, 30 FPS, SHA-256 52feb00a163dcbb1905508a7dde41e1e151d23f04839732c36ee4dd5384303bb. Owner upload, 32 frames sampled every 4 s, HUD v0.1.22-alpha; exact deployed SHA unverified. Original video not copied to repository.
| ID | Approximate time | Observed defect / acceptance |
|---|---|---|
| MS03-01 | 00:00–00:08 | Ordinary player enters hotel; generic entrance, site grade and facade. |
| MS03-02 | 00:08–00:24 | Huge empty hall with exterior-style walls, opaque windows and awning inside. Reconcile compound mass then real rooms. |
| MS03-03 | 00:24–00:32 | No physical upper circulation demonstrated; hotel excluded from two-storey pilot. |
| MS03-04 | 00:32–00:48 | Approximate waterfront paths/landscape/foundations. |
| MS03-05 | 00:48–01:04 | Nearby decorative doors, irregular steps and site connections. |
| MS03-06 | 01:04–01:20 | Uniform mass, repetitive opaque upper windows, generic roof. |
| MS03-07 | 01:20–01:40 | Empty residential/commercial halls, missing room partitions and services. |
| MS03-08 | 01:40–01:52 | Generic waterfront structures, vegetation and site. |
| MS03-09 | 01:52–02:07 | Irregular junction markings, sidewalks, medians and lane continuity. |
Most inspection after ~00:28 is developer free-flight, not ordinary-player collision proof. All findings OPEN. f5467234 engineering/knowledge PASS; browser run 46158201975 active at inspection, deployed world/local flight PASS, deployed flight FAIL, other jobs incomplete; preserve prior CI.
Actual archived pack dc05aef4fd097f9b568785d7488a57383639216a, bz_r90_c58: parent b_295732805 7 m, contained b_553113444 20.4 m (37 unique vertices), b_553113445 23.8 m (6). All child vertices inside, zero boundary crossings; approximate minimum clearance 1.528/13.712 m. OSM original way tags unavailable. Legacy height estimates, not surveyed or verified building:part tags. Official property https://www.wyndhamhotels.com/ramada/belize-city-belize/ramada-belize-city-princess confirms casino/cinema/pool/restaurants; photo catalog https://www.businesstravelnews.com/Hotels/Belize-City-Belize/Ramada-Belize-City-Princess-Hotel/Images-p50442191 and https://www.booking.com/hotel/bz/princess-and-casino.html provide references, not precise dimensions. Tour https://www.youtube.com/watch?v=UJ7r24UoNIY located but not played.
v0.1.23 provisional complete exact group podium + supported upper masses; no duplicate ground facade/door/collision from two adopted records. Other nearby overlaps retained. Upper masses remain solid proxies; six reported hotel levels distinct from inferred two-level podium. Shared dry foundation skirt closes eligible below-wall gaps with finite collision, leaves door opening, no terrain fill. Actual floor penetration, rooms, stairs/elevators, exact site and road geometry remain open. New validation pending.

## Owner smoke MS04 — 2026-11-28 09:36:15 Belize
Screen Recording 2026-11-28 093615.mp4, 224.500 s, 1918×962, SHA-256 e0e5e9abeb2dc1dd201e68e743db9a99ff3fd8189213aefdb8f51e219af67000. Sampled 29 frames every 8 s; HUD v0.1.24-alpha, deployed SHA not independently established. Video remains owner upload, not repository asset.
| ID | Approximate time | Finding |
|---|---|---|
| MS04-01 | 00:00–00:48 | Ground hall empty, no rooms or vertical circulation demonstrated. |
| MS04-02 | 00:48–01:28 | Visible terrain intrudes into interior floor. |
| MS04-03 | 01:28–02:32 | Generic entrance and exterior site details. |
| MS04-04 | 02:40–03:08 | Developer free-flight shows upper exterior volumes, owner reports no real upper rooms/stairs/elevators. Free flight does not test ordinary collision. |
| MS04-05 | 03:12–03:44 | Residential/commercial roof and entrance realism unresolved; owner reports floating/missing roofs globally. |
Root causes confirmed in code: prior two-storey path required explicit OSM level count and exactly two levels; legacy records largely excluded. Non-flat concave roof fallback emits peak flat face without perimeter closure. v0.1.25 implements conditional connected stack and roof side closure; all findings OPEN pending CI and owner smoke. Hotel compound still excluded; no surveyed interiors or elevators.

## MS05 owner smoke — 2026-11-28 10:10:49 Belize
Screen Recording 2026-11-28 101049.mp4, 486.2333 s, 1916×906, SHA-256 d597bec107ca6699399c7d96e6cdc18bec8d51aa8bd45d78b7225e44f1c9b789. 61 sampled frames at 8 s intervals; exact deployed SHA not independently established. Original remains owner upload.
| ID | Time approx | Finding |
|---|---|---|
| MS05-01 | 00:24–01:04, 05:20–05:52 | Pallotti boundary/fence extremely low; owner reports falling into it. Exact source wall alignment not yet established. |
| MS05-02 | 05:52–06:32 | Missing canal-edge rails; existing bridge yellow rail visible ~01:44. |
| MS05-03 | 06:08–06:32, 07:44–08:06 | Incomplete crossings; owner reports raised vehicle-speed-table crossing, exact station/grade unknown. |
| MS05-04 | 06:32–07:12 and downtown route | Roundabout and Queen Street width realism rejected by owner; no independent width survey. |
| MS05-05 | 02:16–02:24, 03:28–04:40, 07:28–07:44 | Empty ground interiors, upper volume only; no complete circulation, furniture or room plan. |
All OPEN. v0.1.29 targeted parallel canal clearance and concave stair fit, not complete site reconstruction. See world-reconstruction.md for independent evidence and remaining tasks.

## MS06 — 2026-11-28 10:34:22 Belize
Screen Recording 2026-11-28 103422.mp4, 346.666633 s, 1916×954, sampled every 5 s (69 frames). HUD v0.1.29-alpha; exact SHA of owner browser not independently established. 00:00–01:20 mixed blank shells and functional openings; 01:35–02:25 large empty hotel hall and terrain intrusion; 03:10–03:55 other multi-storey building with stairs and empty floor spaces; 04:00–05:47 free-flight shows mixed architectural completeness. Owner requires shared domain construction for all world entities. Source root causes and bounded v0.1.30 repair in unified-construction.md; all acceptance open.

## MS1129 — three owner recordings (2026-11-29)
Reviewed 127 sampled frames at 8-second intervals across 369.8 + 380.9 + 255.6666 seconds (16m46.4s); not frame-exhaustive, audio not analyzed. Older recordings display v0.1.32, newest preview v0.1.38. Retain older defects until repeat acceptance; do not infer regression in latest from old evidence alone.

| ID | Evidence | Observable defect / required acceptance | Status |
|---|---|---|---|
| MS1129-01 | 122642 00:24–00:56; 123109 01:04–02:24 | Benque/San Ignacio/Santa Elena surroundings look flat at aerial and ground views; restore actual Maya relief, independently compare DEM and vertices | Partial source fix, high-resolution DEM open |
| MS1129-02 | 122642 01:52–02:40; 123109 00:16–00:56 | Macal river artificial trench, near-vertical banks, suspended bridge/long supports, water near sea level; correct local stage, banks, deck and foundations | Root cause identified; OPEN |
| MS1129-03 | 122642 03:36–04:48,05:52 | Terrain pits, player below terrain, underside of buildings/trees and voids visible; resolve mesh/support parity and camera penetration | OPEN |
| MS1129-04 | 123109 01:52–02:40,03:36–04:08 | LOD terrain/structures disappear or reappear, apparently watery/blank horizon during ascent/descent; exact flight regression | OPEN; national DEM refresh slice only |
| MS1129-05 | 033554 00:08,00:32–01:04,05:28–06:00 | Disconnected sidewalk ends, isolated raised curb pieces, crossings not continuously integrated and exposed channel gaps; inspect real geometry/collision | OPEN |
| MS1129-06 | 033554 00:24–00:48,01:12,03:28; 122642 05:04–05:20 | Generic massing, fake/blank upper facades, large empty interior, incomplete realistic floors/rooms/doors/windows | OPEN; BUILD-01..06 retained |
| MS1129-07 | 033554 02:40–03:04,04:16–04:40 | Atlas selection and destination loading freeze; actual browser Page Unresponsive dialogs | OPEN; PERF-01/#13, profile synchronous workloads |
| MS1129-08 | 033554 04:48–06:08 | Princess Margaret / Belcan vicinity channel continuity, sidewalk/rail endings, green median and road alignment need location comparison | OPEN |
| MS1129-09 | 122642 05:28–06:08; 033554 01:52–02:32 | Generic materials, low-detail buildings, missing scene specificity, sparse landscaping | OPEN |
| MS1129-10 | All three | Character foot contact/animation, camera clipping and water traversal require measured repeat testing; actual street dimensions, signs and geographic appearance not accepted | OPEN |

Source audit: archived national DEM 384x512, bounds 15.7..18.6/-89.35..-87.35, about 0.56–0.63 km spacing; decoded maximum 1084 m, example near Mountain Pine Ridge 540.9 m nearest sample, near San Ignacio 93.8 m, Belize City 7.5 m (not surveyed). Actual source includes relief. Found national cached tiles only refreshed for urban membership; corrected separate DEM revision. Found absolute river bed -3.4, water .04 and bank 1.4 applied inland; this is a separate confirmed source defect requiring shared local water-stage/terrain/bridge/swim/camera correction. No source alteration, geoid conversion or survey. Belize Forest Department https://forest.gov.bz/recreation-in-the-mountain-pine-ridge/ describes tributary sources around 560 m ASL; Copernicus GLO-30 https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM is a DSM candidate, not bare-earth DTM; acquire/archive/process and validate finer source before claiming terrain fidelity. All ten global requirements, 15 stage milestones and 118 prior recording items remain in scope. New 50th suite registered; exact candidate Cloudflare validation pending. No claim of all fixes or owner acceptance.

### MS1129-02 follow-up candidate
Implemented DEM-relative natural river stage from source vertex samples, shared interpolated terrain and water ribbon contract, no invented retaining walls on elevated rivers, local bridge foundation seating, swim and camera water-plane correction. Actual Macal source rw_206851171 regression added. Estimates only; source datum, measured stages, actual mesh/bridge/player parity, physics support labels, steep banks and unknown-source fallback remain OPEN. No raw source changes. Cloudflare exact candidate validation pending; preceding terrain build may still be active, no cancellation or production deployment.

### MS1129 exact validation and responsiveness follow-up
Cloudflare build 8710e0de-7eb2-401b-878f-a49324720e15 SHA 3b0f73ac2cf955350a903a8da4c7e01d36376f08 PASS 50/50 and preview deployment; Mountain Pine Ridge interpolated source 545.267815 m. Build fbb5797d-06c0-43e3-8f81-f729fdb557e8 SHA cd582c978f0addb2fabdb88fecdfe6f3b3e69338 PASS 50/50 and preview deployment https://0abddae2-10-99.10-99.workers.dev. Actual Macal fixture raw 113.676669 m, estimated bed 109.237388 m and estimated surface 112.677388 m; survey and owner traversal remain open. v0.1.40 separates height sampling from biome/climate work, avoids unchanged-marker full-map draws and shares per-frame Mercator viewport invariants. Exact parity regression registered (51st suite). MS1129-07/#13 remains OPEN pending actual startup/atlas frame-time acceptance; synchronous detailed construction still needs profiling/staging. No production promotion or closure of other findings.

### MS1424 — Owner recording 2026-11-29 14:24, v0.1.46-alpha
Input Screen Recording 2026-11-29 142401.mp4, 419.066633 seconds, 1918x956, 30 fps; 60 interval samples and 29 targeted frames reviewed. User smoke FAIL visual fidelity. Confirmed partial improvements: movement, Swing Bridge crossing, actual interior traversal and upper staircase at 02:37–02:50 (HUD ~51.6 ft ASL), developer free-flight. Not a full route/collision acceptance. All 118 prior findings and 15 Stage 1 gates retained.

| ID | Video evidence | Status / acceptance |
|---|---|---|
| MS1424-01 | 00:00–00:18, 01:36, 05:30 blank/repetitive upper facade volumes, owner fake floors | OPEN; every represented storey must have actual slab, enclosure and connected circulation or explicitly unresolved; independent per-floor probes. |
| MS1424-02 | 00:00–00:18, 04:28–05:06 side/rear alley approaches, no coherent street entrance | Candidate v0.1.47 finite-facing rank, street-ranked alternates; source entrances and physical street-to-door routes open. |
| MS1424-03 | 00:46, 01:06, 05:55, 06:25–06:34 close/overlapping building-road/sidewalk envelopes | OPEN; compare original footprint, estimated carriageway widths, actual mesh and cadastral/imagery evidence; no arbitrary global scale or relocation. |
| MS1424-04 | 00:27, 00:39, 01:06 exposed angular shore/blue foundation gaps, owner street water holes | OPEN; independent terrain, road support, channel ownership, tile seam and water render probes; no blanket ocean masking. |
| MS1424-05 | Owner reports missing Princess Margaret Drive intersection at Leo Bradley Library | Candidate median vehicle cut; archived library and nearby Mercy/Saint Joseph connectors already present. Exact live location and traversal open. |
| MS1424-06 | 00:46, 01:15, 03:41, 06:08–06:18 excessive zebra paint, broken/isolated sidewalks/medians | OPEN; intersection-level mesh ownership, curb ramps and paint evidence. |
| MS1424-07 | 01:00, 02:08, 05:06 camera/body/wall clipping | OPEN; actual camera capsule and player mesh hide/near plane checks. |
| MS1424-08 | 01:50, 02:22–03:25 repetitive wall/stair artefacts, 04:07 large empty room | OPEN; floor-level architecture, stair landing/headroom/guard and material continuity. |
| MS1424-09 | 06:45–06:55 disconnected-looking dirt/road access, generic housing/grass | OPEN; source land-use/parcel, road materials, lot access, vegetation and local architecture. |

Source evidence exact pack public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json, chunk bz_r90_c57: library b_295700590 center [17.506111,-88.196740]; Mercy Lane w_25981926 joins west Princess Margaret w_376125506 at [17.506760,-88.196479]. Saint Joseph w_113653030 joins east w_25977641 at [17.505975,-88.196173], short connector w_1157344984 runs [17.505985,-88.196223] to [17.505991,-88.196263] on west carriageway. The actual intended intersection is owner-reported, not uniquely located in sampled frames; do not invent missing road. Official library https://www.bnlsis.org/leobradleylibrary; library photo https://bnlsisblog.wordpress.com/2020/12/07/leo-bradley-library/ (entry gable, central glazing, ramp/steps; not survey). City transport annex https://www.belizecitycouncil.org/uploads/master-plan-docs/86529-Annex_03_Existing_Issues_of_Transport_in_Belize_City.pdf reference only, not inspected PDF. Confirmed code gap: generated median pairing lacked transverse road cut; entrance chooser previously sampled every other road vertex without checking facade orientation, alternate chose longest edge. v0.1.47 repairs these two causes; actual library appearance/traversal, other defects and regression validation still open.

### MS1424 follow-up v0.1.48
MS1424-01: confirmed greedy adjacent-flight selection can reject feasible narrow three-storey floor plates; add bounded retry and intermediate offsets, no relaxed headroom/collision constraints, no fabricated storey. MS1424-04: confirmed local canal raster mask deliberately extends beyond wet ribbon by up to .12 m, which can discard terrain beside a gap in coping. Remove extra width; actual exposed-water root cause at individual recorded locations remains unverified, all street hole defects remain OPEN. v0.1.47 preview verified; v0.1.48 candidate 58 suites pending. No production promotion.

### MS1453 — 2026-11-29 owner comparison, game v0.1.47 vs Street View May 2024
Game Screen Recording 2026-11-29 144846.mp4 (387.867 s), Street View Screen Recording 2026-11-29 145300.mp4 (81.9 s); 56 + 28 regular frames and 37 targeted timestamps. Non-matched perspectives, no photogrammetric dimensions. FAIL visual fidelity. Retain MS1424 and all earlier defects. v0.1.48 not tested in footage; exact build 99f120ef-ff69-42a5-a453-42b1fab69329 PASS 58/58 preview.
| ID | Evidence | Status |
|---|---|---|
| MS1453-01 | Game 05:08 vs street 00:06–00:09: open rectangular canal end, yellow rails stop abruptly, missing rounded terminal tree island and cross-end rails | OPEN; survey/profile terminal geometry, actual support and road clearance |
| MS1453-02 | Game 05:15–05:22 vs street 00:15–00:24: broad paved real intersection, game has narrow fragmented islands and generic stripes; mapped median opening now visible but layout wrong | OPEN; Saint Joseph connection source w_113653030/w_1157344984, full curb-to-curb geometry, turning radii and approach measurements |
| MS1453-03 | Game 05:50 vs street 00:45–00:51: generic Leo Bradley Library, small windows, simple doorway/steps, grass vs prominent gabled central facade, paved forecourt/fence, narrow tall windows | v0.1.49 source-guarded east public frontage candidate only; full building, courtyard/parking, actual entry, interiors and dimensions OPEN |
| MS1453-04 | Game 04:54–05:22 vs street 00:03–00:24: dark asphalt on explicit concrete ways; excessive paint | v0.1.49 concrete finish candidate; paint and material texture/visual acceptance OPEN |
| MS1453-05 | Game 00:21–00:42, 01:03–01:45 sidewalk fragments, zebra excess, close building/road envelopes and blank floors | OPEN; no arbitrary scale or relocation |
| MS1453-06 | Game 01:17, 03:25–03:58, 04:05–04:33 | close wall camera clipping; atlas destination transition and Page Unresponsive at 03:44–03:51; responsiveness OPEN |
| MS1453-07 | Game 05:08–05:22 and owner report street corner water holes | OPEN; v0.1.48 mask candidate not in recording, independent surface probes needed |
Source pack bz_r90_c57: Princess Margaret w_25977641/w_376125506 width 7 m legacy each, surface concrete; Saint Joseph w_113653030/w_1157344984 width 7 m, surface concrete. Raw canal rw_553113466/rw_553113467 width 14 m, prior overlays 2.2/1.0 m provisional; raw/derived widths inconsistent, no survey. Library b_295700590 legacy 5.4 m height no reported levels, approximate ring 32 x 17 m from archived WGS84 coordinates; no cadastral boundary or verified elevation. v0.1.49 preserves all source coordinates and width. Real road widths and game camera scale require matched reference measurements; no claim global scale error or acceptance.

### MS1453 dimensional evidence follow-up v0.1.50
CDB and urban design guidance establish fallback carriageway dimensions, not actual Princess Margaret Drive measurements. Source layer catalogue and 2013 roads schema located, local query inaccessible. Actual intersection width, canal end walls/rail, library architecture, parcels, floor completeness and street holes remain OPEN. v0.1.49 Cloudflare exact FAIL 55/59: road-geometry-ownership, north-front-traversal, north-front-real-crossing, downtown-scale all missed concrete mesh batch. v0.1.50 repairs material-independent probe selection, keeps original positive and negative assertions; 60 suites registered and exact build pending. No owner acceptance or production promotion.

### MS1453 v0.1.51 location-specific candidate
Historical contractor four-lane evidence corroborates paired mapped carriageways (not survey). MS1453-01 main canal north terminal candidate has physical transverse coping/rail, shared support/barrier, exact source endpoint and clearance gate; real activation may be blocked by conservative bank conflicts, geometry and rounded landscaped terminal still open. MS1453-02 markings now respect divided semantics across median opening; actual continuous intersection pavement and widths remain OPEN. 61 suites registered; Cloudflare exact validation pending.

### MS1532 — owner recordings and screenshots 2026-11-29
152548(1) 317.2s and 153213 105.23s; sampled 27+21 frames. v0.1.50: gameplay 01:36–01:48 and 02:36–02:48 Page Unresponsive; 03:36–04:24 false green medians, 04:48–05:12 broken sidewalks/water; comparison 00:05–00:35 canal round ends/trees, 00:40–00:45 and 01:05–01:10 SSB broad access, 00:50–01:40 false medians and missing access. Owner screenshot labels: 22.80m total main road at junction, 9.08m St Joseph, SSB 751.66m²/164.71m, library grounds 2367.80m²/195.45m, roof outline 483.17m²/102.14m. v0.1.52 measured pavement candidate, actual georegistration and grade provisional. v0.1.51 exact build PASS 61/61 not in recording. Library, drainage grates, rounded terminal trees, building floors, overlap, water holes outside patch, freezes remain OPEN. No assertion of Google 99% accuracy or survey.

### MS1532 build follow-up v0.1.53
Owner screenshot 20261129-215516 shows served v0.1.51. v0.1.52 exact Cloudflare failed before geometry tests (two TS2339 local chart field errors). v0.1.53 corrects fields, retains all measured geometry/negative controls. Exact validation pending. No visual acceptance.

### MS1615 owner recording 2026-11-29
Screen Recording 2026-11-29 161511.mp4, 345.5 s, 69 frames sampled at 5 s. HUD v0.1.53; exact Cloudflare 62/62 PASS. 00:00–00:20 patchy junction/curbs; 00:25–00:50 visible blue water between buildings, support not independently probed; 00:55–01:35 blank facades/drainage; 02:05–02:25 atlas Page Unresponsive; 03:15–03:30 second loading freeze; 03:35–04:40 broader dry carriageway, green median reduced, canals/sidewalks incomplete; 04:45–05:15 SSB broad apron with incomplete edges; 05:20–05:45 generic building walls and grounds. Visual acceptance FAIL. v0.1.54 optimizes measured pedestrian clipping broad-phase and interval allocations; runtime freeze root cause unverified. Q flight owner-requested, tests pending. All previous issues remain tracked.

### MS1633 roundabout follow-up
Owner reports angular road joins and roundabouts; screenshots establish measured cores and outline as above. v0.1.55 candidate shared adaptive curves, exact support. Entry flares, splitter islands, general bends, complete outline, landmarks open. 163343/163915 recordings not reviewed this revision. No owner acceptance.

### MS1725 — owner recording 2026-11-29
Screen Recording 2026-11-29 172542.mp4, 208.733s, 42 regularly sampled frames; v0.1.55. 00:00–00:20 generic Flag island, 00:25–00:40 overpass path overlap, 00:45–01:15 canal edge gaps, 01:20–01:40 overlapping/fragmented sidewalks, 01:45–02:15 angular Coney approach and median fragments, 02:20–03:29 aerial reference discrepancy. Owner identifies roadside bike paths on street side and sidewalks landward. Source pack contains footway tags but no confirmed bike classification for those particular paths. v0.1.56 shared bounded tangent arcs, mapped path overlap ownership, explicit cycling semantics, ring pad and median exclusions candidate. Exact local bike path locations, blended grades, full approach flares, water gaps and architecture OPEN. Visual FAIL; 65 suites pending.

### MS1725 v0.1.57 follow-up
Identified pre-validation edge case: a vehicle-clipped path could suppress inferred sidewalk although no physical path survives. Correct ownership order and index complementary surviving intervals. Negative regression added. v0.1.56 validation still running at preparation; no acceptance claim.

### MS1751 — owner 175142 recording, 282.30s, 56 sampled frames
v0.1.57 gameplay 00:00–02:40 shows raised interior sidewalk fragments, angular green median ends, abrupt material transitions, canal edges and roundabout approach gaps. 02:45–04:42 Street View Coney approach: continuous swept road, narrow yellow rounded divider curbs, red outside curbs, landscaped island and landward pedestrian pavement. No new precise widths derived from perspective. v0.1.58 finite opposing road pairing, parallel sidewalk overlap cuts, rounded exposed ends and adaptive junction fans candidate; full outer geometry, exact curb finish, actual bike path position and architectural/terrain defects OPEN. 66 suites pending; previous exact 65/65 PASS.

### v0.1.60 owner geometry clarification
No engine migration desired; existing graphics acceptable, natural continuous geometry is primary. Connected median seam root cause (independent normals and widths) addressed with shared finite boundary join. Other features not yet wired. v0.1.59 exact Cloudflare 66/66 PASS; v0.1.60 candidate 67 registered. Visual acceptance open.

### Owner follow-up after v0.1.61
Owner reports discontinuous sidewalks and segmented curved medians that do not fill their space; two recordings referenced but inaccessible to this session. No new timestamps or other video defects verified. Exact Cloudflare v0.1.60 and v0.1.61 build outcome success. Source confirms false vehicle junction counts from path attachments/way splits and finite per-pair median widths and disconnected offset endpoints. v0.1.62 addresses the narrow false-junction cause only. Complete continuous corridor polygons, curved sidewalk joins, median underfill/fragmentation, legitimate openings and other recorded defects remain OPEN. 69 suites registered pending. No owner acceptance.

### MS1849 / MS1855 — reattached recordings, 2026-11-29
184911 (81.67s Street View, 17 samples) 00:00–00:15 continuous road edges, 00:20–00:40 yellow curved splitter curbs, planted dividers and flowing intersection boundaries, 00:45–01:05 red continuous outer curbs, 01:10–01:20 narrow tapered islands. 185528 (145.80s game, 30 samples) 00:05–00:15 raised fragments/angles, 00:20 capsules, 00:25–00:40 material seams and pavement gaps, 00:45–01:05 discontinuous drainage/water patches, 01:10–01:30 junctions and incomplete medians, 01:35–01:50 repeated caps/underfill, 01:55–02:05 fragmented sidewalks and triangular uncovered ground, 02:10–02:20 roundabout approach gaps; generic building massing also visible. No measured dimensions or physical traversal verification inferred from images. Visual FAIL. v0.1.62 Cloudflare build success; v0.1.63 candidate matches source-station median seams without spanning actual cuts. Remaining defects OPEN; 70 registered pending.

### MS191245 — drainage / terrain penetration, 2026-11-29
Owner footage reports exposed channel and below-ground traversal, alongside sidewalk/median gaps. Archived rw_1297755939 kind=drain near reported Princess Margaret Drive coordinates; enclosure and sanitary identity not established. v0.1.63 exact Cloudflare build success. v0.1.64 candidate finite cover selection, continuous supported slabs and narrow below-cover recovery; actual open channels preserved. No frame-level physical proof of specific causal mechanism; no new real-world enclosure evidence, no manhole or sanitary system implementation. All unverified defects remain open. 71 registered suites pending.

### MS200716 — owner positive median reference, 2026-11-29
Screen Recording 200716.mp4 225.17s, 23 samples at 10s; seven supplied screenshots (v0.1.63). HUD ~17.5043,-88.1971 Philip Goldson Highway/Freetown approach, ~17.5042,-88.1956 Freetown Road. Owner approves smooth median direction, not all geometry. 00:00–00:20 roundabout approach and abrupt sidewalks; 00:30–00:50 narrow fragmented median and sidewalk seams; 01:00–01:10 angular junctions; 01:20–01:40 canal terminal and exposed water; 01:50–02:20 splitter islands/paint/sidewalk gaps; 02:30–03:00 narrow fragments; 03:10–03:40 ground strips and material transitions. Images indicate a dark semicircular junction pad adjoining concrete road and incomplete pedestrian corners; exact cause at coordinates not independently probed. v0.1.64 Cloudflare success, v0.1.65 candidate shared curved road/sidewalk source seams, no median regression intended. All other defects remain open, visual acceptance partial only. 72 suites registered pending.

### MS201514 / MS201918 — v0.1.64, 2026-11-29
201514 25.4s, three sampled frames at 10s: overlapping circular pavement and paint, sidewalk gaps and angular corners Queen Street/North Front. 201918 70.43s, seven sampled frames at 10s: narrow median fragments and sidewalk gaps early; approximately 20–35s player enters open drain; 40–60s Princess Margaret canal edges and narrow median gaps; final approach geometry and generic buildings. No survey of actual enclosure, no independent collision proof. Visual acceptance remains open. v0.1.65 Cloudflare success; v0.1.66 candidate residual junction mesh and uncut through-side sidewalk; 73 registered pending. All other issues remain open; approved median direction preserved.

### v0.1.67 manual continuation
No new footage reviewed. MS200716/MS201514/MS201918 narrow median fragments remain open. Candidate repairs sub-metre finite span discard, preserves approved wide median direction. v0.1.66 exact Cloudflare 73/73 PASS; 74 suites pending. All prior requirements retained.

### v0.1.69 manual continuation
No new footage reviewed; MS201514/MS201918 and MS200716 remain open, with abrupt sidewalk termini addressed only for eligible tangent returns. v0.1.68 Cloudflare 75/75 PASS. Candidate 76 suites pending, no owner acceptance. Combined playtest planned v0.1.73 conditional on exact Cloudflare success; all original and subsequent defects retained.

### v0.1.70 manual continuation
No new footage reviewed. MS201514/MS201918 angular road/sidewalk transitions and bare corner gaps remain open overall; eligible curved corner pavement now addressed as candidate. .69 76/76 PASS; .70 77 registered pending. All recording requirements retained, owner combined playtest target .73 conditional on validation.

### MS212549 — owner v0.1.69 visual acceptance FAIL (2026-11-29)
Recording Screen Recording 2026-11-29 212549.mp4, 59.8s, 1794 frames decoded, 120 half-second visual samples plus HUD/keyframes; not individually visually inspected every frame. HUD v0.1.69 fly mode; no walking/vehicle acceptance. 0–8s Philip Goldson narrow median gaps/caps/paint (17.5043,-88.1970); 8–14s Belcan approach abrupt sidewalk ends/angular wedges; 14–23s PM canal-end gaps (17.5046–17.5047,-88.1964); 23–34s channel adjoining pavement discontinuity, enclosure unknown; 34–37s Saint Joseph angular junction (17.5060,-88.1962); 37–46s PM fragmented narrow islands; 46–59.8s northern ring (17.5077,-88.1973) broken splitter islands/perimeter approaches. Archived w_25976873, w_376125508, w_1157114445/6, w_25977641/w_376125506, w_113653030/w_1157344984 and surrounding connectors. Issue #14 note 4351679324. Previous synthetic PASS does not establish actual route activation. .71 candidate finite approach sidewalk recovery, full actual archive test 78 registered pending. All defects remain open pending exact build and owner evidence. No new footage inspected this coding run.

### v0.1.75 MS212549 northern roundabout source width audit
No new footage reviewed. Source-specific root cause in 46–59.8s route: four exact narrow PM connectors w_553113462/3 and w_1157118197/8 have archived width4, generic secondary rule gives 7.4m. v0.1.75 preserves guarded 4m legacy estimate, no survey; must validate actual route mesh/support and revisit splitter island clearance. v0.1.74 78/78 PASS and 32 sidewalk gain probes (Belcan18, northern14); v0.1.75 79 registered pending. Owner visual acceptance remains FAIL for .69 and unverified for .70 onward. All prior defects retained.

### v0.1.76 retrospective review
No new footage reviewed. MS212549 and earlier drainage recordings remain open. Retrospective audit of 15 commit records v0.1.61–.75 and selected current source (not exhaustive diff or runtime audit): AUD-01 channelCorridorConflicts.ts unconditional drain exemption violates explicit open evidence (candidate .76); AUD-02 roundaboutApproachSidewalks.ts finiteMedianSpan suppression lacks medianGradesCompatible; AUD-03 junctionGapGeometry.ts all-vertex grade gate discards local compatible portions of sloping triangles; AUD-04 drainCoverPlan.ts overlap interval union does not prove full transverse slab support, ignores final pedestrian cuts; AUD-05 medianVehicleOpenings.ts skips all near-parallel segments incl unrelated overlapping vehicle footprints; AUD-06 chunkCorridorTopology.ts centerline radius clamp does not constrain actual mitered road footprint and changes resolved coordinates; AUD-07 worldCollisionSystem.ts querySurface nonEnterableCover exception has no maximum recovery depth; AUD-08 chunkCorridorTypes.ts mutates sidewalk before final median/water/opening admission. Other risks: synthetic-only tests, actual-route flat DEM probes, corner planner exhaustive obstacle scans, fixed-angle restrictive corners, provisional widths and large topology/collision modules. Actual governed approximation topology 749, collision 624, road builder 373 (excluding comments/blanks; not exact AST count). Prioritize bounded repair and positive/negative geometry/physical tests, actual route coverage and owner evidence; do not weaken tests or declare closure. No verified evidence that recorded rw_1297755939 is explicitly open; do not misrepresent the narrow policy repair as a fix to that particular drain.

### v0.1.79 AUD-04
No new footage reviewed. .78 exact Cloudflare 79/79 PASS. Candidate rejects full-width/grade/ownership-unproven drain cover inference and stale metadata; 79 suites pending. Actual recorded drain enclosure rw_1297755939 remains unknown, no visual acceptance. All original MS212549 and earlier ground/drain defects retained.

### v0.1.80 audit continuation
No new footage reviewed. .79 79/79 PASS; AUD-05/09/12 candidate finite road conflict and grade-aware taper clipping; 80 suites registered pending. Follow-up #14 note 4355355618: AUD-10 unknown drain/median conflict, AUD-11 candidate choice false negative, AUD-13 local apron grade; four North Front raw-DEM approach checks remain unresolved. Actual MS212549 splitter/median appearance and owner .69 FAIL not closed. No survey or browser acceptance.

## Owner follow-up — 2026-11-30, 07:38 Belize recording and annotated comparisons

Sampled the 184-second recording and inspected supplied screenshots at Philip Goldson Highway (17.5043 N, 88.1970 W) and Freetown Road (17.5042 N, 88.1956 W). These HUD coordinates are rounded, not surveyed feature locations. May 2024 Street View supplied by owner shows a continuous outer red curb adjoining the road and yellow median curb; exact dimensions are unknown. Keep actual grass verges and mapped pedestrian islands where evidence supports them. Observed: detached inner slabs, interrupted landscaped medians, grass gaps at approach/sidewalk edges, abrupt material transitions, and fragmented markings. Idle avatar screenshot suggests grounding investigation, not a confirmed collider error.

v0.1.81 candidate: [chunkCorridorTypes.ts](../../../../src/planet/chunkCorridorTypes.ts) no longer skips finite grade-compatible inner pedestrian exclusion when the opposing segment enters a roundabout zone. The existing solid admission guard remains, so this is an ownership repair, not a complete splitter island reconstruction. [short-median-continuity.ts](../../../../tests/short-median-continuity.ts) adds asymmetric, full-coverage and grade-separated controls. Mesh/support, actual route and Cloudflare validation pending. Open: continuous land/pavement envelope, measured median infill and curb finish, actual road paint, material seam, grounding and player/vehicle traversal. No global grass removal, invented measurement, or owner acceptance.

### v0.1.83 integrated acceptance re-audit — 2026-11-30

Owner checklist 0/8; no item closed. Baseline df509ffb v0.1.82 Cloudflare 81/81 and 695 archived median probes PASS, but no visual acceptance. Code defects: proximity-only sidewalk cuts, grade-blind path/vehicle conflicts, duplicate same-grade road tops inside measured circular cores, conservative mixed-width median infill and maximum-width nose caps. Candidate repairs: [corridorGradeOverlap.ts](../../../../src/planet/corridorGradeOverlap.ts), [roundaboutApproachTop.ts](../../../../src/planet/roundaboutApproachTop.ts), [medianTaperProfile.ts](../../../../src/planet/medianTaperProfile.ts), [chunkCorridorTopology.ts](../../../../src/planet/chunkCorridorTopology.ts), [chunkRoadBuilder.ts](../../../../src/planet/chunkRoadBuilder.ts), [roadPathOwnership.ts](../../../../src/planet/roadPathOwnership.ts), [civil-ownership-repair.ts](../../../../tests/civil-ownership-repair.ts). Grade rejection is conservative, no exact local slope union. No verified curb color intervals in supplied image, no arbitrary color assignment, no full road/path polygon union, no real DEM player/vehicle or performance acceptance. Cloudflare exact revision pending; source edits not equivalent to deployed evidence.

### v0.1.84 one visible owner inspection candidate — 2026-11-30

Owner rejected v0.1.83 (0/8) and requested one inspectable fix, not another broad claim. May 2024 supplied Street View shows yellow median curb; game reference at Philip Goldson Highway HUD 17.5043 N, 88.1970 W shows gray/white curb. [belcanMedianFinishEvidence.ts](../../../../src/world/belcanMedianFinishEvidence.ts) uses exact archive guards for w_1157114445 / w_1157114446 and provisional local bounds, only landscaped median segments. Existing solid is routed to yellow painted concrete, no extra geometry or collision. Actual color and geographic paint extent are estimated, not surveyed; red outer curb and all other defects untouched. Tests civil-corridor-integration.ts compare production builder batch to neutral emission and log the largest selected segment location. Cloudflare and owner visual acceptance pending. No other acceptance gate closed.

### v0.1.85 — owner requests no isolated sidewalk slabs everywhere

Global construction rule, not a Belize coordinate patch: [inferredSidewalkFragments.ts](../../../../src/planet/inferredSidewalkFragments.ts) analyzes contiguous same-side surviving spans. Removes only internally disconnected inferred components at most 8m, with two cut boundaries, no mapped path proximity, no tagged sidewalk or protected connection. Suppress same interval in mesh/support and before drain enclosure. Synthetic negative mesh and support probes, real archive before/after diagnostic coordinates in tests/inferred-sidewalk-fragments.ts. 8m is provisional; real pedestrian refuges without evidence and cross-way/trim-created fragments remain review risks. No claim of globally eliminated slabs or completed visual acceptance. v0.1.84 curb change inherited; exact build and player verification pending.

### v0.1.86 global curb finish candidate

Owner requested global accurate finishes. v0.1.84 build succeeded, actual archive 9 yellow median segments / 792 vertices at inspection 17.50422857878046,-88.19702959772602. v0.1.85 build 83/83 passed; 236 inferred exclusions, 12 sampled mesh/support absences, owner acceptance still open. v0.1.86 removes unconditional red roundabout lip globally and adds explicit per-role evidence selection via [curbFinishPolicy.ts](../../../../src/world/curbFinishPolicy.ts). The Belcan western northern carriageway right/outer red candidate is an approximate placement from owner May 2024 reference, not surveyed. Unknown finishes remain neutral; explicit observed concrete is distinguishable in policy. Global data coverage absent, no claim all real colors match. Exact scope red/yellow/concrete, no alternating, white/black, source interval ingestion, corners/bridges or full median-face treatment. Tests curb-finish-policy.ts, Cloudflare/owner acceptance pending.

### v0.1.87 owner divider clarification

Owner supplied red-outlined continuous divider and tapered dirt/shrub illustration. Grass itself is acceptable; exposed residual terrain and independently capped median pieces are the defects. Existing finiteMedianSpan rejects max gap >7.5m and caps width at 6.2m. [medianWideningPolicy.ts](../../../../src/planet/medianWideningPolicy.ts) extends eligible same-pair widening geometry with finite projected clearance and narrow evidence, not arbitrary filling. Global policy, not coordinate patch; synthetic independent mesh/support coverage, actual archived diagnostics. No claim complete polygon coverage or removal of every residual terrain wedge; existing clipping and source uncertainty remain. Cloudflare and owner acceptance pending. v0.1.86 build successful; no new visual acceptance.

### v0.1.88 — v0.1.87 visual FAIL, grass and concrete median fragmentation

Owner recordings 09:52:39 (18.9s) and 09:59:10 (118s) show v0.1.87. Sampled ~5s intervals. Second recording at 20s, 35–45s, 60–75s, 85s and 115s shows incomplete grass or concrete divider sections, independent end caps, detached circles and terrain wedges; first recording 5–15s shows conflicting roundabout surfaces and paint. Source medianRoadCut projects even lateral-only triangle overlap to a full cross-section cut. [medianPairedEdgeFit.ts](../../../../src/planet/medianPairedEdgeFit.ts) fits only small bounded lateral overlap from the defining pair; retains station provenance, original conservative ring exclusion and subsequent all-road cuts. Provisional max 0.5m/side; no claim that this is the root of every shown gap, full polygon union or visual closure. tests/paired-median-edge-fit.ts; Cloudflare pending.

### v0.1.89 audit of v0.1.88 global scope

Verified shared production call from chunkCorridorTopology.ts to medianVehicleOpenings.ts with metric and subsequent medianEndCaps.ts and chunkMedianGeometry.ts, independent of region/finish. Scope is inferred paired major roads, not all possible median features. Found exact source station join keyed by opposing way ID; [medianWayContinuation.ts](../../../../src/planet/medianWayContinuation.ts) allows a verified opposing continuation at the same owner station without bridging cuts. Fix broad-phase candidate filtering. New before/after grass and concrete probes and archive diagnostics. No owner-way transition, polygon union, larger lateral fit, complete divider coverage, or visual acceptance claimed. Cloudflare pending.

### v0.1.90 complex divider polygon construction candidate

Owner requested work on complex divider polygons after v0.1.89 audit. v0.1.88 exact Cloudflare build 86/86 PASS, preview 9c75de01; 53 near-route spans, 48 joined, 26 exposed ends in flat archive diagnostics, not visual acceptance. Prior medianRoadCut discards complete width for any positive area conflict. v0.1.90 [medianPolygonPlan.ts](../../../../src/planet/medianPolygonPlan.ts) retains actual grade-compatible road footprints and measured core boundaries for corroborated widening profiles globally. [medianPolygonMesh.ts](../../../../src/planet/medianPolygonMesh.ts) subtracts these from original finite grade-following faces, preserving residual area and matching support; polygonResidualBoundary.ts cancels internal walls. Turf clip inset uses a conservative square expansion; existing water rejection, candidate width bounds, source joins and non-widening behavior retained. No arbitrary outside-envelope fill, full polygon union, exact survey, dirt/shrub generation or all-world validation claim. New complex-divider-polygons.ts includes actual archive nonempty emission gate; exact Cloudflare and owner pending.

### v0.1.91 polygon robustness follow-up

Post-commit review found zero-length clip edges can duplicate residual faces and a center fan is not valid for all concave outlines. Hardened shared difference and complex polygon triangulation; added analytical area and hole probes. No new surveyed footprint; Cloudflare and owner acceptance pending. No production promotion.

### v0.1.92 complex polygon performance audit

Cloudflare build 5a6ef84a-cb80-4979-a370-bbb0ac194923 (v0.1.90) logs show JavaScript heap exhaustion and FAIL civil-corridor-integration, FAIL inferred-sidewalk-fragments; v0.1.91 queued at inspection. Root risk: repeated convex subdivision without explicit work limits, expanded obstacle search mismatch and quadratic boundary scans. v0.1.92 introduces bounded residual processing, aligned search and atomic conservative fallback with explicit diagnostic. Provisional budgets 96 clip rings/2048 clip vertices; per-layer 2M work units/12k retained vertices; per-step 512 faces/8192 vertices. Fallback may sacrifice area and is not acceptable as proof of complete divider fill. No full polygon union or browser acceptance. Cloudflare only; exact build pending.

### v0.1.93 deployment blocker repair

Owner supplied release.json v0.1.89 SHA 84924687. Exact Cloudflare v0.1.91 and v0.1.92 stopped/fail, 87/88 each; v0.1.92 build 5883cf23-68af-4fa2-bf56-1dd17e652df5 logs show civil-corridor-integration.ts:64 assert.ok(y!==null) failed at emitted triangle centroid; no heap failures, complex divider residual suite PASS with 34 nonempty candidates. Code identifies fixed geographic determinant cutoff (1e-16 degree²) as rejecting small nondegenerate triangles; repair relative singularity check and Float32 parity, preserve existing assertion. Actual cause of particular failed triangle still subject to exact Cloudflare retest. No bypass or production promotion; runtime/visual acceptance unverified.

### v0.1.94 ordinary divider side coverage

Exact reconciled v0.1.93 baseline 4dcdca59 Cloudflare 88/88 PASS. Owner requested continued work; scheduled writer paused at inaccessible Actions permissions endpoint. Owner-provided settings evidence accepted for manual work; no CI launched outside Cloudflare. Existing polygon admission excludes non-widening profiles and bounded trim rejects >0.5m overlap. New ordinary source-provenanced side-only eligibility preserves finite residuals after bounded fit cannot resolve conflict; unrelated or center/transverse overlap retains conservative cuts. Broadened query margin; independent concrete/grass both-side before/after and negative controls authored. No full polygon union, survey or visual acceptance claim. Cloudflare pending; full dependency inventory outstanding.

### v0.1.95 — owner video 2026-11-30 17:49 (v0.1.94)

Owner recording audit identified persistent divider fragmentation, repeated caps/internal curbs and incomplete infill (MED-01 through MED-11, CUR-01/05), plus intersection, sidewalk, marking, terrain and environmental symptoms. Video flight mode does not establish walk/vehicle collision or measured runtime performance. Exact v0.1.94 f0cb096b Cloudflare cef5c227-ab52-4368-b157-e94005863a2b SUCCESS, 89/89 suites, 96 ordinary-divider probes; existing archive diagnostics 55 median segments, 50 joined, 28 exposed ends in scoped near sample, zero logged opposing-way seams. Source audit confirms owner ID is in station key and prior verifier prohibits cross-owner joins even at mapped through-road splits. v0.1.95 admits only directed owner continuations at exact nodes, reciprocal uniqueness and shared finite geometry, verifies simultaneous opponent change independently, adds controlled mesh/support and negative cases and archive seam diagnostic. No claim this fixes specific photographed islands until archive and owner evidence are verified. General polygon union, full footprint and all other video defects remain open. Cloudflare pending.

### Owner recording 2026-11-30 18:52 — v0.1.95-alpha, 178.4s

Evidence: original uploaded Screen Recording 2026-11-30 185212.mp4, 1918x968, 30fps; 36 five-second overview samples plus full detail frames at 7, 22, 67, 87, 167 and 175 seconds. HUD version v0.1.95. At audit source GitHub and GitLab identical 3111081164e2e0ee004f9f1f4ef70b632913a0a4; Cloudflare 520865c3-a4c2-4c69-a963-5a01df06f639 succeeded, 90/90 geometry, 5382 chunks, 0 integrity failures. Prior archived verified owner seams [] (synthetic 48 probes passed); the test did not establish a new seam in that archive. Owner visual evidence remains authoritative for unresolved appearance.

| Observed time / location | Code audit and disposition |
|---|---|
| 00:07 Queen Street Roundabout HUD 17.4957,-88.1868 | Confirmed archive bz_r89_c58, pack_r8_c5, w_1428879341 22 closed concrete coordinates, estimated centreline radius about 3.10m from source coordinate metric, archived legacy width 4m, resolved secondary minimum 7.4m. detectRoundabout rejected radius < halfW+3; ordinary road ribbon and paint overlapped. v0.1.96 compact paved core, actual four approaches w_25977324, w_371978277, w_1092725322, w_1228299274 regression. Current inferred width retained, no survey or physical-island/paint assertion. |
| 00:22 Central American Boulevard 17.5040,-88.1966 | Fragmented wedge islands with internal curb, yellow paint on both road ribbons, sidewalk/drain gaps. Code: partial finite pairing did not imply whole edge median classification; v0.1.96 record finite paired intervals and suppress generic opposing yellow on them. Remaining complete polygon union and material boundaries not resolved. |
| 00:35–01:00, road/overpass approaches | Broken sidewalk surfaces, sharp pavement/material transitions, exposed terrain/drainage slivers. Code: finite sidewalk and channel ownership separate; unmeasured roundabout core gate previously excluded recovery. v0.1.96 shared explicit closed-core predicate; building/water bounds preserved. Exact site survey and drain continuity not resolved. |
| 01:07 Princess Margaret Drive 17.5078,-88.1971 | Long island plus repeated thin elliptical fragments, large terminal bare terrain, disconnected curb/sidewalk. medianEndCaps.ts still caps unresolved stations; medianWideningPolicy.ts only same pair seed chains; medianStationJoin.ts strict finite overlap. v0.1.95 archive seam count zero. Full connected physical divider polygon construction and actual terminal infill remain open; no claim v0.1.96 repairs this exact measured-ring divider. |
| 01:20–01:40 overpass/arterial | Detached yellow curb islands, asphalt/concrete seams, uneven markings. Curb finish resolution is local evidence; junctionGapGeometry.ts still starts provisional circular residual and mixed finish remains asphalt. Actual finish and complete junction polygon not verified. |
| 01:40–02:15 Central American Boulevard | Some long grass medians visually more continuous; sidewalk interruptions, missing connectors, building/road relationships. No complete pedestrian ownership or building reconstruction acceptance. |
| 02:15–02:58 smaller intersections/roundabouts | Narrow concrete sections and triangular islands, malformed junction markings and incomplete ring approaches. Prior measured-only checks in chunkCorridorTypes.ts, medianPolygonPlan.ts, medianVehicleOpenings.ts, roundaboutApproachSidewalks.ts and roundaboutApproachTop.ts now share owned measured or explicit closed circular core. Existing polygon bounds, grade separation and negative controls retained. |

Additional code limits: roadSurfaceAppearance.ts preserves known finish but unknown defaults asphalt; junction finish not surveyed. roadMarkingPolicy.ts still provisional lane/edge/crosswalk defaults. chunkCorridorTopology.ts and chunkRoadBuilder.ts remain oversized existing refactor debt; terrain/drain/building scale and detail need separate source-specific validation. Video is predominantly fly mode, so walking/vehicle support, frame times and loading not measured. No owner acceptance. v0.1.96 candidate has actual-source and synthetic independent mesh/support/paint probes; Cloudflare execution pending. Full global divider polygon union, cross-chunk ownership, original source surveys, browser smoke, performance and full inventory regeneration remain outstanding.

### Owner recording 2026-11-30 19:45:45 Belize — v0.1.96

Actual MP4 141.666633 seconds, 1918x972; 28 overview samples at 5-second spacing plus detailed frames at 0,5,25,30,35,45,50,65,85,115,125,135s. Prior build 4515fc01-56d3-4d12-89d6-65da4a3d7231 exact b2d7263c 92/92 PASS, 5382 chunk records zero failures; video still fails visual acceptance. 0–10s improved Queen Street pavement, pedestrian gaps; 15–25s disconnected sidewalks; 25–55s Therese Felix roundabout duplicated landscaped islands, discontinuous inner curb, crossing paint and material wedges; 60–80s Belcan splitter fragments; 80–100s drain/sidewalk continuity; 100–135s Princess Margaret divider fragments, artificial round caps/internal curbs; 135–141s unresolved approach transitions. Flight mode prevents collision/performance acceptance. Actual archive pack_r8_c5.json / bz_r89_c57: three directed ways w_25982009 (8 vertices), w_979913183 (13), w_1219109668 (6), width source 4m, asphalt, exact endpoints close one ring. Simple combined centroid deviates ~1.84m from mean radius; approximate independent minimax circle fit to raw points gives radius ~16.92m and radial spread ~0.18m (local approximate metric, not survey). Previous detector accepts named open arcs as separate loops, generating artificial islands. v0.1.97 candidate assembles compatible complete directed source cycles, uses centered least-squares fit and existing circular eligibility, keeps original source IDs and one shared envelope and emission owner. Incomplete or ambiguous named arcs no longer generate independent islands; opposing paint suppressed there. Archive regression tests one ring and one island, 72 planned mesh/support probes and negative controls. New Cloudflare validation pending. Remaining median ownership, complete infill, road-to-curb, drainage, paint, architecture and traversal defects open. No owner acceptance claim.

### v0.1.98 — Owner recordings 2026-11-30 20:13:45 / 20:20:18 Belize

Actual attached MP4s inspected: 38.4333s at 1918x972 and 203.8666s at 1918x914, 8 and 41 five-second overview frames and HUD crops. Both show v0.1.97-alpha. Exact baseline fff1a3f29eeaa54b22b9c9c9553b392ec5383790 GitHub/GitLab parity and Cloudflare build 60840670-29ff-4eab-8d9a-e4621b7decf3 success, 93/93 geometry, 5382 records, 0 packaged-world failures. Owner footage remains failed visual acceptance.

| Evidence | Observation | Disposition |
|---|---|---|
| 20:13:45, 00:00–00:38 North Front/Queen Street bridge approach | Broad paved intersection, disconnected pedestrian slabs, narrow parallel strips, blue exposed patches, abrupt sidewalk/drain/bridge transitions | OPEN; blue patches not classified from video; audit actual mapped drainage, surface and junction ownership |
| 20:20:18, 00:00–00:15 Therese Felix | One central landscaped ring now visible; splitter islands still fragmented, exposed triangular terrain, detached sidewalk pieces | Ordinary roundabout residual correction committed; full polygons OPEN |
| 00:15–01:25 Central American Boulevard | Repeated rounded grass sections and concrete strips, narrow and missing divider sections; legitimate junction openings must remain; generic building massing | Micro source subdivision and dangling seam fix committed; exact location visual repair NOT VERIFIED |
| 01:30–02:05 near 17.5000,-88.1989 | Flight toggled; browser Page Unresponsive dialog visible around 01:45–01:55; then movement resumes | Critical runtime stall OPEN; exact cause unverified; bounded indexed pairing committed, no FPS or latency claim |
| 02:05–02:30 Eva Middleton and boulevard | Small detached ends, curb breaks, dark/light intersection material and road markings | Core residual correction committed; markings/materials OPEN |
| 02:30–03:00 bridge/Belcan/Freetown | Bridge material and paint transition, interrupted sidewalk/drainage, incomplete triangular divider | OPEN except eligible median residual change |
| 03:00–03:23 Princess Margaret Drive | Narrow concrete divider split, grass/sidewalk gaps and repeated ellipse/miniature islands near roundabout | Partial candidate changes only; full polygon ownership OPEN |

Exact HUD samples: 00:20 17.4952,-88.1990; 00:50 17.4905,-88.1992; 01:30 17.4997,-88.1989 (fall mode); 01:45 17.5000,-88.1989; 02:10 Eva Middleton 17.5003,-88.1989; 02:30 17.5018,-88.1979; 02:50 Belcan 17.5041,-88.1962; 03:10 Princess Margaret 17.5069,-88.1965; 03:20 17.5079,-88.1973. Rounded HUD coordinates, not survey. Archived pack_r9_c5.json chunk bz_r90_c57 independently retrieved through GitLab; Central American Boulevard IDs w_25981960, w_25981989, w_25981991, w_375406276, w_553386732, w_553386734, w_962912484, w_992920086, w_992920087, w_1157114443. Widths 7m except w_553386734 4m (source values, not surveyed). Missing provenance or genuine access opening must never be filled indiscriminately.

Source audit: medianPairPolicy/medianWideningPolicy previously reject finite overlap <0.25m, final length policy may omit short neighbors while leaving join metadata. medianPolygonPlan ordinary admission excludes owned-core-only conflicts; full-width core cuts discard otherwise safe shoulders. chunkCorridorTypes pair loop scans all opposing segments prior to AABB rejection. Changes: bounded 0.05m finite admission restricted to both final seams for micro candidates; queue removes invalid short component joins; ordinary provenanced owned-core exact residual; per-way bounded finite AABB index (exact original ordering and predicate). Source geometry unchanged, real vehicle/water exclusion retained. Other defects (drain covers, paths, junction materials, markings, environment, full polygon union, cross-chunk seams) remain open, no surveyed or runtime acceptance. Tests median-continuity-bounds.ts and extended compact-roundabout-ownership.ts authored; Cloudflare NOT RUN. Actual archive diagnostic counts cannot substitute for before/after footage. Full inventory regeneration outstanding.

### v0.1.99 — Reciprocal turf seam and footprint allocation audit

Exact corrected v0.1.98 f1fceced9efac07cb51e760fb14c096e8128fa62 Cloudflare e5316c34-dbda-43f5-b54f-7ce4c95b331f success, direct GitHub trigger and preview https://4ff78c4b-10-99.10-99.workers.dev. No new footage inspected this iteration. Prior recorded splits and unresponsive browser remain relevant. Audited medianEndCaps, medianStationJoin, medianWayContinuation, medianPairPolicy, medianWideningPolicy, medianTaperProfile, medianRoadFootprint, medianVehicleOpenings, medianPolygonPlan/Mesh/Budget, chunkMedianGeometry, finitePolygonDifference, polygonResidualBoundary and topology/types. Confirmed two bounded defects: grass end decision used common section width as proxy for adjacent material, causing unnecessary two caps when both profiles wide but intersection <1.65m; road footprint grid had no allocation/iteration bound for oversized AABBs. Repair reciprocal actual endpoint turf ownership (positive common inset) and bounded 256-cell exact index with oversized scan fallback. No source movement or surveyed area change. Independent before/after mesh and support tests plus 103 brute-force comparisons authored; not executed yet. Full polygon union, owner-direction ambiguity, cross-chunk reconstruction, source-verified sidewalks, drainage, building, real runtime profiling and owner acceptance remain open; no assertion that this closes all recorded issues.


### 2026-12-01 — owner recording 060643, v0.1.99-alpha; v0.1.100 repair candidate
216.5s recording and 14 screenshots: repeated split medians/internal curbs, exposed triangular terminals and underfill, road/building and sidewalk/building conflicts, mixed pavement wedges, bridge approach overlap and markings, disconnected sidewalks, exposed drainage and browser unresponsiveness. Approximate HUD: Freetown 17.5042,-88.1959; Belcan 17.5043,-88.1965; Princess Margaret 17.5079,-88.1973; Central American Boulevard 17.5000,-88.1989 (stall); George Price Highway 17.4959,-88.1991; Therese Felix 17.4958,-88.1990. Not surveyed. Source pack bz_r90_c57 contains 4,129 buildings. Approximate local-metric scan within 500m of stall identified 31 centreline/footprint clearance conflicts against inferred half-width; w_1186036886 intersects b_506786147, source conflict not proven to be screenshot building. Four eligible straight local roads with archived 7m width can provisionally fit approximately 3.80m (w_30752788), 4.61m (w_30752793), 4.65m (w_30752797), 5.49m (w_518593035) without source movement. Actual runtime fit uses localWgs84Metric; figures are approximations from independent planar inspection. No evidence of global Earth scale error.
Candidate implements medianCandidatePartition, convergent finite widening, roadBuildingWidthFit, buildingSidewalkClearance, guarded boulevardCrossingWidthEvidence (4m legacy crossing instead of class expansion to 8.4m), junctionSurfacePolicy, divided-lane paint gate, actual median blocker ordering, shared finiteBoundsIndex and extracted sidewalkCrossingTopology. Tests registered: median-station-partition, civil-bounded-index, building-corridor-clearance, civil-finish-paint. True centreline conflict, unsurveyed building architecture, complete island polygons, sidewalk/drainage/bridge reconstruction and browser stall are NOT VERIFIED or unresolved; no claim of owner acceptance. No source or Earth scaling changes.


### v0.1.101 production divider-area replacement (2026-12-01)

Owner reported additional median splits after v0.1.100. Earlier 216.5s recording displays v0.1.99 in HUD and was inspected at ten-second intervals; repeated cap/fragment pattern near roundabouts and recurring browser stall visible. Exact prior Cloudflare 9eae5199-3969-434e-8ef2-015575f5f569 100/100, 5382 records zero failures. Replaced live chunkRoadBuilder.ts per-strip emitMedianGeometry call with dividerAreaMesh.ts -> dividerAreaPlan.ts; raw dry/measured-filtered dividerCandidates from chunkCorridorTopology.ts and chunkCorridorTypes.ts. Planner consumes medianRoadFootprint.ts, medianFootprintIndex.ts, medianTaperProfile.ts, finitePolygonDifference.ts, medianPolygonBudget.ts, finiteBoundsIndex.ts, roundaboutCurvePlan.ts, polygonResidualBoundary.ts; emitter uses exact Float32 roadSurfaceTriangles.ts and material buffers. Union before exterior curb/turf inset; no old rounded emitter fallback. Legacy clipped/capped diagnostics and regression fixtures intentionally retained; full removal requires migrating diagnostic consumers and historical tests. New tests/divider-area-reconstruction.ts registered in validateGeometry.mjs; independent union area, perimeter and mesh/support, actual archive diagnostics, crossing and separate grade controls. No source gaps filled without evidence; no cross-chunk union, surveyed completeness or runtime acceptance. Budget failure explicitly aborts plan rather than generating split fallback; new runtime cost not measured. Full dependency inventory regeneration outstanding; Cloudflare/owner pending.


### v0.1.102 — owner rejection and independent footprint replacement (2026-12-01)

Owner rejected repeated explanations and refused further owner testing without verified engineering evidence. Prior 216.5s video HUD shows v0.1.99, not v0.1.100; later complaint reports additional splits, not a verified v0.1.101 capture. Exact GitHub d0c43f4f916a710e2c96ec7cd4c40c7171107c93 v0.1.101 Cloudflare f3d58f70-03d0-4c25-ad58-7e4ec1ec290e stopped FAIL. Observed civil-corridor-integration AssertionError: new yellow area vertices compared to the obsolete old rounded geometry. Logs truncated in large array diff; complete outcome not established. Last validated deployment c3ef0885302c6d1b4137eca1fcce087916cc0f99 v0.1.100. Audit established that v0.1.101 still consumed the old resolveDualCarriagewayMedians candidates and whole water/measurement cuts; union could not create omitted land. Actual archive bz_r90_c57 inspected: w_25976981 (Freetown Street) shares endpoint 17.504187,-88.196024 with w_25976988 (Freetown Road); opposite w_375964432 (Freetown Road). Guard exact known alias via archivedBelcanCarriageway and existing shared endpoint geometry. New actual-facing-edge construction independently derives complete finite cells, retains anchored widening and eligible terminal wedges; no old inference or cap calls in runtime. src/planet/chunkMedianGeometry.ts deleted, original inference removed from chunkCorridorTypes.ts; historical fixtures moved under tests/legacy and original test assertions retained. New physical exclusions use finite actual polygons, grade contact uses real convex witnesses, defining road edges have no artificial reserve, core uses emitted polygon chords. Sidewalk corner and residency consumers use new cells. New independently derived expected road-gap mesh/support probes use actual Belcan/Freetown archive and synthetic widening and negative controls. Exact Cloudflare NOT RUN at authoring; full real-world coverage, arbitrary curved geometry, cross-chunk, runtime stall, building and other civil issues NOT VERIFIED. No request for owner test until independent evidence. Full generated inventory remains stale; affected paths mapped manually.

### v0.1.103 follow-up to failed replacement gate

Exact v0.1.102 build 766a4e46-7b9c-48a7-a6fa-bd12d22348c7 stopped FAIL, 91/102. Ten invalid bounds failures originate in area union; short turf interval can return an empty envelope while boundedResidualFaces previously retained it with infinite bounds. Independent Freetown archived alias assertion also failed. Raw archived coordinates show flared opposing road edges rather than parallel chords. New guarded exact pair admission uses actual opposite station directions and measured Belcan ring diameter as a finite search/width bound, not guessed new land; physical exclusions and grade checks remain. No claim this covers all real gaps until exact tests pass. Owner not asked to test. Candidate NOT RUN at authoring.

### v0.1.104 audit after owner rejection

Exact v0.1.103 build 1dd197cd-34ab-431e-9b3f-e240d599da33 FAIL 101/102. Alias cells exist; failing line 137 minimum six actual gap probes (not a missing mesh assertion). Archived ring source centroid from unchanged archive inspected via GitLab d0c43f4: 17.5042749091,-88.1963683636; approximate outer radius evidence 34.835m, east tangent longitude -88.19604024; three of four original Freetown longitudes lie inside this approximate disk at its central latitude. Actual clipped footprint sample coverage still requires Cloudflare verification. Retain original stations, densify true road triangle overlap, exact obstacle polygon instead of AABB exclusion; log all counts before assertions; at least six positive witnesses across at least two distinct stations. Separate confirmed production defect: medianTurfSpan still classified individual cells before union; remove this call and select actual connected physical component material using surviving wide evidence area, then exterior-only inset. New synthetic mesh/support neck probes and separate narrow controls. Provisional material decision, no surveyed finish, cross-chunk union, browser or visual acceptance. No owner test requested. Candidate NOT RUN at authoring; full generated dependency inventory remains outstanding.

### v0.1.105 actual Freetown coverage failure audit

Cloudflare c850a0c6-cb94-4252-bdd0-ae498eba681d exact bf5efa00c6d1430679a108b5e0d96e474b9d49ea FAIL 101/102. Freetown 112 eligible probes at 39 stations; ray x38.62349323867177 z8.110141446817963 missed top mesh. Archived w_25976981 and w_25976988 share 17.504187,-88.196024 with service/unpaved w_924538579. Actual code requires exactly two incidents to share miter; approximate local source chord calculation places failing point inside the discontinuous facing edge station interval. Unique through-road section added without suppressing real junction count or third leg; exact failure ray remains an assertion. No independent browser evidence, no complete median acceptance, no owner testing request. Full validation pending. Cross-chunk coverage, runtime stalls, remaining historical defects and generated inventory remain open.


### v0.1.106 — second failed Freetown witness and physical terminal audit

Exact v0.1.105 Cloudflare 9d9a1abe-2a0c-467b-95fc-351dd83e7538 FAIL 101/102. Retained prior ray passed; second failed at x39.324367974799515 z8.994720780534998. Exact logged shared miter and WGS84 archive endpoint place this point approximately 0.24m within adjoining through carriageway, not a confirmed missing divider. Require actual emitted road mesh and support at exact witness before accepting negative median ray; retain original legal positive witnesses and add complete carriageway gap sampling. Separate production discrepancy: dividerRoadEdges used unextended source chord while road mesh/footprints used 12cm endpoint overhang. Share one signed endpoint helper across all three; preserve original source station ownership fractions. Add positive and negative terminal mesh/support probes. No archive changes, no fallback, no reduced eligible minimum, no browser acceptance. Candidate NOT RUN at authoring; full inventory outstanding.


### v0.1.107 — failed connectivity/ownership regression and shared sidewalk endpoint repair

Exact v0.1.106 Cloudflare dda73835-0668-44ce-9190-3546d29197c9 stopped FAIL 100/102. paired-carriageway-paint line 36 interval mismatch; divider-road-edge-reconstruction missing full widening mesh x24,z1.190459340771462; neither Freetown witness reached. Removed endpoint-only divider connectivity algorithm; now actual finite trapezoid overlap/edge contact with local grade, indexed bounded queries and seeded components. This addresses the discontinuity in eligibility introduced by overlapping road terminals; exact failing fixture retained. Pair paint/sidewalk intervals intersect both unextended source station ranges; .995 whole-side shortcut removed. Also fix actual through-road sidewalk topology: crossing cuts recognize verified throughSection pair, and renderer retains a physically uncut opposite sidewalk at exact shared cross-way endpoint, with real third branch and reverse-orientation tests. No existing assertions removed or weakened, no source geography mutation, no production promotion. Candidate NOT RUN at authoring; independent browser, building, drainage, terrain and complete visual acceptance unresolved; full generated map outstanding.


### v0.1.108 deployed rejection audit and construction repair

Owner rejected deployed v0.1.107 despite Cloudflare 5a775854-0390-44d9-a857-ca76717c8fff success, 102/102 geometry, preview 5c244a6c, exact release manifest SHA a1cf73202d364beb3e5824bafd7a06a698b34f42471ac67dc1dba0c5c39b4137. Removed unconditional re-resolution of all active corridors on neighborhood change: residentCorridorCache.ts reuses immutable source and exact elevation traces, evicts only derived snapshots, source replacement/elevation changes invalidate. No claim of measured frame time or elimination of synchronous initial builds. Fixed visible support probe missing turf. Divider physical exclusions now match actual uncovered drain state and subtract finite corrected source building footprints, not bounding boxes. Preserved existing assertions; added independent negative/positive mesh and support controls and topology invalidation/reuse tests. Building exclusions conservative, not surveyed, current test status NOT RUN. No world asset mutation or production promotion. All other owner-rejected geometry, terrain, bridge, building interiors and runtime acceptance remain unverified.


Validation-fixture correction: exact v0.1.108 first candidate 51e934250b54cbb6998ba2340d92dc3a24ee58bd Cloudflare build 755bbe63-e6f8-4203-8100-544906c454c3 explicitly cancelled before completion; original synthetic concave building area was 5.7m² below unchanged construction gate of 6m². Expanded only its east edge to make area 8.6m²; all expected probe coordinates and assertions remain unchanged. No production changes in corrective commit; v0.1.108 version retained, validation pending.


### v0.1.109 screenshot rejection and runtime surface ownership

Owner re-rejected 16 screenshots (06:08:53–06:16:29 Belize, design reference 08:33:04), predating exact v0.1.107 preview deployment 09:54; no exact screenshot SHA visible. v0.1.108 137884cb833bf30e96022ac5a4feec6e6bb8278f direct Cloudflare 6af48923-44e5-455d-9852-59e15838b6a9 success, not owner accepted. Removed pre-union individual owner candidate filter from live divider builder; full local area and material plan now constructed before emitting only owned faces and actual exterior walls. Added split ownership turf, wall and support controls. Shared finite corrected concave ground polygons with ordinary road residual triangles, paint draping, divider road footprints and residual junction pads; no source width/location change. Existing verified North Front landing no longer receives redundant 12cm pavement overhang; all shared road-edge consumers use same landing rule. No old assertions weakened. Conservative ground occupancy, not surveyed wall/bridge or global cross-chunk union. Candidate NOT RUN at authoring; browser/complete gameplay acceptance, other bridge overlaps, junction wedges, full interiors, terrain and global ownership remain unresolved. No archive mutation or production promotion.


### v0.1.110 global corridor repair after 2026-12-01 seam recordings

Owner directed GLOBAL corridor-first repair, not road-ID workarounds. Exact v0.1.109 Cloudflare e7b90d58-834a-47f2-8fbb-bb1b125fe7f2 FAIL 101/102 at divider-area-reconstruction internal ownership wall; fixture used a real 4m-to-1.2m-to-4m width transition and incorrectly forbade its exterior transverse shoulders. Corrected oracle distinguishes interior central neck from genuine shoulders; requires external shoulder walls, preserves prior turf/support and other negative controls. Actual production replacement: pairedCarriagewayDimensions.ts detects corroborated narrow legacy single-passage widths from substantial finite parallel opposing same-identity source overlap before topology, no location IDs. Retains existing 3–4.5m legacy estimate only with this provisional context; explicit widths/lanes, local observed overlays and other road classes retain precedence. Opposite direction, noncoincidence, explicit two-way, grade-separated bridge and roundabout controls. This removes the 4m-to-7.4m expansion for eligible paired secondary ways; not surveyed dimensions. roadBoundaryPlan.ts centralizes ordinary pavement cross-sections and finite quads for renderer, median facing edges and road obstacle footprints; removes duplicated calculations. Added actual road mesh/support/median/paint fixture and archive witnesses w_979913182/w_30753322. No source geography mutation. Candidate validation NOT RUN at authoring. Full curvilinear shared alignment, width transitions, cross-chunk assembly, other civil defects and browser acceptance remain open; no completion claim. Existing global directive remains. No production promotion.


### v0.1.111 owner rejection and upstream global repair

Owner rejects repeated partial repairs and directs global audit/removal. Exact v0.1.110 564b95bf19ea801c564b5df77ea92dbda94fcf37 Cloudflare 17c75824-001a-474b-9138-59ae16c7c1a5 succeeded 102/102, unique preview 4a45fa41, no owner acceptance. Production v0.1.111 removes facingRoadEdges group-wide projection/filter loop: physical finite boundary chords indexed before projection, each unordered spatial pair considered once; stable preferred chart for aligned legs, pair-local tangent chart for turning legs, reviewed flared ring constraint preserved. Cell connectivity now uses true world coordinates and cell-local grade rather than mixing incompatible station frames. Added independent horizontal/perpendicular mesh/support positive and exterior/road negative controls. Removed per-ID minimum corroborated length; directly evidenced narrow same-width way fragments aggregate support only at unique exact compatible source endpoints, no uncorroborated propagation or forks. Explicit narrow one-way/one-lane width evidence bypasses generic class minima; explicit surveyed widths and multiple lanes retain precedence. Upstream pairedSinglePassage semantics consumed by paint across median gaps; removed nine-road ID-only opposing paint exception, replaced with global narrow unclassified source uncertainty rule. Added split-source actual pavement/support/paint and short isolated control. No geographic archive changes, no assertion removed. Local git clone blocked by DNS. Repository tree enumeration complete (635 entries, 266 src blobs at baseline), detailed source audit scoped to corridor and related consumers; full semantic codebase audit NOT COMPLETE. New candidate NOT RUN at authoring; no claim of global curved joint closure, cross-chunk reconstruction, surveyed widths, all other infrastructure fixes or visual acceptance. Full generated inventory outstanding. No production promotion.


### v0.1.112 December 1 recording rejection

Owner rejected exact v0.1.111 recordings 124321 and 124503 (5,780 frames decoded, 97 sampled frames visually reviewed; not full individual visual inspection). Saint Thomas Street w_375964431/w_375969220 tertiary roads excluded by major-only divider gate. Removed class restriction, whole approach zone rejection, legacy centerline pairing loop in roundabout sidewalk restoration, and artificial transverse reserve in divider clipping. Canonical finite source side claims are combined per side; corroborated narrow paired ownership suppresses synthetic inner sidewalk even where malformed pavement consumes the physical gap. Unnamed admitted circular cores now own their emitted pavement. Core exclusions clipped to local compatible grade. Shared physical divider contact grades now welded with actual finite T-junction subdivision and common heights, preserving unrelated separate grades; turf inherits concrete height field and full component perimeter. New real Saint Thomas four-station positive median/negative sidewalk and synthetic tertiary, related grade, core and unnamed ring regressions. No archive changes, no geographic relocation, no survey or owner acceptance. Dedicated unjointed median finish, full shared curvilinear corridor alignment, complete source inventory and semantic audit, cross-chunk, terrain/building/bridge/drainage and browser closure remain unverified/incomplete. Candidate validation not yet run at authoring.


## 2026-12-01 12:58:44 — False flooding and canal bank discontinuity

Owner recording 2026-12-01 12:58:44, v0.1.111 HUD; 1,807 decoded frames, 31 visually sampled. 04–12s Princess Margaret 17.5055–17.5056/-88.1962 missing both bank guards and wall protrusions; 14–60s false water near Helen Ledlon, University Heights, Sundial and Coney Drive. Bounded owner-confirmed dry-ground correction before mapped hydrology (0.4m existing urban dry threshold, envelope estimated from HUD, not surveyed). Removed common transverse bank-clearance union, extra centerline interval widening and midpoint crossing inference from production topology, replaced with independent bank intervals and finite centerline crossing. Removed longitudinal concrete overlaps and duplicated submerged upper wall volume. Archived DEM route and synthetic finite bank geometry tests added. Actual road-bank clearance at the recorded canal station and full dry-land extent not yet verified; no source data mutations, no full-codebase audit or visual acceptance. Candidate tests NOT RUN at authoring.

Source: `src/geospatial/observedDryTerrain.ts` → `terrainSampleCore.ts` → rendering and collision sampler; `src/planet/channelCrossingOwnership.ts` → `chunkCorridorTopology.ts` → `chunkChannelGeometry.ts`. Tests `tests/recorded-dry-ground.ts`, `tests/finite-channel-ownership.ts`. Full generated map regeneration outstanding.


### Inherited divider validation failure

Exact v0.1.112 Cloudflare 45635b2e-62ca-4e76-8afb-c7c77b5c5514 failed 90/102; repeated dividerGradeWeld.ts faceHeightAt outside finite face w_25977593 from actual residual turf contact. Replace dimensionless barycentric boundary tolerance with exact triangle membership and finite edge projection within existing 1 micrometre weld tolerance. Add thin-face metric contact and genuine exterior negative regression; all original assertions retained. Numerical diagnosis is a candidate, not proof of all 12 failures resolved. v0.1.113 canal/terrain candidate build 02fc3448-fc42-4a93-a12e-bc50b24ce86d running when inspected. New exact candidate tests not run at authoring; no visual or production acceptance.


### v0.1.115-alpha — finite divider contact membership
v0.1.114 early Cloudflare geometry failure road-geometry-ownership, w_25981989, despite finite height projection; actual failure remains unclosed. Remove expanded infinite half-plane contact membership from dividerFaceContact and dividerGradeWeld; acute tips can falsely extend a tiny normal tolerance into millimetre-scale longitudinal witnesses. Use finite centroid fan or finite edge distance, validate intersection witnesses on both faces. Add acute-tip disjoint and true shared-edge controls; retain all prior assertions. v0.1.113 Cloudflare 92/104 geometry: both new recorded-dry-ground (5 archived DEM witnesses and mapped creek) and finite-channel-ownership passed. Full build and visual acceptance not verified.


## 2026-12-01 14:05:27 owner recording — v0.1.116 candidate

Owner recording 2026-12-01 14:05:27, v0.1.115 HUD, 138.2s; 46 frames visually sampled every 3s, silent audio. BelCan/Freetown/Princess Margaret/Coney approaches show fragmented islands; University Heights/Marbee Cone junctions have missing surfaces and interior sidewalks; northern dry-ground corridor visibly improved but southern Philip Goldson Highway and Estella Metzgen/Aloe Vera/Rosalind Bradley canal banks remain flooded. Extend provisional dry-ground evidence envelope south/west (17.50635–17.50855, -88.20655–-88.2038), preserve mapped hydrology, add archived route probes. Remove global quantized line-key perimeter cancellation, use indexed finite overlaps and consistent numerical broad-phase tolerance; add 0.02 micrometre bin-boundary and genuine 1cm opening controls. Use local terrain's actual visible-canal raster to reject competing horizon ocean waves inside emitted canals. These changes target demonstrated mechanisms, not proof of all recorded median/road gaps, rail continuity, surveyed land/water bounds or browser shader correctness. No source archive mutation or weakened gates. Exact candidate Cloudflare validation and visual acceptance pending.

Inspection stations (rounded HUD camera/player positions, not surveyed defect boundaries): BelCan 17.5042/-88.1966; Freetown 17.5042/-88.1954; Pallotti 17.5055/-88.1961; compact Princess Margaret/Coney ring 17.5080/-88.1974; Helen Ledlon 17.5120/-88.2051; University Heights 17.5111/-88.2050; Blue Marlin 17.5111/-88.2032; Philip Goldson 17.5081/-88.2045; Estella Metzgen 17.5071/-88.2049; Aloe Vera 17.5070/-88.2057; Rosalind Bradley 17.5074/-88.2062. Remaining road polygon/sidewalk continuity, full median area inference, visible bank railing, building fidelity and exact surveyed flood extent are not accepted.


## 2026-12-01 — owner maximum-detail map and 3D comparison recordings

See [mandatory maximum-detail reference acquisition](world-reconstruction.md#2026-12-01--mandatory-maximum-detail-reference-acquisition-and-physical-feature-reconstruction) for evidence timestamps, source audit, repair requirements and acceptance gates. No new gameplay code or source dataset changed in this documentation update.

### Uncommitted repair continuation 8

See [consolidated repair working record](consolidated-repair-working.md) and [priority source audit](uncommitted-priority-source-audit.json) for verified existing pack records and actual local integration. None of the nine owner priority locations has received completed native geometry or visual acceptance.

## v0.1.118-alpha engineering checkpoint — 2026-12-02

Six global engine repair groups transferred from continuation 06; scope and fixture results in [consolidated repair record](consolidated-repair-working.md). All location-specific visual/traversal gates remain open. Separate uncommitted global width/building-fit checkpoint and latest recording raw bytes unavailable; 61 reported native support failures unresolved. No location or owner acceptance from synthetic tests. Exact candidate CI and deployed SHA require verification before asking for playtesting.
