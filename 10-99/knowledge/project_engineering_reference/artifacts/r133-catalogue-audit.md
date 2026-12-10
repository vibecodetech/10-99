# R133 — Canonical catalogue admission and source recovery registry

**Status:** Implemented offline source-admission and inventory repair; uncommitted, not deployed. [Current handoff](continuation-state.md) · [Prior R132 audit](r132-road-semantics-audit.md) · [Source registry](source-registry.md) · [Captured evidence](r133-catalogue-evidence.txt) · [Full historical register](milestone-1-master-repair-register-r133.txt).

## Baseline and reproduced defect

R132 candidate `d5001e28f4ac84af07e48b47849bc956de72b46b`; prior outer 44 and 1,157 source checksums verified; GitHub and Cloudflare confirm published R130 `0f2a89b400005b5f8d55300fcfce1fae898c975b`, v0.1.130-alpha, successful build `429c5430-205e-4c1a-af17-82f2f8527577` at 2026-12-08T16:18:23.672Z. Owner's earlier manifest matches. No new hosted execution. R132 original catalogue validator accepts a synthetic extracted road record whose `bridge` key occurs twice with conflicting values, even when the mutated table is rehashed. Actual regression exits 1 with `Missing expected rejection`. JSON.parse's last-key-wins behavior occurs before the shared semantic contract; a correct digest alone cannot prevent ambiguity.

## Root-cause replacement

Replace the permissive JSON/readline admission path for schema-1 writer-owned catalogue files with `catalogueJson.mjs`. `parseCatalogueJson` requires fatal UTF-8 decoding (BOM not stripped), successful parse, and exact `JSON.stringify` round-trip. `readCatalogueRows` splits binary stream at LF, retains one row across block boundaries, requires final LF and rejects blank/CRLF rows. The writer already emits compact JSON and LF rows; original historical compact manifest recovered in R130 conforms. All manifest, membership, family NDJSON, overview and search files go through the contract, including verification-only calls. This is **not** a universal external JSON parser; valid but differently formatted JSON intentionally rejects for this format. It does not establish source truth, enforce an independent PBF replay, cap the largest individual row or make a mutable directory transaction-safe. Reading overview/search during verification now allocates those JSON documents even without selection; measure resource cost on real nationwide input when available.

## Tests and boundaries

- Actual prior failure captured; repaired raw/zlib synthetic PBF round trips pass, rehashed duplicate road key, duplicate manifest key and noncanonical membership/overview/search controls reject in both encodings. Earlier corrupt bridge/membership/encoding tests retained.
- Standalone canonical reader: 8 malformed byte/value controls, 4 framing controls, valid canonical Unicode across stream blocks and empty table. Registered in hosted geometry command; no fresh full hosted run.
- Ten existing corridor/retained Python methods, four source-registry methods, 10 source-only geometry fixtures, manifest recovery, release consistency and 5,382 world records PASS; retained 634 unique roads and 97-pack legacy census byte-identical to R132.
- All 21 fresh native configurations (7 GCC optimized, 7 Clang optimized, 7 GCC nonrecovering ASan/UBSan) PASS; 407,304 independent orientation permutations total. R132 interrupted sanitizer gap closed at R133; no native source changes.
- Strict precision remains FAIL (26 lexical runtime review candidates; legacy quantized elevation and 821 saturated samples). Full locked app/typecheck/build, actual browser/GPU/actor and owner acceptance NOT RUN. No runtime geometry, dependencies, permanent world assets or release changes. No phase advancement.

## Code and evidence map

| Path | Responsibility and consumer |
|---|---|
| [catalogueJson.mjs](../../../../scripts/narco/catalogueJson.mjs) | Canonical binary/text admission, used by reader; no writes |
| [validateNativeSourceCatalogue.mjs](../../../../scripts/narco/validateNativeSourceCatalogue.mjs) | All schema-1 parsing boundaries; consumed by import and construction source reader |
| [nativeSourceCatalogue.mjs](../../../../scripts/narco/nativeSourceCatalogue.mjs) | Existing producer encoding contract, unchanged serialization |
| [catalogue-json.mjs](../../../../tests/catalogue-json.mjs) | Independent parser/framing tests |
| [osm-pbf-extraction.mjs](../../../../tests/osm-pbf-extraction.mjs) | Producer/reader integration and rehashed corruption controls |
| [validateGeometry.mjs](../../../../scripts/validateGeometry.mjs) | Hosted registration of canonical reader fixture |
| [auditSourceRegistry.py](../../../../scripts/narco/auditSourceRegistry.py) | Read-only recovery inventory audit; uses strict [sourceEvidenceJson.py](../../../../scripts/narco/sourceEvidenceJson.py) |
| [test_source_registry.py](../../../../tests/native/test_source_registry.py) | Registry identity, path, links, reference and duplicate-key controls |

See [static dependency map](generated-file-map.md), [source readiness](corridor-source-readiness.md), [governance](governance.md), [decisions](decision-log.md), [validation](validation.md), [operations](operations.md), [roadmap](physical-world-roadmap.md), [changelog](../../../../CHANGELOG.md).
