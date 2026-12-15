# R226 scoped map delta

[Hub](../README.md) · [Audit](r226-release-audit.md) · [R225 map](r225-map.md) · [Generated static inventory](generated-file-map.md)

| Path | Responsibility and delta |
|---|---|
| [oceanSystem.ts](../../../../src/planet/oceanSystem.ts) | Medium-independent mapped position and extent; shared shader curvature; existing consumers plus material test. |
| [oceanPatchShader.ts](../../../../src/planet/oceanPatchShader.ts) | Adds exported spherical sag GLSL; same direct consumers. |
| [oceanPatchMaterial.ts](../../../../src/planet/oceanPatchMaterial.ts) | Keeps opaque mapped material, updates program key and truthful header. |
| [ocean-patch-shader.ts](../../../../tests/ocean-patch-shader.ts) | Adds node:fs to inspect actual shader and geometry wiring. |
| [ocean-patch-material.ts](../../../../tests/ocean-patch-material.ts) | Adds actual OceanSystem and FloatingOrigin integration; blocked on Three. |
| [floatingOrigin.ts](../../../../src/geodesy/floatingOrigin.ts) | Unchanged source, new direct test consumer. |

Five AST rows and one reverse-only row refreshed, 1,028 total static rows. Full source-wide scan remains outstanding. No new dependencies or runtime state.
