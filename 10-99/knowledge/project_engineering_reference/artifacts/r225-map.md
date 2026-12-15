# R225 scoped dependency and test delta

[Hub](../README.md) · [Audit](r225-ocean-audit.md) · [Evidence](r225-validation-evidence.txt) · [Static inventory](generated-file-map.md)

| Module | Direct dependencies / responsibilities | Direct consumers / tests |
|---|---|---|
| [oceanSystem.ts](../../../../src/planet/oceanSystem.ts) | Existing WGS84, floating origin, ENU, constants, types, Three; four ocean helper modules | Existing earthSceneScript, sceneWorldPresentation, free-flight-stage |
| [oceanPatchTopology.ts](../../../../src/planet/oceanPatchTopology.ts) | None; polar indices | oceanSystem, [topology test](../../../../tests/ocean-patch-topology.ts), [footprint test](../../../../tests/ocean-patch-footprint.ts) |
| [oceanPatchFootprint.ts](../../../../src/planet/oceanPatchFootprint.ts) | None; finite footprint/basis/mask admission and scale | oceanSystem, footprint test |
| [oceanPatchShader.ts](../../../../src/planet/oceanPatchShader.ts) | None; pure shader composition and shared clip | oceanSystem, oceanPatchMaterial, [shader test](../../../../tests/ocean-patch-shader.ts), [material test](../../../../tests/ocean-patch-material.ts) |
| [oceanPatchMaterial.ts](../../../../src/planet/oceanPatchMaterial.ts) | Three, terrainTileColor, oceanPatchShader; opaque PBR adapter, borrowed uniforms | oceanSystem, material test |
| [terrainTileColor.ts](../../../../src/planet/terrainTileColor.ts) | Existing types; unchanged marine palette exported | Existing terrainTile and terrain-screen-detail, material adapter and test |
| [package.json](../../../../package.json) | Existing scripts and dependencies; four test:unit entries appended | npm validate / hosted build |

The static inventory retains R223's 1,020 rows and adds eight, updates two; 1,028 total. Source-level import and export checks apply only to the ten affected TypeScript modules/tests. Complete full-tree regeneration and runtime call graph remain pending. Bundle tools are engineering transport files, not tracked runtime source. The actual candidate overlay carries the modified map, source and test wiring, not just a proposed patch.

```mermaid
flowchart LR
  Local[Resident terrain patch] --> Scene[Scene presentation]
  Scene --> Ocean[OceanSystem]
  Ocean --> Extent[Footprint admission]
  Ocean --> Topo[Polar indices]
  Ocean --> Material[Mapped material]
  Ocean --> Shader[Shared clip shader]
  Material --> Shader
  Material --> Palette[Marine palette]
  Palette --> Tile[Distant terrain tiles]
```

Geographic eligibility is inherited, not globally activated. No physical source, water stage or collider change. Material/shader GPU execution and global coverage remain unverified.
