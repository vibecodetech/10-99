# R245 · Raised banks at finite channel edges

16 December 2026 · America/Belize · Implemented locally · 0.1.167-alpha candidate

[Hub](../README.md) · [Continuation](continuation-state.md) · [Quality](quality-register.md) · [Operations](operations.md) · [Decision](decision-log.md) · [Roadmap](physical-world-roadmap.md) · [Complete register](milestone-1-master-repair-register-r245.txt) · [Evidence](r245-evidence.txt) · [Release](../../../../CHANGELOG.md)

## Recovery and scope

The engineering branch at cc8ae7c0d11def87f5b39d838e2f23d9ca15ad8c matched the recorded tree b7ae74206feb0b343ad93419cf33cab795fbbb97. Applying the cumulative 17 paths reproduced b59553821ebf86e43a0cfa4a5d015d00563e49a4 exactly. Prior [junction work](r241-waterway-junction-audit.md), [owner observations](r242-terrain-integrity-audit.md), [hosted failure](r243-publication-audit.md) and [publication repair](r244-publication-audit.md) remain linked. No new field survey or independent replay of the owner recording. The [migration record](r158-knowledge-migration-audit.md) and [path validator](../../../../scripts/validateKnowledgePaths.mjs) establish the tracked hub.

Before publication, the public manifest still served 0.1.165-alpha at b4b8ee54dc973258e06f1ada7d966816c9867b71. Cloudflare build f0231c51-b001-473d-82f2-103332903bfb failed. GitHub returned no push workflows for the R242 SHA. The branch trigger and a single active hourly monitor were present. No manual deployment or timer change.

## Defect and decision

R244 protected deep terrain inside a wet ribbon but immediately lost that protection outside. With a 9 m bank, 1.25 m source, 8 m stage and 2.04 m depth plus 0.05 m bed seating, the composed ground jumped from 1.25 m to 5.910000000014485 m over one micrometre. This synthetic example isolates the discontinuity. It does not identify a surveyed Belize elevation.

[LocalEnvironment.rebuildLocalPatch](../../../../src/planet/localEnvironment.ts) keeps the original source and [dry bank sample](../../../../src/planet/terrainBankTransition.ts) separate. [LocalCanalMask.bedAt](../../../../src/planet/localCanalMask.ts) delegates to [CanalTerrainGradeField.bedAt](../../../../src/planet/canalTerrainGrade.ts). Each [channelBedConstraint](../../../../src/planet/continuousChannelTerrain.ts) supplies a unitless cubic weight, one inside and zero at 0.8 m. The index takes maximum weight and minimum bed separately. This is invariant to duplication and iteration order. Only containment contributes wet stage.

In continuousChannelSample the upper bound interpolates from original source to adjusted bank as influence declines. The minimum of this bound, bank and bed cannot raise a lower bank. Full weight uses the exact source. The same closure drives [base vertices](../../../../src/planet/microTerrainGeometry.ts) and [boundary refinement](../../../../src/planet/terrainBoundaryMesh.ts). No new spatial lookup, storage, event, control, water physics or runtime network dependency. Invalid constraints throw into the existing patch withdrawal path. Revisit the taper only with physical evidence. A smooth scalar function does not guarantee a navigable slope or correct triangle interpolation.

## Verification and open gates

[Geometry registry](../../../../scripts/validateGeometry.mjs) runs [edge and ray tests](../../../../tests/continuous-channel-terrain.ts), [publication and retry](../../../../tests/local-patch-publication.ts) and [mask rollback](../../../../tests/local-canal-mask-transaction.ts). The [generated map](generated-file-map.md) covers 1,074 authored paths. External, unresolved and dynamic relationships require manual review. No changed authored code file exceeds the governed limit. Keep future patch sampling work separate from residency coordination.

[Browser controls](../../../../tests/browser/game_ui.py) and [verifier](../../../../tests/browser/run_smoke.py) exercised the local production build. Entry passed at Swing Bridge. A 0.6 mm sidewalk difference passes the 5 mm local limit. The 21.566 s peak frame and screenshot timeout keep performance and capture reliability open. See the evidence for movement and full test scope. No underwater, complete route, owner or hosted sign-off. Next verify the exact release on Cloudflare, then repeat the [R242 route](r242-terrain-integrity-audit.md) in both quality modes with independent physical probes. Roll back the cumulative commit as a unit if needed. R242 itself failed packaging, so retain the last known successful deployment until a replacement passes.

The second local run at 960 × 540 omitted screenshot capture after the 1280 × 720 timeout. It reached the player in 86.804 s from navigation (80.856 s after input), verified the title and HUD, measured 0.6 mm sidewalk delta again and moved 3.84 m forward. Peak frame was 50.198 s under concurrent validation. This does not isolate a cause. Ten verifier rows passed and three remained unverified (external independence, global physical terrain source coverage, regional physical collision). The first run reached the player in 36.539 s. The R244 image is historical only.

The [backend ledger](../../../../CHANGELOG_BACKEND.md), [frontend ledger](../../../../CHANGELOG_FRONTEND.md) and [title notes](../../../../src/releaseNotes.json) share [GAME_VERSION](../../../../src/releaseVersion.ts). Local strict compilation, unit and world checks, Vite and precommit package verification passed. The largest asset remains 13,300,532 bytes. The temporary local package identified the checked-out parent. The hosted build must independently stamp the published commit.
