# 10-99 — G08 dump truck engineering vehicle

**Current checkpoint:** [R138 continuation state](continuation-state.md) controls current status, open gates, source authority and next-task order. Earlier dated evidence is historical; do not treat prior validation as fresh R138 evidence.

## R114 — current native binary64 migration contract

Existing truck mechanics are legacy reference. Native simulation must use binary64 dimensions, masses, velocities, suspension, contact and collision, with independent actual six-wheel support and traversal fixtures. No port or native driving acceptance claimed. Read [native renderer ADR](native-renderer64.md), [precision audit](numeric-precision-audit.md), [terrain storage](native-terrain64.md) and [controlling roadmap](physical-world-roadmap.md). Earlier revision-specific evidence below remains historical; it does not describe a compliant native game.

Baseline 8c76442. Owner requested spawn, entry, driving with realistic weight and physics; real roads and geometry validation. Status: Partially Implemented, validation pending. Source is authoritative. No full simulator parity claim.

## Model and provenance
Generic 6x4 vocational dump truck. Manufacturer reference https://d2s3n99uw51hng.cloudfront.net/static/mack_granite_voc_spec.pdf ; example 66,000 lb GVWR and 212 inch wheelbase https://www.soarr.com/for-sale/trucks/specs/16250669/2024-Mack-Granite-GR64BX ; design vehicle context https://www.txdot.gov/manuals/des/rdw/chapter-4--basic-design-criteria/4-3-traffic-characteristics.html . Configured 8.8 x 2.55 x 3.45 m, 5.4 m effective wheelbase, 14,000 kg tare and 15,000 kg payload (29,000 kg total), 320 kW power and 2,300 Nm torque. These are representative engineering selections, not measured individual truck data or Belize legal weight limits. Tire friction, gearing, braking, drag and rolling coefficients are provisional calibration inputs.

## Controls and lifecycle
T spawn or replace near player on suitable active registered road; previous parked truck and collider are cleared before searching. Occupied T requires stationary safe exit; if no fit, explicit failure and no truck remains. G enter near cab; G exit only stopped at safe side. W forward, S brake-to-reverse, A/D steer, Space service brake, V camera, L toggle stationary engineering payload. Single session truck; no save/network state or cargo animation. Free flight and teleport blocked while occupied. Title return clears test truck. HUD shows speed, mass, gear, RPM, blockage and actual vehicle coordinates.

```mermaid
stateDiagram-v2
 [*] --> Absent
 Absent --> Parked: T / valid road fit
 Parked --> Absent: T / clear old truck before search
 Parked --> Occupied: G near cab
 Occupied --> Parked: G stopped and safe exit
 Occupied --> Occupied: fixed-step drive or blocked contact
 Parked --> Absent: title reset
 Occupied --> Absent: title reset
```

## Modules / ownership
- [dumpTruckSpec](../../../../src/vehicle/dumpTruckSpec.ts): immutable SI parameters.
- [dumpTruckDynamics](../../../../src/vehicle/dumpTruckDynamics.ts): longitudinal torque/gear, power/traction cap, rolling/drag, grade, braking, signed speed, bicycle curvature and steering rate. 60 Hz fixed steps. No arcade instantaneous velocity.
- [dumpTruckWorld](../../../../src/vehicle/dumpTruckWorld.ts): six wheel support samples, true ECEF offsets, conservative body obstruction, safe spawn/exit. Uses existing active analytical collision; unsupported movement rejected.
- [dumpTruckMesh](../../../../src/vehicle/dumpTruckMesh.ts): separate scaled exterior geometry, wheel animation.
- [dumpTruckController](../../../../src/vehicle/dumpTruckController.ts): input ownership, vehicle state and camera, independent clock, HUD, resource lifetime.
- [earthSceneScript](../../../../src/planet/earthSceneScript.ts): integration into current scene/map/origin; existing oversized orchestrator requires further decomposition.
- [dump-truck regression](../../../../tests/dump-truck.ts): deterministic dynamics, geography and prop clearance.
- [corridorPropClearance](../../../../src/planet/corridorPropClearance.ts): rejects procedural lamp/tree placement on neighbouring road and junction envelopes; does not certify surveyed placement.

## Acceptance and limits
Not a full rigid-body simulator: no sprung/unsprung mass integration, independent tire contact forces, differential torque, pneumatic braking delay, slip, crash impulses, suspension articulation, rollovers, damage, hydraulic dump bed, load shift, audio or durability. Camera obstruction and truck-body clearance are approximate analytical checks, no exact swept polygon or underpass ceiling solver. Vehicle-ground pose is supported by wheel sampling, not free-fall physics. No claim of comparison with best simulators until measured acceleration, braking distance, steering radius, axle load, grade, loaded/unloaded and surface tests against specific reference vehicle. Need browser/owner actual spawn, entry, forward/reverse, turn, brake, load, exit, roundabout and road/bridge route testing. No runtime acceptance yet.

## Latest recording audit
2026-11-27 20:33 recording: road geometry and vehicle clearance, lamp/tree encroachment, school fence vs drain ambiguity, road/sidewalk/canal gaps, architectural detail, overpass/monument, character and planetary flight. Prior [recording register](recording-audit-register.md) remains active. This commit targets the specific procedural prop placement defect and first vehicle fixture; no arbitrary road widening or invented school fence/drain dimensions. Remaining survey, lane semantics, turning geometry, swept-path coverage, independent road mesh parity, fence and drainage reconciliation, building/character/visual fidelity and performance remain OPEN.

## Follow-up implementation and validation
- First truck commit a6c92d9 engineering [46099639024](https://github.com/vibecodetech/10-99/actions/runs/46099639024) and knowledge map [46099639002](https://github.com/vibecodetech/10-99/actions/runs/46099639002) completed success. Public browser denied access; local browser running at observation. First commit did not have a dedicated truck browser case.
- Follow-up adds parked vehicle finite perimeter collision, exterior hood/chase camera (not interior), visible approximate cargo, safe door telemetry and actual browser smoke case. Registry fixtures check six-wheel support, narrow-road rejection and parked collision. Camera, full vehicle collisions and braking still approximate.
- Construction now preserves metric tagged road width, lane estimate provenance, oneway and junction tags via scripts/narco/roadSemantics.mjs; runtime respects explicit provenance. Existing pack unchanged; legacy widths remain estimates, no global widening/shrinking or fabricated survey. New source construction/validation needed before changes affect current Belize roads. Exact junction boundaries, swept paths and school fence/drain evidence remain open.

## Owner recording 2026-11-27 20:52 — 136.73 s
- 00:00–00:19 North Front Street bridge w_1092725323, 17.4963,-88.1873, 2.1 m ASL, 14,000 kg, 0 km/h, generic blocked warning. Exact source endpoints join w_30751890 and w_1092725322. All three stored at 4 m; approach runtime width 6.4 m, bridge used 4 m. Source geometry length ~6.6 m. No surveyed width available. Now short bridge uses same effective width and actual deck triangles, reports carriageway not total deck width. Regression uses actual source coordinates and controlled flat approaches, not proof of runtime road continuity.
- T now clears old vehicle and collider, then searches near current player; if no safe site exists truck stays despawned, explicit failure. Occupied T requires stationary safe exit first. Spawn requires safe door and 1 m continuous movement in either direction. Wheel checks use prior pitch/roll contact height, emit specific failure reason. Full runtime bridge traversal unverified.
- 00:23–00:50 atlas; 00:50–01:36 Flag Roundabout/Freetown Road: angular junctions, uneven/asymmetric lanes, medians and kerb discontinuities, grass wedges, sparse generic buildings and landscaping. 01:36–01:58 Freetown Road ~17.5044,-88.1955: isolated water polygon, player falls from 2.4 m to -0.8 m ASL, classified Inland Canal/Creek; below road visible, no proof of valid mapped open drain. Requires DEM/hydrology versus render footprint investigation, not a blanket invisible floor. 02:03–02:16 T refusal observed; now implemented replacement. Earlier full audit remains active. No external surveying or architectural reconstruction performed in this pass.


## 2026-11-27 21:00 Belize — Freetown P0 source investigation
Baseline [2aa76fb](https://github.com/vibecodetech/10-99/commit/2aa76fb283079b61b3e4c4adab99d1f88f01abce). No new gameplay fix or acceptance in this documentation-only pass. The recording's approximate point is 17.5044,-88.1955; elevation 2.4 to -0.8 m. Retain earlier 118-item register and subsequent 104-item review without adding their counts (overlapping scopes).

### Verified code contracts and discrepancies
- [Hydrology index](../../../../src/world/narcoHydrology.ts) ingests simplified overview polylines and chunk polylines into the same grid, deduplicating by ID. Overview IDs are generally distinct from detailed IDs; the nearest query scores distance minus half-width, with projection clamped to endpoints. This permits rounded end caps and competition from differently generalized geometry.
- [Terrain sampling](../../../../src/geospatial/geospatialPipeline.ts) carves using that query plus a bank slope. The inland-water classification can also be true for negative urban elevation without a confirmed channel footprint. A HUD label is therefore not proof of a mapped drain at the point.
- [Waterway dimensions](../../../../src/world/waterwayDimensions.ts) uses explicit width evidence when usable; default half-widths are 19 m river, 7 m canal, 0.45 m drain. These are estimates, not survey measurements.
- [Local mask](../../../../src/planet/localCanalMask.ts) rasterizes finite ribbons from visible channel segments; [channel geometry](../../../../src/planet/chunkChannelGeometry.ts) renders finite channel spans and selected covered-drain surfaces. The query radius/caps, source selection, and mask/mesh do not establish identical footprints.
- [Physical support](../../../../src/planet/worldCollisionSystem.ts) rejects infrastructure above current altitude + 0.32 m during normal traversal, then falls back to the terrain sample if no eligible collider exists. Do not relax this globally: it prevents snapping onto higher structures and roofs.
- These are source-confirmed potential mechanisms, not proof of the cause at the exact recording location. The overview artifact returned empty content via the repository connector; no exact feature ID, footprint, or surveyed drain profile was confirmed. No global elevation clamp or fictional cover authorized.

### Real-world reference leads (research only)
- Belize City Council, guard rails, sidewalks and medians near Flag Monument: https://www.belizecitycouncil.org/news.php?news_id=95
- Council drainage works on Freetown Road, Atlantic Bank to Mapp Street: https://belizecitycouncil.org/news.php?news_id=539 and site walkthrough https://belizecitycouncil.org/news.php?news_id=541 . These establish documented drainage works, not that the reported point is open or covered.
- Will Moreno aerial of the highway entrance, overpass and Flag Roundabout: https://ambergriscaye.com/photogallery/250716.html ; use for spatial/architectural reference, not uncalibrated metric dimensions. Record dates, usage rights and evidence provenance before derivative asset use.

### Reproduction and acceptance gate
1. Retrieve exact L2 chunk and overview geometry around reported point; resolve IDs, classification, original versus corrected polylines, source width/evidence and source ownership.
2. Sample independent visible mesh and physical support across the affected sidewalk, road, banks, channel interior and both finite endpoints, including overview-to-detail hydration and chunk boundaries. Record actual player coordinates/elevation, raw DEM, carved elevation, chosen hydrology feature, collider kind/elevation and mesh hit.
3. Reproduce owner approach at walking speed, retain positive open-channel and genuine covered-drain controls; distinguish real depression from phantom void. Correct the proven source mismatch without arbitrary global widening, invisible ground or disabling vertical reach.
4. Require rendered/collision parity and uninterrupted legitimate pedestrian/vehicle routes, negative tests for real open water and elevated bridge underside, world integrity, type checks, geometry regression and browser/owner acceptance. Exact-revision test not run in this pass.

Validation: branch identity verified at investigation start; combined status and PR-filtered workflow lookup returned no checks/runs, which is not evidence of successful push workflows. Public release endpoint inaccessible to this session; deployment NOT VERIFIED. Local full build and runtime tests NOT RUN.


## Owner recording 2026-11-27 21:07 — 114.7 seconds
Baseline 7f5a74f2861255121db34e54ed45361aff189b64; deployed SHA not visible. T replacement and entry/exit worked in sampled recording; no full acceptance. 00:16–18 excessive pitch/cross-slope at North Front road edge; 00:48–01:12 fictional Swing Bridge overhead through-truss; 01:38 HUD front axle -1.07 m discontinuity; 01:46–54 camera below water/road and visibly suspended truck. Road/sidewalk/kerb/culvert/junction/landmark/building fidelity remain open.
- Truck support correction: [dumpTruckSupportPlane](../../../../src/vehicle/dumpTruckSupportPlane.ts) fits six contacts around actual chassis origin, estimates pitch/roll with consistent plane, reports residual. [dumpTruckWorld](../../../../src/vehicle/dumpTruckWorld.ts) predicts contacts using same origin, rejects nonplanarity above provisional 0.18 m and uses grade-aware body sample heights. This is not suspension. Existing grade/step restrictions remain; no arbitrary widening.
- [Controller](../../../../src/vehicle/dumpTruckController.ts) reuses character camera arm sweep for chase view against registered obstacles and raw terrain. Hood camera and character underwater clipping remain separate; no exact mesh sweep.
- [Swing side structure](../../../../src/planet/swingBridgeSideStructure.ts) replaces fabricated through-truss on named historic bridge only with open-top steel plate girder and yellow outer balustrades, matching sloped lateral barriers. [Bridge builder](../../../../src/planet/chunkBridgeBuilder.ts) owns deck and source placement; [road builder](../../../../src/planet/chunkRoadBuilder.ts) forwards yellow material buffer. Retain existing width/profile; unmeasured dimensions are provisional, no load certification or opening animation. References: https://belizing.com/3/Belize-City-Swing-Bridge/ ; https://lovefm.com/historic-belize-city-swing-bridge-set-for-replacement-with-japans-assistance/ ; JICA March 2023 report https://openjicareport.jica.go.jp/pdf/1000050750_01.pdf identifies historic 37 m two-lane steel bridge, documented 2022 heavy-vehicle restriction over 5,000 lb (2.2 t), not verified current restriction. Do not equate 14 t test-truck traversal with real-world permission or structural capacity. Historical form only; replacement project timeline unresolved.
- Regression fixtures added in tests/dump-truck.ts and tests/north-front-truck.ts. Full build/geometry/browser validation NOT RUN in this session; no owner acceptance. Knowledge map workflow must regenerate against exact new revision. Exact North Front route and hydrology/terrain footprint unresolved; do not weaken existing tests. Existing road builder physical LOC remains decomposition review candidate.


### Recording follow-up: surface parity, hydrology precedence and chase camera

- New recording 2026-11-27 21:07:11, ~114.7 s. At 01:48–01:54 HUD reports player idle around +1.1 m ASL although view clips below the water; distinguish from previous Freetown fall-through.
- North Front Street source IDs w_1092725323, w_30751890, w_1092725322 share endpoints. Mapped crossing length ~6.56 m; Northside Canal rw_1092724525 default width 14 m is not a surveyed width. Overview chord matches exact named endpoints but omits intermediate vertices. Detailed hydration now supersedes matching overview distance candidates in both orders. No raw asset or canal width change; true banks and abutments remain unresolved.
- Freetown HUD approximate 17.5044,-88.1955: nearest retrieved detailed drain rw_1297790527 ~2.44 m from rounded coordinate; raw 6 m legacy width, resolver defaults to provisional 0.9 m. Not proof of exact fall-through feature.
- Road/sidewalk support triangles now derive from emitted mitered quads with identical diagonal; index includes triangle bounds and terrain drape uses triangle footprint. Junction disks and median geometry remain separate. Tests: road-surface-parity.ts, waterway-precedence.ts, camera-clearance.ts; all wired to geometry suite.
- Character chase endpoint clearance now includes water surface for a non-submerged player and rechecks after damping. Obstacle contraction remains; genuine diving permitted. No claim of complete camera volume/mesh collision.
- New modules: roadSurfaceTriangles.ts (builder/markings), waterwayIdentity.ts (hydrology), cameraSurfaceFloor.ts (characterController); no new global controller. Existing large builder/registry/controller remain decomposition candidates; no broad refactor mixed into this repair. Validation and owner acceptance pending exact commit.

### v0.1.2-alpha infrastructure repair

Owner v0.1.1-alpha footage shows concrete crossing North Front road and actual player fall/swim. Finite bank clearance and retained-bank terrain profile implemented; no claim of truck route acceptance. See recording-audit-register.md and root CHANGELOG.md. Existing road/canal widths retained. CI pending.

## v0.1.35 dimensional probe continuity
src/vehicle/dumpTruckWorld.ts offsetTruck now delegates to src/geodesy/localEnuOffset.ts, preserving its ENU rotation and ECEF tangent displacement; spawnNear uses src/geodesy/localWgs84Metric.ts for local heading/distance ranking. Exact-pole planar road spawn explicitly unsupported. No drivetrain, chassis, suspension, wheel specification or collision threshold change. tests/local-physical-offsets.ts plus existing tests/dump-truck.ts and tests/north-front-truck.ts; CI pending. Browser truck case failed on baseline f0aa2303214ad7b9c3196148ccf8dc3fae931954; no traversal acceptance claim.

### R88 — local water support admission
`TruckWorld.fit` and `exit` call `legacyTerrainSupport.ts::isSubmergedSupport`. A positive-height bed in mapped inland water and any selected deck below its underlying local stage are rejected. Above-stage deck support retains the existing six-wheel plane, grade, road-only, body and exit clearance tests. R87 accepted controlled flat submerged support and exit at archived Macal coordinates; R88 rejects both. Synthetic deck below/above same stage controls use actual collision registry, not surveyed bridge geometry. No vehicle buoyancy or water dynamics, no actual browser/player drive test; existing .05 m minimum support threshold remains provisional. See R88 register and tests/terrain-water-support.ts.

### R90 — relative water-stage support eligibility
Implemented locally. Remove absolute +0.05 m wheel/exit eligibility floor from `dumpTruckWorld.ts`; `isSubmergedSupport` rejects water beds or decks below explicit stage and rejects nonfinite support metadata. Existing road-only kind, six-wheel continuity, plane residual, pitch, roll and body obstacle limits unchanged. `tests/terrain-stage-eligibility.ts` verifies actual registry fit/exit on controlled +0.01 m dry road and negative deck above a controlled drain stage, with submerged negative deck rejection. No road survey, buoyancy, browser vehicle traversal or deployed claim.

### R95 — parked mesh and physical perimeter residency
`dumpTruckController.ts::sync` publishes a parked perimeter only when the parked mesh is admitted; hiding the parked vehicle withdraws that runtime-only registration, restoring visibility restores the same pose/perimeter, and occupied trucks remain visible without their own parked perimeter. Actor-owned frames preserve paired visibility and collision even with high camera clearance. No changes to wheel dimensions, mass, vehicle dynamics or durable vehicle persistence. `tests/parked-vehicle-residency.ts` uses production controller, TruckWorld and physical registry (Three.js CPU group) to verify actual barrier withdrawal, restoration, stable identity, flush recovery, occupied/no-pose cases. R94 reproduced one active hidden parked barrier bundle. Actual driving/browser acceptance remains open.


### R96 — ground-only chase-camera obstruction
`dumpTruckWorld.ts::cameraBlocked` now queries `WorldCollisionSystem.queryTerrainElevation` to share the admitted dry terrain fallback. Wheel/support arbitration remains unchanged, as do physical dimensions, dynamics and existing water eligibility rules. No actual drive test or GPU performance acceptance.
