# R135 — Spatial source membership integrity

**Status:** Implemented offline repair; uncommitted, not deployed. [Current handoff](continuation-state.md) · [R134 audit](r134-source-identity-audit.md) · [Captured evidence](r135-spatial-membership-evidence.txt) · [Complete register](milestone-1-master-repair-register-r135.txt).

## Baseline, root cause and acceptance

R135 audited exact R134 candidate tree `eab33f20b2fb2b8c3e3a7d439568052217b0efe6` (78 outer checksums, 1,170 source checksums). Reproduced a rehashed wrong-cell cycleway assignment with unchanged aggregate memberships; R134 admitted it. Shared `catalogueSpatialMembership.mjs` now replays source-grid ownership at writer and reader, including selected loads: exact road/waterway/civil/site coverage, legacy building-center/natural-area midpoint single ownership, POI cardinality only; validates named cell bounds against the schema-1 grid. Schema-1 remains Belize-specific configuration, no new regional catalogue schema. No coordinates or stored source assets changed. Raw/zlib round-trip and ten new corruption controls per encoding (wrong-cell writer/full/selected reader, five other exact-coverage families, bounds writer/reader) PASS. Fresh 21 native configurations and 407,304 orientation permutations, 15 Python methods, 10 source-only geometry and 4 other dependency-free JS fixtures, release and 5,382 world records PASS. Census, retained-road and source registry outputs byte-identical to R134. Original PBF/catalogue raw retrieval denied again; full national coverage/memory and original identity not verified. Strict precision FAIL (26 candidates, 262,144 legacy samples, 821 saturated); prior offline install ENOTCACHED, current full app/typecheck/browser/GPU/actor/owner NOT RUN. No runtime geometry, dependency, version or permanent asset change; no commit or formal phase advancement.

R134's reference-set and aggregate count checks did not compare the assigned cells to the record's represented geometry. The controlled fixture moved short cycleway `w_102` to a distant source cell and recomputed the membership digest without changing record IDs or membership totals. The baseline test exited 1 with `Missing expected rejection`; R135 rejects this mutation before returning any materialized result. It also rejects a displaced cell bounding box. The tests are synthetic PBF fixtures, not owner-observed defects or actual Belize road measurements.

## Architecture and limits

The shared module exposes a configurable grid, ID prefix, represented bounds, point ownership, reverse membership indexing and coverage comparison. The existing schema-1 extractor, writer and reader bind it to their historical Belize grid. For linear road/waterway records and civil/site records, replay existing finite segment and conservative area coverage policies; building centers and natural-area midpoint ownership preserve the legacy producer semantics. POI coordinates are rounded, so only one-owner cardinality is checked; exact POI placement requires preserved native coordinates. A single-family reverse index limits additional storage to that family's memberships; the reader continues to stage data until same-byte and semantic admission passes. No claim of exact polygon clipping, authenticated PBF-to-table equivalence, geographic source truth, cross-file atomic isolation, full regional performance or complete physical geometry. No global schema expansion or country-specific repair IDs.

## Source and test navigation

| Path | Responsibility / consumer |
|---|---|
| [catalogueSpatialMembership.mjs](../../../../scripts/narco/catalogueSpatialMembership.mjs) | Shared spatial contract; existing [finite coverage](../../../../scripts/narco/civilSourceCoverage.mjs), [civil relation coverage](../../../../scripts/narco/civilRelationEvidence.mjs), [site coverage](../../../../scripts/narco/siteSourceEvidence.mjs) and [source bounds](../../../../scripts/narco/sourceArchive.mjs) |
| [belizeOsmExtractor.mjs](../../../../scripts/narco/belizeOsmExtractor.mjs) | Shared legacy grid / bounds / point-owner helpers |
| [nativeSourceCatalogue.mjs](../../../../scripts/narco/nativeSourceCatalogue.mjs) | Validate before writing |
| [validateNativeSourceCatalogue.mjs](../../../../scripts/narco/validateNativeSourceCatalogue.mjs) | Compare per-family actual memberships; preserve earlier missing-reference diagnostics; full/selected admission |
| [osm-pbf-extraction.mjs](../../../../tests/osm-pbf-extraction.mjs) | Baseline failing control and repaired raw/zlib corruption tests; registered geometry suite |
| [readNativeConstructionSource.mjs](../../../../scripts/narco/readNativeConstructionSource.mjs) | Construction consumer; no new runtime IO |

[Roadmap](physical-world-roadmap.md) · [Source readiness](corridor-source-readiness.md) · [Source registry](source-registry.md) · [Static map](generated-file-map.md) · [Validation](validation.md) · [Operations](operations.md) · [Changelog](../../../../CHANGELOG.md).

Next: re-audit R135; recover original source bytes and validate entire catalogue, including spatial membership, before promoting any qualified stations. Prior source recovery remains blocked; no verified exact historical archive download link. Do not substitute current PBF or claim visual acceptance. No phase advancement. Historical partial credit 8/139, formal 0/139. ETA unavailable.
