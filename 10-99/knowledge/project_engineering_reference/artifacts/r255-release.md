# R255 · 0.1.175-alpha · 16 December 2026 Belize

[Hub](../README.md) · [Handoff](continuation-state.md) · [Register](milestone-1-master-repair-register-r255.txt) · [FAQ](pocket-asset-generation-faq.md) · [Changelog](../../../../CHANGELOG.md)

## Audit and decision

The owner authorized immediate release. The [recovery checkpoint](r255-export-recovery.md) is superseded. All nine blob hashes matched and rebuilding the delta on the recorded base reproduced tree d9a0b71cc18b083fbf50f634dfe3259f13e4e1b9. [R254](r254-export-fidelity.md) at 08e90d07b027abb49f6394a24ffb5ba6dbf82f7e failed [Cloudflare validation](r255-r254-hosted-failure.json). R253 was the last successful build. GitHub returned no push runs or combined statuses. One hourly Belize monitor enabled.

PD-021. JSON canonicalizes negative zero in normals. Equality now accepts either zero sign and rejects every nonzero difference, invalid component and length mismatch. Export checks resident buffers before conversion and rejects nonfinite numbers in the final JSON traversal, including camera zoom. This adds linear CPU work during explicit export only.

R255-D1. On Three 0.186.1, XYZ rotation [17,33,42] degrees and size [2,3,4] changed world matrix component 0 from 1.2465073856976585 to 1.2465073856976583 on reload. ObjectLoader decomposed the matrix before automatic recomposition. Freeze composed local matrices for every static authored clone, including groups. This leaves live transforms, camera and lights editable. Static readers must use matrix values. Export remains synchronous and may use substantial memory for large scenes.

## Ownership and test map

[Studio](../../../../src/pocket/pocketStudio.ts) → [viewport](../../../../src/pocket/pocketViewport.ts) → [createSceneSnapshot](../../../../src/pocket/pocketSceneSnapshot.ts) consumes [validated workspace](../../../../src/pocket/pocketModel.ts), [release identity](../../../../src/releaseVersion.ts), live hierarchy and view. It calls [assertFiniteNumbers](../../../../src/pocket/pocketSnapshotNumbers.ts), owns temporary copies through disposal and returns JSON or throws. No new runtime dependency, persistence mutation, Earth placement or network access.

[Unit entry](../../../../package.json) → [numeric controls](../../../../tests/pocket-snapshot-numbers.ts) and [ObjectLoader regression](../../../../tests/pocket-scene-snapshot.ts) → assertExactJsonNumbers. The regression constructs [object scenes](../../../../src/pocket/pocketObjectScene.ts) and [disposes fixtures](../../../../src/pocket/pocketSceneResources.ts). No new dynamic imports or events. Scoped map only. Full inventory regeneration pending complete checkout.

## Evidence and next gates

[Local output](r255-local-results.txt) covers strict TypeScript for snapshot modules and tests, all Pocket tests, release validators and ledgers. Full production and world checks require hosted build. Verify exact SHA and Worker version. In Pocket Dimension export a forest with a rotated scaled box, load complete JSON in matching ObjectLoader, update world matrices and compare silhouettes, camera and placement. Confirm recipe editing and wireframe remain functional. Record errors and timing. Visual agreement, performance and owner acceptance remain open. Preserve every earlier open register entry including traversal, terrain, roads, water, scale and grounding. Revert this release as a unit if necessary, retaining the last healthy deployment.
