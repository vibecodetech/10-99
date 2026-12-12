# R188 — global planetary terrain mutation lifecycle

R188 uncommitted 1/2. Exact R187 73ccf278b504e2e3075adfe7c3be9d6a633f3c38 v0.1.144-alpha hosted SUCCESS 229/229, Worker d6fb574a-9c9a-46fe-be1f-e402abb77c45 100%. Native synchronous terrain mutation lifecycle replaces fragmented clear-only flag; terminal no resurrection, nonterminal recovery and error propagation. Exact gate/test local Git identities 46/46 PASS and isolated strict tsc PASS. Real Three.js callback regression authored, full candidate application/build/geometry/browser NOT RUN; DNS blocks local checkout. No L2/dependency/release/changelog/branch changes. Full static map regeneration and governed LOC audit pending. Strict precision historical FAIL/BLOCKED, 8/139 historical partial, 0/139 formal, 118 aliases, source registry last 5/20. No ETA. R189 re-audit and actual integration first; R190 cumulative commit/changelogs conditional on applicable validation.

## Hosted receipt
R187 exact tree c97aab3df3b23a7e7c43e767e972576c6ba5bb07 (1549 blobs). Cloudflare build 85cc8eb5-0eb0-4da4-b315-dfcfea580ad1 SUCCESS at 2026-12-12T00:06:28.062Z; 229/229 geometry; preflight 104 world files, 157 production files, largest 13211436 bytes, world manifest a1cf73202d364beb3e5824bafd7a06a698b34f42471ac67dc1dba0c5c39b4137; active deployment 6c552eb7-c647-4cfc-a078-9ef80a82a957, Worker d6fb574a-9c9a-46fe-be1f-e402abb77c45 at 100%. No GitHub push workflow runs returned.

## Root cause and repair
R187 guarded only clearTileCache. Source review confirms updateStreaming could be reentered by synchronous retirement listeners during ordinary publication; clearTileCache could detach the replacement and invalidate the outer frame's assumptions. dispose invoked material.dispose after clearTileCache reset clearingCache; callbacks could reconstruct roots or dispose recursively. No terminal disposed state. Replace fragmented guard with native TerrainMutationGate at entire streaming, flush, heat-mode and terminal disposal boundaries. Public presentation setters and prewarm reject nonidle/disposed states. Read-only getStats remains available. Nonterminal errors propagate exactly and release the guard; terminal disposal remains terminal even on error; repeated terminal dispose no-op. No L2, geography, dependency version, count/byte cap, collision or sampling changes. Applies to all faces and levels; other independent engine owners not audited by this change. Three.js inherited Group methods not sealed; external event side effects and throwing scene attach/detach notifications still require audit.

## Evidence and limits
Exact gate and test match local Git IDs; native Node 22.16.0 strip-types 46/46 PASS, isolated strict TypeScript gate PASS. Source-only defect identification, actual mesh baseline reproduction and candidate regressions NOT RUN. Real material and geometry callback assertions added to existing suites; native suite added to geometry runner. Full pinned checkout/build/geometry/typecheck blocked by local Git DNS; no renderer mock. Source delta verified via recursive Git trees: six changed/new source/test/runner files, zero removed, 1551 blobs before knowledge staging. Full static generator NOT RUN. No owner acceptance or ETA.

## Crosslinks
[Prior audit](r187-release-audit.md) · [Evidence](r188-validation-evidence.txt) · [Dependency delta](r188-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r188.txt) · [Handoff](continuation-state.md) · [Streaming](hierarchical-world-streaming.md) · [Planetary continuity](planetary-continuity.md) · [Quality](quality-register.md).

- [src/world/streaming/terrainMutationGate.ts](../../../../src/world/streaming/terrainMutationGate.ts) — acd8f90cea7e01f089641aaff6f02166a23c13e6
- [tests/terrain-mutation-gate.ts](../../../../tests/terrain-mutation-gate.ts) — 529a8b45006df6a482d282ae51f43c7746a66b6a
- [src/planet/terrainQuadtree.ts](../../../../src/planet/terrainQuadtree.ts) — 54faea7471c4592112a416394f7c0931223a2f95
- [tests/terrain-cache-cleanup.ts](../../../../tests/terrain-cache-cleanup.ts) — f456d520546f63640b93bc98047a7f23629ca2ee
- [tests/terrain-cache-coarse-reclamation.ts](../../../../tests/terrain-cache-coarse-reclamation.ts) — 2805f7e15c5eaffc07013b8be3d3fddfacbec348
- [scripts/validateGeometry.mjs](../../../../scripts/validateGeometry.mjs) — 3fae3c3f269b7ee93b86418ef3cdd706c96d89e0
