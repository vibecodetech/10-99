# R145 — affected source and test dependency delta

Status: Partially Implemented. [Audit](r145-file-admission-audit.md) · [Evidence](r145-file-admission-evidence.txt) · [Core map](core-dependencies.md).

| Source | Direct dependency / contract | Known consumers |
|---|---|---|
| [catalogueArtifactBytes.mjs](../../../../scripts/narco/catalogueArtifactBytes.mjs) | node:fs/path/crypto, [sourceArchiveSnapshot.mjs](../../../../scripts/narco/sourceArchiveSnapshot.mjs); pinned identity, regular file, exact bytes, descriptor cleanup | catalogueJson, validateNativeSourceCatalogue, catalogue-json, catalogue-admission-identity, catalogue-file-admission |
| [catalogue-file-admission.mjs](../../../../tests/catalogue-file-admission.mjs) | byte reader, canonical reader, race fixture, Node stdlib, Linux mkfifo and /proc | catalogue-json |
| [catalogue-file-race-fixture.mjs](../../../../tests/catalogue-file-race-fixture.mjs) | Node fs/path/assert, serial scoped hooks, one actual open/close and mutation | catalogue-file-admission, osm-pbf-extraction |
| [catalogue-json.mjs](../../../../tests/catalogue-json.mjs) | literal dynamic import new descriptor suite, prior tests retained | scripts/validateGeometry.mjs |
| [osm-pbf-extraction.mjs](../../../../tests/osm-pbf-extraction.mjs) | actual descriptor-close race helper, previous PBF dependencies retained | scripts/validateGeometry.mjs; full integration NOT RUN |

Unchanged [catalogue validator](../../../../scripts/narco/validateNativeSourceCatalogue.mjs) stages rows until all verification passes; [construction adapter](../../../../scripts/narco/readNativeConstructionSource.mjs) consumes validated results. Historical R144 map retained; full static/semantic regeneration open. No new runtime dependencies.
