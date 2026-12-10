# src/dev — source inventory and bidirectional static relationship candidates

[Master hub](../../README.md) · [Inventory index](../source-inventory.md) · [Governance](../governance.md)

Snapshot: [14d2871](https://github.com/vibecodetech/10-99/commit/14d287150e1a1f831e7986be0b46c70c928c9fed). Source read via GitHub and blob SHA matched against tracked tree. Lexical TS/JS candidates, not compiler-resolved edges; comments/strings may cause false positives and alias/dynamic imports may be missed. Python/CSS inventoried only. Physical lines include comments/blanks. Exports are detected named declaration candidates, not complete member or re-export inventory. A blank cell is not proof of absence.

## src/dev/freeFlightController.ts

- Source: [src/dev/freeFlightController.ts](../../../../../src/dev/freeFlightController.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/dev/freeFlightController.ts); blob SHA `cfe1a7f9cd51af3b1d1599f1086a759441c2c689`.
- Physical lines: 257; coverage: lexical TS/JS.
- Direct local import candidates: [src/geodesy/floatingOrigin.ts](../../../../../src/geodesy/floatingOrigin.ts); [src/geodesy/wgs84.ts](../../../../../src/geodesy/wgs84.ts); [src/types.ts](../../../../../src/types.ts).
- Reverse import candidates: [src/planet/earthSceneScript.ts](../../../../../src/planet/earthSceneScript.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `class FreeFlightController`.

## src/dev/geodesicMeasure.ts

- Source: [src/dev/geodesicMeasure.ts](../../../../../src/dev/geodesicMeasure.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/dev/geodesicMeasure.ts); blob SHA `1b43cde4628153e05fbad6255480e71a270588e8`.
- Physical lines: 185; coverage: lexical TS/JS.
- Direct local import candidates: [src/geodesy/floatingOrigin.ts](../../../../../src/geodesy/floatingOrigin.ts); [src/geodesy/wgs84.ts](../../../../../src/geodesy/wgs84.ts); [src/types.ts](../../../../../src/types.ts).
- Reverse import candidates: [src/planet/earthSceneScript.ts](../../../../../src/planet/earthSceneScript.ts); [src/ui/devDrawerView.ts](../../../../../src/ui/devDrawerView.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `interface GeodesicMeasurementState`; `class GeodesicMeasurer`.

## src/dev/surfaceParity.ts

- Source: [src/dev/surfaceParity.ts](../../../../../src/dev/surfaceParity.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/dev/surfaceParity.ts); blob SHA `8a110697866f4e3d87e19a4cb0dee85cbf217fc2`.
- Physical lines: 29; coverage: lexical TS/JS.
- Direct local import candidates: [src/types.ts](../../../../../src/types.ts).
- Reverse import candidates: [src/dev/verificationSuite.ts](../../../../../src/dev/verificationSuite.ts); [tests/bridge-parity.ts](../../../../../tests/bridge-parity.ts); [tests/surface-parity.ts](../../../../../tests/surface-parity.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `function verifySurfaceParity`.

## src/dev/verificationSuite.ts

- Source: [src/dev/verificationSuite.ts](../../../../../src/dev/verificationSuite.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/dev/verificationSuite.ts); blob SHA `5c5373e653c81c660f42ce697e64d8fda476dd76`.
- Physical lines: 267; coverage: lexical TS/JS.
- Direct local import candidates: [src/constants.ts](../../../../../src/constants.ts); [src/geodesy/floatingOrigin.ts](../../../../../src/geodesy/floatingOrigin.ts); [src/geodesy/wgs84.ts](../../../../../src/geodesy/wgs84.ts); [src/geospatial/americasAtlas.ts](../../../../../src/geospatial/americasAtlas.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/planet/worldCollisionSystem.ts](../../../../../src/planet/worldCollisionSystem.ts); [src/types.ts](../../../../../src/types.ts); [src/dev/surfaceParity.ts](../../../../../src/dev/surfaceParity.ts); [src/world/narcoWorldRepo.ts](../../../../../src/world/narcoWorldRepo.ts); [src/world/runtimeNetworkGuard.ts](../../../../../src/world/runtimeNetworkGuard.ts).
- Reverse import candidates: [src/planet/earthSceneScript.ts](../../../../../src/planet/earthSceneScript.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `function runPlanetVerificationSuite`.

