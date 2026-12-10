# R145 — scoped affected dependency map

Status: **Partially Implemented**; whole-repository and semantic graph not regenerated. [Audit](r145-path-admission-audit.md) · [R144 map](r144-dependency-delta.md) · [Core map](core-dependencies.md) · [Inventory](source-inventory.md).

| Module | Direct dependencies | Consumers |
|---|---|---|
| [catalogueArtifactBytes.mjs](../../../../scripts/narco/catalogueArtifactBytes.mjs) | Node fs/path/crypto; [sourceArchiveSnapshot.mjs](../../../../scripts/narco/sourceArchiveSnapshot.mjs) archivePath | [catalogueJson.mjs](../../../../scripts/narco/catalogueJson.mjs), [validateNativeSourceCatalogue.mjs](../../../../scripts/narco/validateNativeSourceCatalogue.mjs), [catalogue-json](../../../../tests/catalogue-json.mjs), [catalogue-admission-identity](../../../../tests/catalogue-admission-identity.mjs), [catalogue-path-admission](../../../../tests/catalogue-path-admission.mjs) |
| [catalogue-path-admission.mjs](../../../../tests/catalogue-path-admission.mjs) | Node assert/fs/os/path/crypto; both exported byte admission APIs | [catalogue-json.mjs](../../../../tests/catalogue-json.mjs) literal dynamic import |
| [catalogue-json.mjs](../../../../tests/catalogue-json.mjs) | existing canonical reader, exact byte reader, pinned identity and new path admission test | [validateGeometry.mjs](../../../../scripts/validateGeometry.mjs) registered source suite |

```mermaid
flowchart LR
  P[archivePath] --> A[artifactExpectation]
  A --> O[openRegularArtifact]
  P --> O
  O --> S[consumeVerifiedBlocks]
  O --> B[readVerifiedArtifact]
  S --> C[catalogueJson]
  S --> V[validateNativeSourceCatalogue]
  B --> V
  C --> V
  S --> T[catalogue-path-admission]
  B --> T
  T --> J[catalogue-json test]
  J --> G[validateGeometry]
```

Public exports unchanged. Private `openRegularArtifact` owns descriptor admission; existing `consumeVerifiedBlocks` owns async stream lifecycle, `readVerifiedArtifact` owns synchronous descriptor lifecycle. All exact byte and provisional parsing invariants retained. No new package or runtime dependency. Scope: directly inspected source and prior verified R144 dependency map; full graph regeneration remains a release gate.
