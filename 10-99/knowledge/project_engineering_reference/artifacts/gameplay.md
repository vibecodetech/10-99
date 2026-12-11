# R178 — current engineering increment

Owner-requested 12000/24000 m/s per-axis max flight; near-ground unchanged. Physical-camera near 0.22 m and actor-relative chase follow; separate detached inspection. Actual scope tests PASS, hosted/owner pending.

[Audit](r178-orbit-audit.md) · [Evidence](r178-validation-evidence.txt) · [Dependency delta](r178-dependency-delta.md) · [Current handoff](continuation-state.md).

## Prior record

# R177 — Current playable flight and release handoff

R177 owner-authorized early release v0.1.140-alpha on exact R176 staged tree 0d176e0183fd8b2a086fe70ea72159bd70735779, parent R175 1a7ea06f1ab757c84dfc8030711aed3a3601f2c0. R176 recovery checksums 11/11 and scoped fixtures 62/62 PASS fresh. R177 actual policy baseline 18/40 failures, repaired 40/40 PASS. Shared playable-character local clearance above highest bed, physical support or water stage; original horizontal 12/24 and vertical 5 m/s through 15 m clearance, then .5 per second gain (1 with Shift) capped at 6000/12000 m/s per horizontal magnitude and vertical component. Fixed-step damping, stale speed limiting, lateral reset on flight exit. 60 Hz flat reference ascent to 100 km clearance: normal 32.8167 s, Shift 19.1167 s, descent to .08766 m in 18.15 s. Not browser timing. Supplemental TS5.8.3 policy-only strict PASS; test typecheck blocked by local missing Node type declarations. Added real held-key character fixture and R176 registry transaction controls to geometry runner; full pinned application, integration, build and browser NOT RUN locally. R175 hosted exact 218/218 geometry and 5382 world records PASS. Full R177 hosted gate retained, no deployment claimed at preparation. Library executable recovery denied and direct Git DNS blocked. No dependency/L2 changes. Strict precision remains historical FAIL/BLOCKED; source registry 5/20; milestone 8/139 partial, 0/139 formal; 118 aliases. Owner early commit resets cadence, R178–R181 four uncommitted rounds, R182 next scheduled commit if no earlier owner instruction. Verify hosted exact build, actual actor and registry integration before proceeding. No ETA or owner acceptance.

[R177 audit](r177-player-flight-audit.md) · [Evidence](r177-validation-evidence.txt) · [Dependency delta](r177-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r177.txt).

# Gameplay mechanics encyclopedia — initial index

**Current checkpoint:** [R138 continuation state](continuation-state.md) controls current status, open gates, source authority and next-task order. Earlier dated evidence is historical; do not treat prior validation as fresh R138 evidence.

## R116 — current scope

R116 native physics64 point support is a numerical foundation, not implemented player movement. No new live controls, collision sweeps, vehicle behavior or deployed gameplay. [Native physical contract](native-physical64.md).

## R114 — current native binary64 migration contract

All existing browser controls and mechanics remain legacy reference behavior. Native port must preserve controls, dimensions, movement/contact, collision and state transitions; do not equate native renderer fixture results with gameplay. Developer telemetry must show actual binary64 global and body-relative coordinates and integrated flight, while UI display rounding must not modify state. No native gameplay is implemented. Read [native renderer ADR](native-renderer64.md), [precision audit](numeric-precision-audit.md), [terrain storage](native-terrain64.md) and [controlling roadmap](physical-world-roadmap.md). Earlier revision-specific evidence below remains historical; it does not describe a compliant native game.

[Knowledge hub](../README.md) · [Architecture](architecture.md) · [Core dependencies](core-dependencies.md)

| Mechanic | Source | Status |
|---|---|---|
| 1.8 m character, walking, sprint, jump, crouch | [src/character/characterController.ts](../../../../src/character/characterController.ts) · [src/character/humanRig.ts](../../../../src/character/humanRig.ts) | Implemented in code; full player acceptance open |
| WASD, Shift, Space, Ctrl | [src/character/characterController.ts](../../../../src/character/characterController.ts) | Source documented; runtime acceptance separate |
| V perspective, mouse look, wheel zoom | [src/character/characterController.ts](../../../../src/character/characterController.ts) | Source documented; runtime acceptance separate |
| Swimming/buoyancy | [src/character/characterController.ts](../../../../src/character/characterController.ts) · [src/world/narcoHydrology.ts](../../../../src/world/narcoHydrology.ts) | Partial; complete water-volume physics unverified |
| Fixed-step timing | [src/character/fixedStepClock.ts](../../../../src/character/fixedStepClock.ts) · [tests/fixed-step-clock.ts](../../../../tests/fixed-step-clock.ts) | Implemented; hardware performance separate |
| Developer free flight and geodesic measurements | [src/dev/freeFlightController.ts](../../../../src/dev/freeFlightController.ts) · [src/dev/geodesicMeasure.ts](../../../../src/dev/geodesicMeasure.ts) | Source exists; full smoke pending |
| Road, bridge, sidewalk and canal traversal | [src/planet/worldCollisionSystem.ts](../../../../src/planet/worldCollisionSystem.ts) · [tests/physical-corridor-surfaces.ts](../../../../tests/physical-corridor-surfaces.ts) | Partial validation, further geographic acceptance |
| Map, search and minimap | [src/ui/fullMapView.ts](../../../../src/ui/fullMapView.ts) · [src/world/narcoSearchIndex.ts](../../../../src/world/narcoSearchIndex.ts) | Source exists; full accuracy unverified |
| Multiplayer, economy, vehicles, missions, NPCs, combat | No verified implementation in snapshot | Design/implementation unverified; do not invent requirements |

## Conceptual locomotion state diagram

```mermaid
stateDiagram-v2
  [*] --> Grounded
  Grounded --> Airborne: jump or lose support
  Airborne --> Grounded: valid landing
  Grounded --> Submerged: water interaction
  Airborne --> Submerged: water entry
  Submerged --> Grounded: exit with support
  Submerged --> Airborne: exit without support
```

This is a conceptual acceptance model, not an exact enum or transition extraction. For each mechanic record ID, objective, inputs, events, state transitions, invariants, measurement units, state owner, interfaces, dependencies, failure modes, tests, evidence, performance budget and decision links. Verify against source.


## Source-backed mechanic details (baseline 14d2871)

[Physics and coordinate contracts](geodesy-physics.md) · [Validation](validation.md) · [Character source map](source_maps/src_character.md) · [Developer source map](source_maps/src_dev.md).

### G01 — Player startup, mode and spawn
Source [src/index.ts](../../../../src/index.ts), [src/planet/earthSceneScript.ts](../../../../src/planet/earthSceneScript.ts), [src/character/characterController.ts](../../../../src/character/characterController.ts). AppMode union is title/playing/paused. Startup installs runtime network guard, detects WebGL2, initializes world repository, starts scene; failure presents retry dialog. Scene handles loading required destination chunks before support selection and records safe fallback/actual coordinate. Player and free-flight have distinct input enablement. Default spawn preset 17.4956,-88.1864, altitude 2 m is an intended coordinate, not proof of actual spawn. Require cold/warm spawn, unavailable chunk, invalid WebGL, dry fallback, visible/hidden input gating and actual coordinate evidence.

```mermaid
stateDiagram-v2
  [*] --> title
  title --> playing: start and spawn
  playing --> paused: pause
  paused --> playing: resume
  playing --> title: return
  paused --> title: return
```
Conceptual transitions based on observed source, not full UI route enumeration.

### G02 — Locomotion and inputs
CharacterController owns position ECEF/geodetic, local velocities, input key set, yaw/pitch, grounded, jump buffer/coyote timers, locomotion and perspective. Source types LocomotionState idle/walk/run/sprint/crouch/jump/fall/swim; CameraPerspective third-person/first-person. Configured speeds, slopes and timing in [physics](geodesy-physics.md). Walk/run selection follows current controller algorithm; do not invent a run hotkey. WASD or arrows move, Shift sprint, Ctrl or C crouch, Space jump/swim up, V perspective, mouse look and wheel zoom. Verify controls and conflicts with UI modes; require actual motion, jump and support, pause and no input leakage. Water interaction is partial, not full fluid physics.

```mermaid
flowchart TD
  A[Enabled input and current state] --> B[Desired movement in local tangent frame]
  B --> C[Acceleration, gravity or buoyancy]
  C --> D[Horizontal collision correction]
  D --> E[Select supporting elevation]
  E --> F[Update ECEF/geodetic and grounded]
  F --> G[Select locomotion and animate rig]
  G --> H[Camera and telemetry]
```

### G03 — Frame timing and camera
Scene advances FixedStepClock only in playing mode and when full map not open; reset pending time on pause/map. Fixed step 1/60s, max 15 steps per frame with discarded time recorded. HumanRig consumes locomotion and speed for animation. First/third person and zoom affect presentation, not true-world scale. Verify no input or simulation leakage in paused/title/map mode, bounded catch-up, frame-rate variation, camera clearance and state continuity. Test [tests/fixed-step-clock.ts](../../../../tests/fixed-step-clock.ts).

### G04 — Atlas, minimap and geographic search
[src/ui/fullMapView.ts](../../../../src/ui/fullMapView.ts), [src/ui/minimapView.ts](../../../../src/ui/minimapView.ts), [src/world/narcoSearchIndex.ts](../../../../src/world/narcoSearchIndex.ts), [src/geospatial/americasAtlas.ts](../../../../src/geospatial/americasAtlas.ts). Use persisted search/overview assets and embedded baseline; retain source identity and distinguish mapped versus approximate records. Scene source handles M map, H and I HUD toggles (exact effects require UI verification). Validate search dedup, named landmarks, geodesic position, marker/actual player mismatch and map gating. Tests [tests/search-dedup.ts](../../../../tests/search-dedup.ts).

### G05 — Developer free flight and measurement
[src/dev/freeFlightController.ts](../../../../src/dev/freeFlightController.ts) owns independent camera coordinates, speed and active state; configured speed clamp 1 to 2,500,000 m/s is developer-only. [src/dev/geodesicMeasure.ts](../../../../src/dev/geodesicMeasure.ts) measures surface and chord distance between two geodetic points. Source scene routes teleport, spawn character, orbit and diagnostics callbacks. Separate camera teleport from moving the player. Verify actual coordinate, origin shift, mode switching, heading, distance fixtures, visible surfaces, overlays, active cache and network evidence. No developer mode acceptance inferred from source.

### G06 — Physical world traversal
Use same physical geometry inputs and independently compare mesh/support, not just shared values. Test ramps, edges, canal crossings, sidewalks, roundabout approaches, transitions, building boundaries, seam ownership and negative above/below-deck cases. Source [src/planet/chunkRoadBuilder.ts](../../../../src/planet/chunkRoadBuilder.ts), [src/planet/worldCollisionSystem.ts](../../../../src/planet/worldCollisionSystem.ts), [src/planet/chunkBridgeBuilder.ts](../../../../src/planet/chunkBridgeBuilder.ts). [World reconstruction](world-reconstruction.md) and [validation](validation.md) define gates.

### G07 — Unapproved future mechanics
Vehicles, NPCs, economy, combat, missions, multiplayer, inventory, durable player state: implementation/design not verified. Define mechanic contracts and owner decisions before adding functionality. This encyclopedia deliberately does not invent detailed game rules merely to fill gaps.

## G08 — Local dump truck (partial implementation)
See [dump truck specification](dump-truck.md) for source links, controls, actual model constraints and acceptance. The earlier baseline vehicle-unimplemented status is historical; full simulator physics and owner acceptance remain open.


## Physical door interaction (v0.1.17-alpha, experimental)
**Control:** E while ordinary player playing, no Atlas/developer drawer/free-flight/vehicle. Select nearest visible resident physical door within 3 m horizontally and 0.65 m floor altitude; reject while player occupies conservative swing sector. Toggle discrete open/closed leaf; finite barrier and visible geometry share endpoints; collision index rebuilt for that chunk, overlay regenerated. Initial open preserves existing travel; changed state kept in session across GPU eviction, not saved across restart. HUD toast acknowledges actual transition or explicit no door/swing blocked. See buildingDoorGeometry.ts, buildingDoorRuntime.ts, narcoChunk3dManager.ts, localEnvironment.ts, earthSceneScript.ts, hudController.ts; tests/building-openings.ts, tests/browser/world_route_smoke.py case 28. Fixed real ground glazing blocks player/camera and transmits visible light approximately; operable sash/locking, line-of-sight, animation/sweep against static props and other actors, persistent L2 doors, upper rooms/stairs/elevators, lighting and surveyed geometry remain planned. No global completion claim. CI/owner acceptance pending.


## Experimental physical two-storey traversal (v0.1.22-alpha, Issue #1)
No new control: ordinary WASD player movement uses existing step-up/grounding on exact stair tread triangles. Real upper floor and stairwell, solid side/upper guard, fixed glazed openings; upward jump head collision uses slab underside query. Automatic ground spawn explicitly excludes new upper treads/slab. Constructed count in developer diagnostics distinct from nominal facade bands. Only eligible source-reported two-level geometry can activate; no real building identified as accepted. No elevator, actual room plan, stair animation, full 3D CCD or live player traversal verified. Tests building-two-storeys.ts; source buildingStairPlan.ts/buildingTwoStoreys.ts/buildingSlabCollision.ts. All actual upper-storey acceptance remains OPEN.

### v0.1.54 player flight (candidate)
Q toggles independent playable body flight only while normal playing input active; no F2 camera dependence, no truck entry until disabled. WASD/arrow motion local yaw ENU, Space up, Ctrl/C down, Shift boost, V camera. 12/24 m/s horizontal, +/-5 m/s vertical, response 8/s, 5 m/s decaying takeoff impulse. Hover without input; Q restores gravity, normal landing, spawn resets. Existing registered terrain/roof/ceiling/horizontal collision path retained; no noclip, network authority, full swept capsule or browser acceptance claim. characterFlight.ts → characterController.ts → earthSceneScript.ts; LocomotionState fly → humanRig.ts/HUD. tests/character-flight.ts actual synthetic controller takeoff/hover/gravity/reset, bounded vector. 63 suites registered, exact validation pending.

### R90 — terrain-stage admission and playable input ownership
Implemented locally. `characterSpawnLocation.ts` admits classified dry support at any finite elevation, preserving ring distances and the 0.15/0.25 m wet-stage margins; explicit altitude stays exact. `characterController.ts` clamps spawn to buoyancy height only for wet samples, resets underwater eye state on teleport and uses the shared stage in swimming. `characterInput.ts` owns DOM listener/held-key/drag lifecycle; controller still owns simulation intent; `characterCamera.ts` owns view state, damping, wheel zoom, perspective reset and rebase. No new control or vehicle behavior beyond support admission. `tests/character-view-input.ts` exercises synthetic DOM events through real controller; actual browser input remains not verified.

### R93 — physical camera medium and developer controls (uncommitted)

`src/world/cameraTerrainMetrics.ts` owns classified bed/stage, AGL, minimum camera clearance and water-volume membership. `src/dev/freeFlightController.ts` resolves the candidate destination before publishing ECEF/geodetic position; retains 2.2 m dry and 2 m wet bed margins, existing speed/teleport range and no swept infrastructure collider. `src/planet/sceneFlightTelemetry.ts` builds the detached HUD and measurement anchor (mapped stage for water, signed ground for dry terrain). `src/planet/sceneCameraNear.ts` selects the established near-plane curve using AGL, not absolute sea altitude. `src/planet/sceneInputBindings.ts` owns global listener lifecycle and preserves exclusive ordinary character, truck and developer-camera routing. `sceneWorldPresentation.ts` coordinates per-frame local hydration and shared camera medium; `tests/scene-world-presentation.ts` verifies ordering and cutout identity. See `tests/free-flight-stage.ts` and `tests/scene-input-routing.ts`. CPU fixture and archived source evidence; not browser/player acceptance.


### R94 — developer navigation and frame ownership (uncommitted)
Equal physical clearance gives equal automatic flight speed independent of absolute altitude; retained original base speed floor, boost and cap. FreeFlightController samples current terrain when auto speed or idle reconciliation needs it; destination sampling still gates pose publication. Idle seating is not commanded travel. Deep water uses closest local physical boundary for near plane and auto speed. SceneSimulation preserves title/flight/truck/player owner routing, fixed clock, pause/full-map/XR and exact ECEF rebase; SceneHudPresentation owns 80 ms context cadence, map and developer snapshot routing/invalidation; SceneLocationContext resolves existing atlas/resident named-street provenance; SceneTerrainWarmup coordinates title/spawn/teleport; SceneDiagnostics records actual raw frame timing and counters. Tests scene-simulation-routing.ts, scene-hud-presentation.ts, scene-world-presentation.ts and ground-relative-detail.ts. Browser input, full infrastructure camera collision, async hydration coherence and performance remain unverified.

### R95 — developer return and actor support
Turning off F2 developer flight now requests the parked character's existing geographic neighborhood using the normal generation-safe destination preparation gate. The player stays parked and input-disabled while source records load; unsuccessful or superseded preparation leaves the developer camera active. A successful return restores paired physical infrastructure and parked props, rebases to the unchanged actor ECEF position, then relinquishes flight and enables input only in playing mode without a full-map modal. No respawn, change in character size, or teleport fallback. `sceneFlightReturn.ts` is the narrow handoff module; `tests/scene-flight-return.ts` covers success, missing source, cancellation, paused input and prop failure. CPU-only, browser acceptance unverified. Automatic HUD physical fields use the same classified camera snapshot as frame presentation; manual refresh samples current terrain normally.


### R96 — dry terrain fallback consistency
The world collision registry uses the admitted resident mesh ground when no eligible infrastructure collider supplies support. It preserves raw classified wet beds, mixed and masked triangles, and nonresident/outside-core fallback. This is a local support consistency repair, not physical acceptance of shorelines, road seating, or global terrain. CPU ray and lifecycle tests pass; interactive walking/swimming and browser acceptance remain NOT RUN.


### R100 — searchable title destination selection (v0.1.126-alpha candidate)
Purpose: choose a world-entry target without typing coordinates. Controls: searchable country/territory/region dropdown (pointer, Up/Down, Enter, Escape), destination query, category selector, native scroll list, Previous/Next, Enter World/Enter XR, manual lat/lon. Default remains exact historical Belize City 17.4956, -88.1864. Choosing another country clears the prior coordinate pair; choose a destination or type valid manual coordinates. Selecting a row copies exact source coordinates; the list shows rounded coordinates only for disambiguation, never as the entry target. Manual edits clear selection and mark custom coordinates. Invalid inputs disable actions (latitude ±89.9°, longitude ±180°; existing playable latitude limit) rather than silently substitute or clamp. Ordinary entry freezes the form until the existing async callback settles; failure re-enables it. XR session startup reads the same valid title coordinates. No change to SpawnPreparation, terrain/collision or actual safe-spawn deviation rules. `src/ui/titleSpawnView.ts` → `hudController.ts` callbacks → `earthSceneScript.ts` → `spawnPreparation.ts`/character. `titleCountryCombobox.ts` owns country filter/focus; `titleDestinationPicker.ts` owns categories/60-item page. `src/geospatial/titleDestinationCatalogue.ts` projects the already verified native index and `GLOBAL_LOCATIONS`, preserving distinct identities. Source labels differentiate native records versus atlas anchors; explicit cross-border source labels belong to each named country. No claim of full reconstruction beyond native coverage. Tests `tests/title-destination-catalogue.ts`, `tests/scene-input-routing.ts`, `tests/browser/title_destination_ui.py`. Full actual gameplay/XR headset acceptance remains NOT VERIFIED.


### R101 — in-world destination browser (uncommitted)
Open Earth Atlas with M/Full Map and choose **Destinations ▾** beside the original street/place search. The title and atlas consume one verified offline catalogue (56 country/territory/region labels, 5,445 existing records, 5,301 Belize; not a completeness claim). Shared `TitleCountryCombobox` and `TitleDestinationPicker` receive separate DOM namespaces and independent mutable UI state. Country selection clears previous target; category and query filter the list, 60 per page. A record populates exact decimal WGS84 latitude/longitude; manual edits mark a custom target and use the same range validation. **Show on map** centers the existing map and produces the normal inspection card (projection clamp only); **Travel here** requests character relocation through the same `teleportDeveloper` / `SpawnPreparation` path as Spawn Character Here. Fly Camera Here still works. Selection, filtering, panning and inspection do not move the actor. Escape dismisses dropdowns before closing the atlas. No XR button inside a playing world, no external geocoding, no asset/source edits. The selected country initially defaults to Belize, not an inferred current-country lookup. Existing safe-spawn deviation and occupied-truck refusal remain. `AtlasTravelGate` blocks duplicates, waits for boolean completion, re-enables UI on refusal/exception, closes only on success. `HudController` makes underlying HUD inert during atlas ownership; `sceneInputBindings` suppresses global mode shortcuts while travel pending. CPU/DOM tests distinguish callback dispatch from actual gameplay. See `tests/atlas-travel-gate.ts`, `tests/browser/atlas_destination_ui.py` and R101 register.

### R102 — audited atlas and managed world-entry lifecycle
Global discrete scene commands ignore repeats, composed input and consumed events; held movement remains owned by the existing movement controllers. Atlas travel rejects duplicate dispatch, suppresses late callbacks after disposal, aborts global listeners and cancels the queued draw; a retired map cannot reopen. `SpawnPreparation` owns exactly-once lease release on cancellation/finally and checks generation again after synchronous construction. This does not roll back already published construction or cancel shared IO. `TitleSpawnView` captures the same exact coordinates and locks both buttons through desktop or XR callback settlement. `XrSessionBridge` uses the locked SDK `WebXRSessionManager.startSession()` and its SESSION_START/ERROR/END events, not direct renderer session installation. `xrEntryRequest.ts` retains exact managed session identity (weakly), prevents concurrent admission and detaches subscriptions on settlement/disposal. External SDK start uses the ordinary title gate; no automatic duplicate spawn. Headset and actual traversal not verified. See tests/scene-input-routing.ts, tests/spawn-preparation.ts, tests/atlas-travel-gate.ts, tests/xr-entry-request.ts and tests/browser/{title_destination_ui,atlas_destination_ui}.py.


### R103 — current destination authorization (uncommitted)
Destination preparation is no longer a boolean success signal. `src/planet/spawnPreparation.ts` issues a generation-bound `SpawnAuthorization` with `isCurrent()` and one-use `claim()`. `earthSceneScript.ts` claims immediately before actor entry, reset or teleport; `sceneFlightReturn.ts` checks readiness before restoring props and claims after prop restoration before publishing the parked actor and origin. Newer preparation or cancellation invalidates outstanding authorization, including microtask interleavings. Failed claims do not relocate the actor. Existing synchronous construction and prop effects are not transactional. Physical browser and headset acceptance remain NOT VERIFIED. Tests: `tests/spawn-preparation.ts`, `tests/scene-flight-return.ts`.

### R104 — destination and parked actor handoff (uncommitted)
All four `EarthSceneScript` actor handoff paths (entry, reset, teleport and delegated free-flight return) consume a one-use generation-bound permit at the synchronous publication boundary. Shared preparation loads and pins but cannot construct before the permit is claimed. Vehicle occupancy is sampled again at construction; pending entry is cancelled by the developer RAM/GPU flush and by title XR termination (conservatively retires any pending title destination). Managed XR entry also requires a currently active session. Parked pose changes discard the permit without building; prop restoration occurs inside the claim while the lease remains live, then the current input-enable policy is sampled. Tests: `tests/spawn-preparation.ts` (including actual `ChunkRamCache` pressure), `tests/scene-flight-return.ts` (runtime fixture and source wiring). Physical scene/teleport/headset acceptance remains NOT VERIFIED.


### R105 — staged physical residency and deadline ownership (uncommitted)
R105 destination readiness and unclaimed authorization use monotonic `performance.now()` deadlines independent of delayed timer delivery. No late load or expired permit can initiate construction. The current-generation/control predicate is forwarded from `SpawnPreparation` through `earthSceneScript` and `LocalEnvironment` into `NarcoChunk3dManager`, where cancellation during staged attachment is rejected before demand and physical publication. This protects source ownership of the previous actor during a failed or cancelled destination. The synchronous prop and actor effects after physical publication remain nontransactional. Tests: `spawn-preparation.ts`, `scene-flight-return.ts`, `chunk-replacement-transaction.ts`. No owner physical acceptance.


### R106 — postcommit retirement and callback generation ownership (uncommitted)
R106 retires the old neighborhood after the synchronous actor admission boundary so a disposal callback cannot cancel that admission after physical commit. The actual manager/spawn authorization fixture proves the ordering using a cancelling dispose listener; actual live actor movement and full actor/prop rollback remain unverified.

### R108 recovery / R109 — developer smoke expectations
F2 diagnostic panel should show chunk CPU backing MiB alongside terrain/cache figures. Machine-readable coordinate HUD telemetry includes `chunk_buffers` (`stagedBytes`, `residentBytes`, `retiredBytes`, `uniqueBytes`, `peakBytes`, `owners`); these are logical CPU backing extents, not GPU VRAM. Test movement and atlas travel, collision/topology/waterway diagnostic toggles, free-flight return, cache flush and repeated return to archived regions. Actual gameplay and headset verification remain separate; no new geography/visual fidelity guarantee.
