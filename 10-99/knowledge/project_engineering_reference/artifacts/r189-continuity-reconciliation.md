# R189 — continuity reconciliation and terrain scene membership

R189 reconciled uncommitted 2/2. Both independent R188–R189 workstreams originate from exact R187 73ccf278b504e2e3075adfe7c3be9d6a633f3c38 v0.1.144-alpha; full lifecycle candidate c1e4bf89d19e9afa199be3c12794d781acac9d36 and sparse independent overlay 78455de3062264f0129304ea639525628e5b8cfb preserved and combined. R187 hosted SUCCESS 229/229, 5382 records, Worker d6fb574a-9c9a-46fe-be1f-e402abb77c45 100% reconfirmed. Fresh native R188 lifecycle 46/46 and R189 scene/index membership 65/65 PASS, isolated strict source tsc PASS; original-order native control fails, merged source and runner syntax PASS. Earlier independent actual Three.js entry 8/8, 192 ordinary builds, 280-frame route zero coverage failures, bootstrap 26/26, 16 retained suites and 4/4 timing controls are historical, not merged validation. Merged actual Three.js, pinned app/build/full geometry/browser/GPU NOT RUN; local Git DNS and Library binary access blocked. No permanent assets, dependency versions, branch, changelog or release changes. Full static regeneration and governed LOC audit pending. Strict precision historical FAIL/BLOCKED; 8/139 historical partial, 0/139 formal, 118 aliases, source registry last 5/20. No ETA. R190 scheduled cumulative commit/changelogs only after required validation.

## Exact lineage
Committed complete R187 c97aab3df3b23a7e7c43e767e972576c6ba5bb07 (1549 files). Full lifecycle candidate c1e4bf89d19e9afa199be3c12794d781acac9d36; independent sparse overlay 78455de3062264f0129304ea639525628e5b8cfb (32 file entries; absent unchanged paths are not deletions). Reconciled source-bearing tree c8fe03fba38b17c3f34f480c0a4a0eb2062a9ee6. Original register blobs: lifecycle 17a2b527f63155e2715fb5dd570df097b051a1d4, world-entry d7f9bfb5595d2c9edc2ab78139ad59ba3a90d259, bootstrap d6b356cfa299a41609af0215fa83c781413c2dfc; common prefix and all addenda preserved.

## Root cause and contracts
Upstream Three.js r186 Object3D source blob a0a09156f7e781130de6a361cf2c443b8c27d925 mutates parent/children before notification. Original terrain add/remove changed active index after callbacks; a throw could leave an orphaned attachment or stale index. Shared native helper publishes index before event, reconciles actual membership after callback, preserves exact thrown errors or aggregates separate invariant faults. Newly attached local transform is ready; diagnostics derive current active ownership; missing selected owner explicitly throws. External raw Group mutation or callback reparenting is unsupported and not rolled back. A fault can abort a partial frame; actual Three.js recovery must be tested. Global planetary terrain, not all independent scene owners. No physical geography or source changes.

## Crosslinks
[Reconciliation audit](r189-continuity-reconciliation.md) · [Fresh validation](r189-reconciliation-validation.txt) · [Dependency reconciliation](r189-reconciliation-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r189.txt).
[Lifecycle audit](r188-terrain-lifecycle-audit.md) · [Independent entry audit](r188-world-entry-audit.md) · [Independent bootstrap audit](r189-bootstrap-mirror-audit.md) · [Map](generated-file-map.md) · [Handoff](continuation-state.md).

## Exact cumulative source delta
- [.github/workflows/browser-smoke.yml](../../../../.github/workflows/browser-smoke.yml) — 80d9ab3546813835f9b8ba9d2f89e67aef92bcca
- [docs/browser-smoke.md](../../../../docs/browser-smoke.md) — 92761c2ff06487bad2c1aceb5e4f6120409f5dd2
- [scripts/ci/runBrowserSmoke.sh](../../../../scripts/ci/runBrowserSmoke.sh) — 57d75f119732561b21379a380acf0e1c2236ed92
- [scripts/validateGeometry.mjs](../../../../scripts/validateGeometry.mjs) — 053ebc1e2890c79bae21d6982a282af8baadfa74
- [src/planet/sceneTerrainWarmup.ts](../../../../src/planet/sceneTerrainWarmup.ts) — dcf49a6f69ca352e8b49a3318c214a50dfe06a49
- [src/planet/terrainQuadtree.ts](../../../../src/planet/terrainQuadtree.ts) — 304352439e1aeb1ccd1a821395b73de2bf78c7a8
- [src/world/bootstrapMirrorBatch.ts](../../../../src/world/bootstrapMirrorBatch.ts) — e139a1694fcb7a5802ad1bbc116cf878a33d0328
- [src/world/narcoRepoStorage.ts](../../../../src/world/narcoRepoStorage.ts) — 69ff5e1f2f309248aa849bcfda0b7ce43a93778c
- [src/world/narcoWorldRepo.ts](../../../../src/world/narcoWorldRepo.ts) — 45390465656e61abc02de6bdc5a489af0351ce9a
- [src/world/streaming/sceneMembershipPublication.ts](../../../../src/world/streaming/sceneMembershipPublication.ts) — 94f91e9c15232606bb27e549188397663f525e79
- [src/world/streaming/terrainMutationGate.ts](../../../../src/world/streaming/terrainMutationGate.ts) — acd8f90cea7e01f089641aaff6f02166a23c13e6
- [tests/bootstrap-mirror-readiness.ts](../../../../tests/bootstrap-mirror-readiness.ts) — bb1ba37668a5b19d91d978176e479ab20d5f87c6
- [tests/browser/game_ui.py](../../../../tests/browser/game_ui.py) — 598562a3e21c0d3d4d1004d9df7a44c15e3d6a3d
- [tests/browser/test_game_ui_startup_timing.py](../../../../tests/browser/test_game_ui_startup_timing.py) — 82c1e3f3e27c26e7099405d2a7aa30dfa6cb5ffd
- [tests/scene-membership-publication.ts](../../../../tests/scene-membership-publication.ts) — d91d3a070cc5bb3152380291db30de7bef33f31f
- [tests/terrain-cache-cleanup.ts](../../../../tests/terrain-cache-cleanup.ts) — f456d520546f63640b93bc98047a7f23629ca2ee
- [tests/terrain-cache-coarse-reclamation.ts](../../../../tests/terrain-cache-coarse-reclamation.ts) — 2805f7e15c5eaffc07013b8be3d3fddfacbec348
- [tests/terrain-entry-warmup.ts](../../../../tests/terrain-entry-warmup.ts) — 9c048dae0b423b12caf721e09566d981a5ac5611
- [tests/terrain-mutation-gate.ts](../../../../tests/terrain-mutation-gate.ts) — 529a8b45006df6a482d282ae51f43c7746a66b6a
- [tests/terrain-scene-membership.ts](../../../../tests/terrain-scene-membership.ts) — 4955688cf8845cf63ade8e3895fefe83de6ac8fc
