# 10-99 — G08 dump truck engineering vehicle

Baseline 8c76442. Owner requested spawn, entry, driving with realistic weight and physics; real roads and geometry validation. Status: Partially Implemented, validation pending. Source is authoritative. No full simulator parity claim.

## Model and provenance
Generic 6x4 vocational dump truck. Manufacturer reference https://d2s3n99uw51hng.cloudfront.net/static/mack_granite_voc_spec.pdf ; example 66,000 lb GVWR and 212 inch wheelbase https://www.soarr.com/for-sale/trucks/specs/16250669/2024-Mack-Granite-GR64BX ; design vehicle context https://www.txdot.gov/manuals/des/rdw/chapter-4--basic-design-criteria/4-3-traffic-characteristics.html . Configured 8.8 x 2.55 x 3.45 m, 5.4 m effective wheelbase, 14,000 kg tare and 15,000 kg payload (29,000 kg total), 320 kW power and 2,300 Nm torque. These are representative engineering selections, not measured individual truck data or Belize legal weight limits. Tire friction, gearing, braking, drag and rolling coefficients are provisional calibration inputs.

## Controls and lifecycle
T spawn near player on suitable active registered road; if no fit, explicit failure. G enter near cab; G exit only stopped at safe side. W forward, S brake-to-reverse, A/D steer, Space service brake, V camera, L toggle stationary engineering payload. Single session truck; no save/network state or cargo animation. Free flight and teleport blocked while occupied. Title return clears test truck. HUD shows speed, mass, gear, RPM, blockage and actual vehicle coordinates.

```mermaid
stateDiagram-v2
 [*] --> Absent
 Absent --> Parked: T / valid road fit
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
