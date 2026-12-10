# R130 — Retained native road evidence and exact manifest recovery

**Current staged checkpoint:** R147 (uncommitted 3/5). [Continuation state](continuation-state.md) controls status; prior evidence remains historical.

## R147 — staged update

Fresh retained audit replays 634 unique roads/651 occurrences, claimed original PBF not verified. 97-pack screening identifies 5,608 overlap/411 centreline pairs; these are source-screening evidence, not actual mesh collisions. Raw results and hashes in R147 source-screening archive.

[Audit](r147-catalogue-pin-audit.md) · [Evidence](r147-validation-evidence.txt) · [Raw validation archive](r147-validation-raw.zip) · [Raw source-screening archive](r147-source-screening-raw.zip) · [Full register](milestone-1-master-repair-register-r147.txt) · [Dependency delta](r147-dependency-delta.md) · [Static map](generated-file-map.md).

**Status: Partially Implemented.** [Canonical continuation state](continuation-state.md). This is a construction-time source integrity/qualification audit, not a production road geometry repair.

## Recovered evidence and remaining access gate

| Artifact | Identity / outcome |
|---|---|
| Historical original PBF | `belize-261130.osm(1).pbf`, 18,295,861 bytes, claimed SHA256 `5e6c50552ec723d74ab07d9690f0a4132a2429845b43460315a617011d5ae839` |
| Current retained pretty manifest | `uncommitted-native-source-manifest.json`, SHA256 `542dafa2e3b4e6e48918976933d95dae80b5d2507a03fc4d68a74c508def32ea`, preserved unchanged |
| Exact original compact manifest | [recovered-native-source-manifest.json](recovered-native-source-manifest.json), 2,524 bytes, SHA256 `43fe2de950cf52bfdc24fc4435d0442037ef2a0da8507b2b9e59d130cad254ce` |
| Independent recorded expected digest | `uncommitted-native-catalogue-materialization.txt` (historical successful validation) and `tests/data/native-sidewalk-context.json` agree; compact JS writer reproduced exact hash |
| PBF/catalogue Library location | `/10-99/belize-261130.osm(1).pbf`, `/10-99/belize-261130.osm.pbf`, `/10-99/10-99_belize_native_source_catalogue.zip` (83,636,811 listed bytes) |
| Earlier height evidence Library locations | `/10-99/10-99_R83_conditional_geographical_evidence.zip`, `/10-99/10-99_R83_independent_geographical_sources.zip`, `/10-99/10-99_R46_San_Ignacio_research_heightfield.zip` |
| Raw retrieval result | BLOCKED: two calls for six files, no artifacts, each “This Project file does not have an authorized raw-byte materialization path.” Listed sizes are not byte verification. Local provider DNS unavailable. No current provider extract substituted. |

The catalogue manifest identifies the expected original PBF and each extracted table by exact size and SHA256. The restored original manifest is byte-verified, not a claim that the PBF or NDJSON tables were reverified. The previous report describes 38,311 native roads and 5,498 chunks, and the historical priority audit describes 2,421 roads in 19 chunks, 1,052 lane records and 25 right-side sidewalk tags. These are historical report values, not fresh whole-country recovery. Once authorized bytes are available, verify the original PBF and every expected table (including `roads.ndjson` with SHA256 `dd7a4255a7453e63b91dfde564d4da0fe5509e11cecddf0207f91d8bcbac2ca8`) and rerun the existing full catalogue validator. Source retrieval may be possible through an authorized in-chat Library attachment or approved online workspace; no owner-local download/install/re-upload required.

## Fresh retained-extract census

Inputs: `tests/data/native-civil-evidence.json` (12 occurrences), `tests/data/native-sidewalk-context.json` (634), `tests/data/coney-native-crossing.json` (5). All claim the same original PBF digest. Each actual input digest is recorded by the reproducible audit. 651 occurrences, 634 unique road IDs, 17 exact duplicate occurrences, 3,168 distinct source node IDs; no conflicting records or shared-node coordinates, 634 marked complete. Node and record identities are verified within this selected set, not proof of original PBF truth.

| Retained attributes | Count |
|---|---:|
| Type-derived width estimate | 366 |
| Lane-derived width estimate | 267 |
| Explicit raw OSM width tag | 1 |
| Raw lane tags | 267 |
| Raw `sidewalk:right` tags | 2 |
| Raw `elevation` tags | 1 |
| All coordinates with a third component | 0 |

Both `w_375406276` and `w_25981989` carry `lanes=2`, `oneway=yes`, `surface=concrete`, 7.2 m `osm_lanes_estimate` (value `2`). Their legacy records stored 7 m without provenance. The retained tags corroborate lane count and one-way claims, not surveyed boundaries, 3.6 m per lane, median/sidewalk widths, or true vertical datum. The single explicit width tag is a footway, not either carriageway. The one elevation tag belongs to a runway and has no verified vertical datum. No R129 chord claim or production station is generated from these data.

## Root cause, contracts and reproducibility

R129 `json.loads` default last-key-wins accepted duplicate object keys. The original census accepted booleans, strings, out-of-range coordinate values and empty lines. R130 reproduces three cases against R129 and rejects them after shared validation. Complete legacy census output remains byte-identical to R129. `sourceEvidenceJson.py` centralizes strict JSON parsing, exact byte hash, finite represented numeric tuple and horizontal line admission. Duplicate chunk identity and within-chunk road membership reject; cross-chunk legitimate duplicate records retain R129 variant counting. Nonstandard constants and overflow exponent floats reject. This is a schema/census gate, not physical topology certification.

Manual dependency map (lexical map does not resolve Python/link runtime edges):
- `scripts/narco/auditCorridorSourceReadiness.py` -> `sourceEvidenceJson.py`; test `tests/native/test_corridor_source_readiness.py` -> audit, four methods.
- `scripts/narco/auditRetainedCorridorEvidence.py` -> `sourceEvidenceJson.py`, Python stdlib, retained fixture and manifest contracts; test `tests/native/test_retained_corridor_evidence.py` -> audit, four methods including optional exact original byte verification. Missing original sets `original_pbf_verified=false`; optional file must match size and digest. It does not decode the original.
- `scripts/narco/recoverNativeCatalogueManifest.mjs` -> Node stdlib and compact serialization contract of `nativeSourceCatalogue.mjs`; `tests/native-catalogue-manifest-recovery.mjs` -> recoverManifest. Exact original expected digest is mandatory, temporary exclusive publication rejects existing output or mismatch. Pretty source remains unchanged. No automatic source publication into `public/`.

```sh
python scripts/narco/auditCorridorSourceReadiness.py public/narco-world/regions/belize/chunk_packs
python scripts/narco/auditRetainedCorridorEvidence.py .aistudio/knowledge/project_engineering_reference/artifacts/recovered-native-source-manifest.json tests/data/native-civil-evidence.json tests/data/native-sidewalk-context.json tests/data/coney-native-crossing.json --focus w_25981989 --focus w_375406276
node tests/native-catalogue-manifest-recovery.mjs
```

Full fresh 21 native configurations and prior source-only/world gates PASS; full locked application/GPU/actor/browser gates NOT RUN; strict precision FAIL. Exact raw source admission, survey/height/width qualification and persistence remain BLOCKED. Next: authorized original archive retrieval and full catalogue validation, independently qualify boundary metric/height datum and uncertainty, then production station construction. Do not relabel source estimates or test assumptions as verified real-world dimensions.


## R131 — retained evidence replay and release audit

R131 reproduces R130 accepting a 700 m numeric road width with an unchanged two-lane estimate. The retained audit now invokes a single offline Node batch to replay the original roadSemantics.mjs and roadWidthDefaults.mjs policy for each unique record. Exact represented width, evidence basis/value, lane count and raw highway/aeroway classification must agree. Seven negative width/provenance controls and three positive width-basis controls pass; all 634 unique retained records (651 occurrences) replay unchanged. This is global source admission, not a survey or geometry reconstruction. Three original source files located in Library still fail raw-byte authorization; no replacement extract used. R130 published tree exact, 20/20 outer checksums, 971/971 frozen inputs; exact GitHub SHA and Cloudflare build success 2026-12-08T16:18:23.672Z, owner-provided release manifest matches. Fresh nine Python audit methods, manifest recovery, road semantics, release identity, 5,382 world records, 21 native configurations and 407,304 orientation oracle comparisons pass. Strict precision FAIL; full local locked web build/typecheck and runtime/owner smoke NOT RUN. No physical geometry, permanent world assets, dependency versions or release changes. No formal phase advancement.

Manual dependencies: auditRetainedCorridorEvidence.py -> verifyRetainedRoadWidths.mjs (Node subprocess, one batch); verifier -> roadSemantics.mjs and src/world/roadWidthDefaults.mjs; test_retained_corridor_evidence.py -> Python audit -> verifier. Existing sourceLength.mjs is a transitive dependency. No second width policy. A historical policy mismatch requires review, not silent rewriting.


## R132 — shared native road metadata admission

R132 audited R131 exact candidate tree `4091150ca00e2036ae50b130ead8cf46dab342dc`, 40 package checksums and 1,153 source checksums; fresh nine prior Python methods PASS. R131 accepted five actual archived-record mutations (direction, bridge, sidewalk side, surface, junction). Replace width-only replay with shared `roadRecordSemantics.mjs` producer/admission used by extraction, catalogue construction, rehashed catalogue validation and retained audit. Required and optional fields, exact width provenance, classification, name/ref, bridge/surface, lane/service/direction/junction/sidewalk attributes now match the producer; no defaulting missing metadata or silent normalization. All five reproduced mutations reject, eleven new retained metadata negative controls and one positive fixture pass, 634 actual unique records/651 occurrences and the 97-pack census replay byte-identically. Synthetic raw/zlib PBF catalogue round trips and rehashed corrupt bridge rejection pass; no original source PBF decode. Fresh ten Python audit methods, source semantics/civil/site/manifest tests, 5,382 world records, release consistency, precision inventory controls, 14/14 optimized GCC/Clang native configurations and 271,536 orientation permutations PASS. Sanitizer matrix interrupted by execution timeout (not verified); strict precision FAIL (26 lexical candidates; 262,144 legacy samples, 821 saturated); full locked application build and actual browser/GPU/actor/owner acceptance NOT RUN. No physical geometry, permanent assets, dependency versions, release or remote changes. Raw PBF and catalogue retrieval again denied. No phase advancement or additional milestone credit.

See [R132 evidence and dependency map](r132-road-semantics-audit.md). Existing raw source and catalogue bytes unchanged.


## R133 — canonical source admission and preservation

R133 reproduces R132 accepting rehashed NDJSON with conflicting duplicate bridge keys. Replace all schema-1 catalogue read boundaries with fatal UTF-8/canonical JSON and LF row admission; manifest, membership, overview/search and NDJSON all validated. Synthetic PBF round trips and malformed controls PASS; 634 retained roads and 97-pack census replay exactly. New 20-record source registry: 5 repository bytes verified, 15 blocked, no invented backup links. Fresh 21/21 native configurations, 407,304 orientation checks, 10 source-only geometry fixtures, manifest recovery, 14 Python audit methods, world 5,382/5,382 and release PASS. Strict precision FAIL; original-source bytes BLOCKED, locked app/browser/GPU/actor/owner NOT RUN. No permanent world/runtime/dependency/release changes or phase advancement.

[Audit](r133-catalogue-audit.md) · [Source registry and owner recovery policy](source-registry.md) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r133.txt).

## R134 — current source identity continuation

Five retained/manifest Git blob identities independently match pinned R130 remote paths. Original source bytes remain blocked; same-byte admission avoids unverified replacement.

[Audit](r134-source-identity-audit.md) · [Current handoff](continuation-state.md) · [Complete register](milestone-1-master-repair-register-r134.txt).


## R135 — spatial source membership

Retained-road replay byte-identical; spatial coverage is tested through synthetic PBF and original national catalogue remains inaccessible. See [audit and contracts](r135-spatial-membership-audit.md), [evidence](r135-spatial-membership-evidence.txt), [current handoff](continuation-state.md).


## R136 — represented native terrain axes

R136 replays retained 634-road evidence and 97-pack census byte-for-byte; original data remains inaccessible and no new road dimensions are inferred.

[Audit](r136-terrain-axis-audit.md) · [Evidence](r136-terrain-axis-evidence.txt) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r136.txt).


## R137 — scoped continuation

Fresh exact census, retained extracts and registry replay; original raw archive retrieval denied again, no source substitution or fabricated backup. [Audit](r137-terrain-rounding-audit.md) · [Evidence](r137-terrain-rounding-evidence.txt) · [Complete register](milestone-1-master-repair-register-r137.txt).


## R138 — scoped continuation

R138 retained replay exactly matches R137; original PBF not verified. No additional measurements, survey or datum qualification.

[Audit](r138-spatial-role-audit.md) · [Evidence](r138-spatial-role-evidence.txt) · [Full register](milestone-1-master-repair-register-r138.txt).
