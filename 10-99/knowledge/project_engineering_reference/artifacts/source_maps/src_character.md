# src/character — source inventory and bidirectional static relationship candidates

[Master hub](../../README.md) · [Inventory index](../source-inventory.md) · [Governance](../governance.md)

Snapshot: [14d2871](https://github.com/vibecodetech/10-99/commit/14d287150e1a1f831e7986be0b46c70c928c9fed). Source read via GitHub and blob SHA matched against tracked tree. Lexical TS/JS candidates, not compiler-resolved edges; comments/strings may cause false positives and alias/dynamic imports may be missed. Python/CSS inventoried only. Physical lines include comments/blanks. Exports are detected named declaration candidates, not complete member or re-export inventory. A blank cell is not proof of absence.

## src/character/characterController.ts

- Source: [src/character/characterController.ts](../../../../../src/character/characterController.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/character/characterController.ts); blob SHA `5acaed27003424cdd5fc906e325c2fbdf6ffbeda`.
- Physical lines: 777; coverage: lexical TS/JS.
- Direct local import candidates: [src/constants.ts](../../../../../src/constants.ts); [src/geodesy/floatingOrigin.ts](../../../../../src/geodesy/floatingOrigin.ts); [src/geodesy/wgs84.ts](../../../../../src/geodesy/wgs84.ts); [src/geospatial/geospatialPipeline.ts](../../../../../src/geospatial/geospatialPipeline.ts); [src/types.ts](../../../../../src/types.ts); [src/planet/worldCollisionSystem.ts](../../../../../src/planet/worldCollisionSystem.ts); [src/character/humanRig.ts](../../../../../src/character/humanRig.ts).
- Reverse import candidates: [src/planet/earthSceneScript.ts](../../../../../src/planet/earthSceneScript.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `class CharacterController`.

## src/character/fixedStepClock.ts

- Source: [src/character/fixedStepClock.ts](../../../../../src/character/fixedStepClock.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/character/fixedStepClock.ts); blob SHA `10222a0e2d03d5edb71bb6ebe64bc54c2093c489`.
- Physical lines: 29; coverage: lexical TS/JS.
- Direct local import candidates: None detected / not parsed.
- Reverse import candidates: [src/planet/earthSceneScript.ts](../../../../../src/planet/earthSceneScript.ts); [tests/fixed-step-clock.ts](../../../../../tests/fixed-step-clock.ts).
- External or unresolved specifiers: None detected / not parsed.
- Named exported declaration candidates: `class FixedStepClock`.

## src/character/humanRig.ts

- Source: [src/character/humanRig.ts](../../../../../src/character/humanRig.ts); [snapshot blob](https://github.com/vibecodetech/10-99/blob/14d287150e1a1f831e7986be0b46c70c928c9fed/src/character/humanRig.ts); blob SHA `e3b080fb7d29d2a675481e3ff3188438679103d1`.
- Physical lines: 313; coverage: lexical TS/JS.
- Direct local import candidates: [src/types.ts](../../../../../src/types.ts).
- Reverse import candidates: [src/character/characterController.ts](../../../../../src/character/characterController.ts).
- External or unresolved specifiers: `three`.
- Named exported declaration candidates: `class HumanRig`.

