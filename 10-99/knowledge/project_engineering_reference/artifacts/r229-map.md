# R229 — paired renderer admission map

[Hub](../README.md) · [Audit](r229-admission-audit.md) · [Evidence](r229-validation-evidence.txt) · [Generated map](generated-file-map.md) · [R228 map](r228-map.md).

```mermaid
flowchart TD
  LocalEnvironment --> Cutout[Revision-current cutout]
  Cutout --> Admission[sceneWaterHandoff]
  Camera --> Admission
  Admission --> Geo[urbanTerrainPolicy]
  Admission --> Extent[oceanPatchFootprint]
  Admission -->|admitted| Frame[sceneWorldPresentation]
  Admission -->|admitted| Warmup[sceneTerrainWarmup]
  Frame --> Terrain[TerrainQuadtree]
  Warmup --> Terrain
  Frame --> Ocean[OceanSystem]
  Ocean --> Extent
```

Production: [sceneWaterHandoff](../../../../src/planet/sceneWaterHandoff.ts) imports [urbanTerrainPolicy](../../../../src/geospatial/urbanTerrainPolicy.ts) and [oceanPatchFootprint](../../../../src/planet/oceanPatchFootprint.ts); consumed by [sceneWorldPresentation](../../../../src/planet/sceneWorldPresentation.ts) and [sceneTerrainWarmup](../../../../src/planet/sceneTerrainWarmup.ts). [OceanSystem](../../../../src/planet/oceanSystem.ts) consumes the same production extent contract. R228 map's direct imports are historical and superseded. Tests: [scene frame](../../../../tests/scene-world-presentation.ts), [warmup](../../../../tests/scene-simulation-routing.ts), [production footprint](../../../../tests/ocean-patch-footprint.ts), [resident publisher](../../../../tests/local-frame-terrain.ts). The static map is regenerated; no complete dynamic graph certification.
