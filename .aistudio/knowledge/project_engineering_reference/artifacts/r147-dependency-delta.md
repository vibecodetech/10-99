# R147 — source, consumers and test dependency delta

[Audit](r147-catalogue-pin-audit.md) · [Evidence](r147-validation-evidence.txt) · [Raw validation archive](r147-validation-raw.zip) · [Raw source-screening archive](r147-source-screening-raw.zip) · [Full register](milestone-1-master-repair-register-r147.txt) · [Dependency delta](r147-dependency-delta.md) · [Static map](generated-file-map.md).

| Source | Direct dependency / contract | Consumers |
|---|---|---|
| [catalogueManifest.mjs](../../../../scripts/narco/catalogueManifest.mjs) | catalogueArtifactBytes, catalogueJson, Node crypto/fs/path; expected digest comparison before parse | nativeSourceCatalogue, validateNativeSourceCatalogue, readNativeConstructionSource, catalogueConstructionOptions, importNativeBelizeSource, manifest test |
| [catalogueConstructionOptions.mjs](../../../../scripts/narco/catalogueConstructionOptions.mjs) | node:path, requireCatalogueManifestSha256; paired CLI flags | belizeWorldBuilder, catalogue-construction-options |
| [validateNativeSourceCatalogue.mjs](../../../../scripts/narco/validateNativeSourceCatalogue.mjs) | readCatalogueManifest and prior source checks; optional pin for diagnostics | construction adapter, importer, PBF and manifest tests |
| [readNativeConstructionSource.mjs](../../../../scripts/narco/readNativeConstructionSource.mjs) | manifest pin guard, validator, surfaceWaterwayOverview; mandatory identity | world builder, PBF integration |
| [importNativeBelizeSource.mjs](../../../../scripts/narco/importNativeBelizeSource.mjs) | bounded reader, pinned validator, prior extraction/writer | CLI and PBF integration |
| [belizeWorldBuilder.mjs](../../../../scripts/narco/belizeWorldBuilder.mjs) | parser and dynamic literal construction adapter, prior source acquisition | package.json narco:build-belize; actual CLI rejection controls |
| [catalogue-construction-options.mjs](../../../../tests/catalogue-construction-options.mjs) | parser and Node assert/path | catalogue-json, registered geometry suite |
| [osm-pbf-extraction.mjs](../../../../tests/osm-pbf-extraction.mjs) | actual PBF/catalogue adapters and importer receipt; rehashed negative controls | registered geometry suite |
| [catalogue-json.mjs](../../../../tests/catalogue-json.mjs) | dynamic literal import new option fixture, prior suites retained | scripts/validateGeometry.mjs |
| [civil-reviewed-ground.ts](../../../../tests/civil-reviewed-ground.ts) | exact builder plus production parser/manifest/byte/JSON/archive-path copy closure; synthetic acquisition/extraction/bake adapters retained | registered geometry suite |

Regenerated static map: 881 authored files. The reviewed-ground fixture copies the real parser, manifest, byte reader, JSON and archive-path modules at runtime; these filesystem copy edges are documented manually. No runtime game edges or new packages. Static map does not resolve every dynamic runtime event, native linker, shared-state or Python edge; unresolved and manual mapping remain visible.
