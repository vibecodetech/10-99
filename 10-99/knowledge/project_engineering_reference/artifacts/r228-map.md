# R228 — resident water handoff dependency map

[Hub](../README.md) · [Audit](r228-handoff-audit.md) · [Generated map](generated-file-map.md) · [Evidence](r228-validation-evidence.txt).

```mermaid
flowchart TD
  LocalEnvironment -->|current patch anchor and radius| WaterHandoff
  Camera -->|fallback if retired| WaterHandoff
  WaterHandoff -->|same eligibility predicate| RegionalCoverage
  WaterHandoff --> Frame
  WaterHandoff --> Warmup
  Frame --> TerrainQuadtree
  Frame --> OceanSystem
  Warmup --> TerrainQuadtree
```

Actual production links: [LocalEnvironment](../../../../src/planet/localEnvironment.ts) publishes `getCutoutState`; [urbanTerrainPolicy](../../../../src/geospatial/urbanTerrainPolicy.ts) owns `resolveMappedWaterHandoff`; consumers [sceneWorldPresentation](../../../../src/planet/sceneWorldPresentation.ts) and [sceneTerrainWarmup](../../../../src/planet/sceneTerrainWarmup.ts) use the same function before `syncRenderState`. [terrainQuadtree](../../../../src/planet/terrainQuadtree.ts) owns uniforms; [OceanSystem](../../../../src/planet/oceanSystem.ts) receives the cutout conditionally. No dependency on camera for active owner policy. No change to hydrology authority.

Tests: [pure ownership](../../../../tests/mapped-water-handoff.ts) (package.json test:unit), [frame routing](../../../../tests/scene-world-presentation.ts), [warmup routing](../../../../tests/scene-simulation-routing.ts), [producer revision lifecycle](../../../../tests/local-frame-terrain.ts) (geometry suite; locally blocked). Static map 1,031 authored records; semantic runtime graph is scoped, not whole-engine certification.
