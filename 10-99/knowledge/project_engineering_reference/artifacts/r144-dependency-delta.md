# R144 — affected dependency and consumer delta

Status: **Implemented offline source repair; whole-source semantic inventory NOT VERIFIED**. Parent R142 `3e3929d0d98f4f82f9a8e50335a41e182a41e7f7`. [Audit](r144-commit-audit.md) · [Evidence](r144-validation-evidence.txt) · [Core map](core-dependencies.md) · [Inventory](source-inventory.md) · [Governance](governance.md).

| Module | Exact direct dependencies / contracts | Known consumers and validation |
|---|---|---|
| [catalogueArtifactBytes.mjs](../../../../scripts/narco/catalogueArtifactBytes.mjs) | node:fs, node:crypto, [sourceArchiveSnapshot.mjs](../../../../scripts/narco/sourceArchiveSnapshot.mjs) archivePath; private artifactExpectation and consumeVerifiedBlocks; public verifiedArtifactBlocks/readVerifiedArtifact | [catalogueJson.mjs](../../../../scripts/narco/catalogueJson.mjs), [validateNativeSourceCatalogue.mjs](../../../../scripts/narco/validateNativeSourceCatalogue.mjs), [catalogue-json.mjs](../../../../tests/catalogue-json.mjs), [catalogue-admission-identity.mjs](../../../../tests/catalogue-admission-identity.mjs) |
| [catalogueJson.mjs](../../../../scripts/narco/catalogueJson.mjs) | verifiedArtifactBlocks; TextDecoder/Buffer/JSON; public parseCatalogueJson/readCatalogueRows; private parseRows | validateNativeSourceCatalogue; catalogue-json; catalogue-admission-identity |
| [catalogue-json.mjs](../../../../tests/catalogue-json.mjs) | node assert/fs/os/path/crypto; catalogueJson, catalogueArtifactBytes; dynamic literal import catalogue-admission-identity | [validateGeometry.mjs](../../../../scripts/validateGeometry.mjs) via registered sourceTests |
| [catalogue-admission-identity.mjs](../../../../tests/catalogue-admission-identity.mjs) | node assert/fs/os/path/crypto; verifiedArtifactBlocks, readCatalogueRows | catalogue-json (dynamic import); validateGeometry (transitive) |

```mermaid
flowchart LR
  A[Archive path contract] --> B[Exact byte verifier]
  B --> C[Canonical NDJSON reader]
  B --> D[Catalogue validator]
  C --> D
  B --> E[Admission mutation regression]
  C --> E
  E --> F[Canonical catalogue regression]
  B --> F
  C --> F
  F --> G[validateGeometry source suite]
```

Arrows above indicate dependency-to-consumer direction. No new runtime edge, package, data asset or native linkage. Full source-map regeneration, unresolved dynamic edges and semantic runtime mapping remain open; historical source inventory stays labeled as its original snapshot.
