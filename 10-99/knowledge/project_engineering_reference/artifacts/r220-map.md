# R220 dependency delta

[Audit](r220-release-audit.md) · [Evidence](r220-validation-evidence.txt) · [R219 map](r219-map.md) · [Static inventory](generated-file-map.md)

| Module | Relationship |
|---|---|
| [architectureResultOwners.ts](../../../../src/planet/architectureResultOwners.ts) | Adds hasUniqueArchitectureDoorOwners; existing architectureAsset type and shape, finite, collision and metadata gate dependencies unchanged. |
| [architectureStream.ts](../../../../src/planet/architectureStream.ts) | Calls helper after complete owner/packet admission and before final deadline and merge. Existing import edge unchanged. |
| [architecture-result-owners.ts](../../../../tests/architecture-result-owners.ts) | Adds incoming/incoming and incoming/retained mock regression pairs; imports unchanged. |
| [architecture-stream.ts](../../../../tests/architecture-stream.ts) | Existing integrated runner imports owner regression; registration preserved. |
| [buildingDoorRuntime.ts](../../../../src/planet/buildingDoorRuntime.ts) | Runtime consumer of globally keyed door definition IDs; no source edit. |

No new static imports or files for R220 code; changed record line counts and exported helper update in the incremental inventory. Full AST and semantic rescan not performed. Fallback and cross-neighborhood source uniqueness remain unverified.
