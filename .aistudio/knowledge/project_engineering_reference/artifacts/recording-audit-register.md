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
