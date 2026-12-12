R188 — two independently staged workstreams, reconciled at R189. Original evidence follows; not fresh merged validation.

=== Terrain lifecycle ===

# R188 static dependency delta

Base: [R187 generated map](generated-file-map.md); full generator NOT RUN. New direct edges: terrainQuadtree -> terrainMutationGate; terrain-mutation-gate test -> terrainMutationGate. Reverse consumers exactly those two; no deleted imports. Existing integration tests and geometry runner use prior imports; runner registers new test as a literal name (execution relationship, not an import). All six exact candidate blobs in [audit](r188-terrain-lifecycle-audit.md). Dynamic event edges: geometry dispose -> guard; material dispose -> guard; provider callback -> guard; read-only diagnostics remain callable. Other inherited Group mutation/throwing event semantics unresolved. [Handoff](continuation-state.md).

=== World-entry/browser startup ===

# R188 — World-entry dependency and ownership delta

[Regenerated static map](generated-file-map.md): 965 authored paths, 3667 direct edges, local TS5.8.3 parser, exact blob 4f7bed181c7c96e811ccc6ea3357d1f43719619a. Two authored files added, eleven rows changed; no path removed. Python/CI/shell and runtime edges manually recorded below, native/dynamic semantic and formal governed LOC audits separate.

| File / symbol | Depends on | Consumers |
|---|---|---|
| [terrainQuadtree.ts](../../../../src/planet/terrainQuadtree.ts) / prewarmAround | existing updateStreaming and coverage; no import changes | [sceneTerrainWarmup.ts](../../../../src/planet/sceneTerrainWarmup.ts), [terrain-entry-warmup.ts](../../../../tests/terrain-entry-warmup.ts) |
| sceneTerrainWarmup.ts | same hydration/height/cutout contract, ready frontier | [earthSceneScript.ts](../../../../src/planet/earthSceneScript.ts), scene-simulation-routing.ts |
| terrain-entry-warmup.ts | three, node:assert/strict, terrainQuadtree, terrainTile, geospatialPipeline, floatingOrigin, wgs84, types | [validateGeometry.mjs](../../../../scripts/validateGeometry.mjs) |
| [game_ui.py](../../../../tests/browser/game_ui.py) | existing time.monotonic, Playwright, evidence | [run_smoke.py](../../../../tests/browser/run_smoke.py), existing route/flight/truck tests, [test_game_ui_startup_timing.py](../../../../tests/browser/test_game_ui_startup_timing.py) |
| test_game_ui_startup_timing.py | game_ui.py, unittest, unittest.mock | [.github/workflows/browser-smoke.yml](../../../../.github/workflows/browser-smoke.yml), [runBrowserSmoke.sh](../../../../scripts/ci/runBrowserSmoke.sh) |

Entry runtime: verified world repo → required physical neighborhood/actor support (unchanged) → local patch/cutout sync → publish ready coarse frontier → return input callback → ordinary frame detail builds. Smoke evidence: nav start→DOM ready→title ready→original Enter click timestamp→verified actual player; existing case failure status preserved. [Audit](r188-world-entry-audit.md) · [Evidence](r188-validation-evidence.txt) · [Raw logs](r188-raw-validation.txt) · [Browser policy](../../../../docs/browser-smoke.md).
