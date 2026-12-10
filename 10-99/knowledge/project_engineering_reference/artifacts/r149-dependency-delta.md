# R149 — bidirectional affected dependency and test map

| Owner | Dependencies | Consumers / tests |
|---|---|---|
| `scripts/narco/sourceArchivePath.mjs` | node:fs/path | `sourceArchiveSnapshot.mjs` (re-export), `catalogueArtifactBytes.mjs`; `terrain-source-detail.mjs`, `catalogue-file-admission.mjs`, `source-archive-admission.mjs` |
| `scripts/narco/catalogueArtifactBytes.mjs` | node:fs/path/crypto, `sourceArchivePath.mjs` | Existing catalogue JSON/manifest/validator; new `sourceArchiveSnapshot.mjs`, `sourceArchive.mjs`; `source-archive-admission.mjs` |
| `scripts/narco/sourceArchiveSnapshot.mjs` | Node fs/path/crypto, path policy, bounded hash-only verifier | `sourceArchive.mjs`, `importNativeBelizeSource.mjs`, `validateNativeSourceCatalogue.mjs` via re-export; terrain/source/PBF tests |
| `scripts/narco/sourceArchive.mjs` | archive snapshot, bounded verifier, elevation detail policy | `belizeWorldBuilder.mjs`, `publishAssetBatch.mjs`, elevation construction; test actual local OSM pin preflight |
| `tests/source-archive-admission.mjs` | Node stdlib, snapshot and actual acquisition preflight | `scripts/validateGeometry.mjs` (new registered case), `npm run validate`, Cloudflare build gate |
| `tests/civil-reviewed-ground.ts` | production builder and real parser closure incl. extracted path module | geometry runner; retains all prior assertions |

No new external package or runtime import. Re-export keeps existing callers unchanged. No fabricated dynamic/runtime edge; actual static map is [generated-file-map.md](generated-file-map.md), 889 authored files, known lexical limitations. Source contracts and evidence: [R149 audit](r149-source-archive-audit.md), [tests](r149-validation-evidence.txt), [R148 integration](r148-full-tree-integration.md).
