# R132 — shared road metadata contract audit

**Status:** Implemented offline admission; not committed, not deployed, physical accuracy not verified. [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r132.txt) · [Captured evidence](r132-road-semantics-evidence.txt).

## Baseline and results

R132 audited R131 exact candidate tree `4091150ca00e2036ae50b130ead8cf46dab342dc`, 40 package checksums and 1,153 source checksums; fresh nine prior Python methods PASS. R131 accepted five actual archived-record mutations (direction, bridge, sidewalk side, surface, junction). Replace width-only replay with shared `roadRecordSemantics.mjs` producer/admission used by extraction, catalogue construction, rehashed catalogue validation and retained audit. Required and optional fields, exact width provenance, classification, name/ref, bridge/surface, lane/service/direction/junction/sidewalk attributes now match the producer; no defaulting missing metadata or silent normalization. All five reproduced mutations reject, eleven new retained metadata negative controls and one positive fixture pass, 634 actual unique records/651 occurrences and the 97-pack census replay byte-identically. Synthetic raw/zlib PBF catalogue round trips and rehashed corrupt bridge rejection pass; no original source PBF decode. Fresh ten Python audit methods, source semantics/civil/site/manifest tests, 5,382 world records, release consistency, precision inventory controls, 14/14 optimized GCC/Clang native configurations and 271,536 orientation permutations PASS. Sanitizer matrix interrupted by execution timeout (not verified); strict precision FAIL (26 lexical candidates; 262,144 legacy samples, 821 saturated); full locked application build and actual browser/GPU/actor/owner acceptance NOT RUN. No physical geometry, permanent assets, dependency versions, release or remote changes. Raw PBF and catalogue retrieval again denied. No phase advancement or additional milestone credit.

## Root cause and decision

R131 compared only width, width evidence, class and lane count. Separately stored direction, bridge, sidewalk, junction and material fields could disagree with raw source tags. Preserve the original projection rather than add a separate policy or location-specific override. Exact missing optional fields are distinct from null or invented tags. Shared producer verification is a consistency gate, not an independent proof of geographic truth or eligibility of a way. No source changes, geometry reconstruction or runtime claims.

## Navigable dependency and consumer map

Paths are relative to repository root in this table; hyperlinks point to the actual local source paths.

| Module | Responsibilities / consumers |
|---|---|
| [roadRecordSemantics.mjs](../../../../scripts/narco/roadRecordSemantics.mjs) | `deriveRoadRecordSemantics`, `assertNativeRoadSemantics`; uses roadSemantics and roadWidthDefaults. Producer, catalogue builder, catalogue reader, retained verifier. |
| [belizeOsmExtractor.mjs](../../../../scripts/narco/belizeOsmExtractor.mjs) | Extractor uses shared producer; source geometry and source tags remain separate. |
| [nativeSourceCatalogue.mjs](../../../../scripts/narco/nativeSourceCatalogue.mjs) | Each unique road checked before persistence. |
| [validateNativeSourceCatalogue.mjs](../../../../scripts/narco/validateNativeSourceCatalogue.mjs) | Each road checked after artifact byte verification, before returning materialized data. |
| [verifyRetainedRoadWidths.mjs](../../../../scripts/narco/verifyRetainedRoadWidths.mjs) | Legacy CLI filename; checks all derived metadata. |
| [auditRetainedCorridorEvidence.py](../../../../scripts/narco/auditRetainedCorridorEvidence.py) | Python subprocess invokes verifier once per unique census; explicit errors. |
| [roadSemantics.mjs](../../../../scripts/narco/roadSemantics.mjs) | Width, optional attributes; calls sourceLength and fallbackLaneWidthM. |
| [roadWidthDefaults.mjs](../../../../src/world/roadWidthDefaults.mjs) | Existing width estimate policy, unchanged; not measured boundaries. |
| [test_retained_corridor_evidence.py](../../../../tests/native/test_retained_corridor_evidence.py) | Controlled producer-admission controls and actual retained replay. |
| [osm-pbf-extraction.mjs](../../../../tests/osm-pbf-extraction.mjs) | Synthetic raw/zlib PBF producer and catalogue round trip, rehashed bridge negative control. |

See [static map](generated-file-map.md), [source readiness](corridor-source-readiness.md), [roadmap](physical-world-roadmap.md), [decisions](decision-log.md), [validation](validation.md), [operations](operations.md), [quality](quality-register.md), [changelog](../../../../CHANGELOG.md).

## Reproduction commands

```sh
python -m unittest discover -s tests/native -p 'test_*corridor*.py'
node tests/osm-pbf-extraction.mjs
node tests/road-semantics.mjs
node tests/civil-source-evidence.mjs
node tests/site-source-evidence.mjs
node tests/native-catalogue-manifest-recovery.mjs
python scripts/narco/auditRetainedCorridorEvidence.py .aistudio/knowledge/project_engineering_reference/artifacts/recovered-native-source-manifest.json tests/data/native-civil-evidence.json tests/data/native-sidewalk-context.json tests/data/coney-native-crossing.json --focus w_25981989 --focus w_375406276
python scripts/narco/auditCorridorSourceReadiness.py public/narco-world/regions/belize/chunk_packs
node scripts/validateReleaseVersion.mjs
node scripts/validateWorldArtifacts.mjs
python scripts/auditNumericPrecision.py --output /tmp/r132-precision --strict
```

Native matrix: `CXX=g++` and `CXX=clang++` with seven scripts testRenderer64.py, testTerrain64.py, testSupport64.py, testCivil64.py, testOrientation2d.py, testCorridor64.py, testCorridorEvidence64.py. Both optimized matrices completed; sanitizer attempt stopped on execution timeout. Do not infer a sanitizer PASS or FAIL from partial output. Current source bytes not available for original nationwide catalogue, so full original revalidation remains blocked. Source qualification and live visual/physical acceptance are separate. No current ETA.
