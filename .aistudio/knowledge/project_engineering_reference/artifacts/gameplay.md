# Gameplay mechanics encyclopedia — initial index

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
