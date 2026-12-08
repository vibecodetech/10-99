# R129 — Corridor source readiness and bounded evidence admission

## R141 — current scoped update

Original PBF/catalogue raw retrieval remains blocked; three source audits reproduce R140 exactly. No new qualified geographical evidence. [Audit and tests](r141-asset-admission-audit.md).

## R140 — current scoped update

R140 no original PBF/catalogue recovery, retained evidence byte-identical. Controlled Craig Street native strip persistence proves codec mechanics, not qualified actual road width or grade. [Audit](r140-chunk-audit.md) · [Evidence](r140-chunk-evidence.txt) · [Full register](milestone-1-master-repair-register-r140.txt).

**Status: Partially Implemented / experimental native reference.** [Canonical current state](continuation-state.md). Source acquisition and production integration remain outstanding.

## Source census and provenance

| Legacy pack audit | Value |
|---|---:|
| JSON chunk packs | 97 |
| Road occurrences (including duplicates) | 47,342 |
| Unique IDs, exact-record variant count = 1 | 38,283 |
| IDs with multiple exact full-record variants | 0 |
| Width provenance field present | 0 |
| Lane count field present | 0 |
| Sidewalk tag field present | 0 |
| All coordinates with third component | 0 |

Run `python scripts/narco/auditCorridorSourceReadiness.py public/narco-world/regions/belize/chunk_packs`. Read-only field census; not a census of original OSM, authoritative surveys, all native source catalogues or usable vertical datum. Equal duplicate records collapse; conflicting variants are excluded from coverage counts, never merged. Two fixture test methods test duplicate/conflict and malformed/missing input. R128 paired road IDs `w_375406276`, `w_25981989`, source `pack_r8_c5.json` SHA256 `ce96e8391be8a408e0dacc3144e36d17b04986179097b75ff8f30cf3a357e637`, stored width 7 m each but unknown width basis and absent lane/sidewalk/height fields. Earlier source reconciliation and imagery evidence remain separate; review their identity, metric, datum, scope and uncertainty before admission. No location-specific production override.

## Data contract and ownership

| Module/contract | Owner and dependency |
|---|---|
| `EvidenceSource`, `EvidenceBasis` | Caller-supplied observed/reported/estimated/controlled_test classification plus owned source key and SHA256; unknown or malformed rejects; no proof that a source is accurate |
| `SectionAnchor` | Explicit boundary index, WGS84 lat/lon, ellipsoid height; independent horizontal and height evidence references |
| `ChordWidthClaim` | One positive 3D ECEF chord width and caller-bounded nonnegative tolerance per band and station; a total road width is not a lane dimension |
| `reconcileCorridor` | `native/civil64/corridorEvidence.cpp`, depends `corridor.hpp/.cpp`, `geodesy64/wgs84.hpp/.cpp`; retains anchors and claims, derives internal boundary fractions, invokes existing complete corridor admission |
| `BoundaryLineage` | Derived status, source anchor indices and fraction; all explicit anchors unchanged; original width and basis remain in retained section |
| `EvidenceCorridor` | Owns canonical `Corridor` and reconciled sections; no runtime consumer or persistent schema |
| `scripts/testCorridorEvidence64.py` | Imports `testCorridor64.fixture`, reads exact legacy pack; manually links corridorEvidence, corridor, surfaceStrip, stripFootprint, WGS84, triangleIndex, support and native test translation units |
| `scripts/narco/auditCorridorSourceReadiness.py` | Python stdlib, pack contract; `tests/native/test_corridor_source_readiness.py` imports audit. Manual Python edges not guaranteed in generated lexical map |

```mermaid
flowchart TD
  A[Archived source and provenance] --> B[Qualify boundary and height sources]
  C[Explicit per-band chord claims] --> D[Bounded station reconciliation]
  B --> D
  D --> E{Every actual chord within stated uncertainty?}
  E -->|No| F[Explicit rejection]
  E -->|Yes| G[Existing corridor topology and lane policy]
  G --> H[Canonical ECEF triangles and retained lineage]
  H -. future .-> I[Role-aware persistent assets and runtime]
```

No source acquisition or coordinate-system guessing. Strict nearest rounding; internal fraction is cumulative widths / total between adjacent supplied anchors. Linear represented latitude and ellipsoid height; shortest longitude branch, bounded <=1 degree and no interpolation from a pole. This is NOT exact geodesic interpolation. Explicit endpoints retained; caller constrains cross-section length, tolerance and angular span; per-band actual 3D chord must match independent claim within its tolerance. No extrapolation or snap. Source width from generic tags or horizontal survey requires independently qualified metric conversion; cannot simply be relabelled as chord. Surface role still provided by BandSpec and is not inferred from evidence. Geometry-only `buildCorridor` remains experimental; production admission must require qualified evidence, material/role and source truth before persistence. Controlled fixture never becomes production evidence.

## Acceptance and remaining questions

- R129 fixture: 18 exact anchors, six derived lane boundaries, 21 chord claims, all 28 emitted faces compared to independent ECEF oracle. Maximum chord error 1.3672045717783021e-9 m; maximum vertex error 1.3678800314664841e-9 m. These are controlled numerical results, not real survey accuracy. 14 visible, 12 solid, 2 visual-only misses; 14 negative controls including missing width/height/source, incompatible width, tolerance, anchor ordering, bounds, triangle budget and rounding. Explicit rows and antimeridian passed in GCC, Clang and nonrecovering ASan/UBSan.
- Obtain exact raw source identities and lane/boundary/sidewalk/median evidence with source width metric and uncertainty. Qualify vertical datum independently; no missing height substitution. Identify whether road/median/sidewalk roles are physical and how source controls apply locally. Missing/contradictory claims remain unresolved. Then run source-backed station integration and independent measurements at actual locations, cross-feature intersections/grade separation/closed rings and persist roles/IDs. Native reference is not a live browser mechanic.
- Production throughput, full locked web validation, actor contact, native GPU and real-world acceptance NOT RUN/NOT VERIFIED. [Full tracker](continuation-state.md) and [R129 register](milestone-1-master-repair-register-r129.txt).


## R130 addendum — source integrity and recovery

R130 recovers exact R129 tree `7e9e7a9bfe4e38d348d8539749c56140db0fab92`, 116 archive and 962 frozen checksums; fresh R129 GCC evidence suite PASS. Reproduce three source-census defects: duplicate JSON chunk key silently erases roads, malformed numeric/geographic coordinates and empty coordinate arrays are accepted. Replace permissive parser/line admission with shared `scripts/narco/sourceEvidenceJson.py`: reject duplicate keys, nonfinite and out-of-range coordinates, booleans/strings, short/degenerate lines, duplicate chunk ownership and local road membership. Preserve exact archived source; corrected full 97-pack census is byte-identical to R129 (47,342 occurrences, 38,283 unique). New `auditRetainedCorridorEvidence.py` audits three retained native extracts and exact source identities: 651 occurrences, 634 unique roads, 17 identical duplicates, 3,168 unique shared source nodes, no conflicting records or node locations, all marked complete. 366 type-estimated widths, 267 lane-derived estimates, one explicit OSM width tag; 267 raw lane tags, two right-side sidewalk tags, one elevation tag, zero fully 3D records. Both R128/R129 boulevard source IDs have raw `lanes=2`, `oneway=yes`, concrete and 7.2m lane-derived estimate, vs legacy 7m unknown provenance. No measured chord, lane boundary, sidewalk/median extent or ellipsoid height established. Recover exact original compact catalogue manifest via `recoverNativeCatalogueManifest.mjs`; 2,524 bytes SHA256 `43fe2de950cf52bfdc24fc4435d0442037ef2a0da8507b2b9e59d130cad254ce`, matches independent historical materialization receipt and retained sidewalk fixture. Pretty copy `542dafa2e3b4e6e48918976933d95dae80b5d2507a03fc4d68a74c508def32ea` preserved. Both original PBF copies and native source catalogue ZIP located in `/10-99` Library folder; two materialization calls covering six files returned no artifacts, authorization error on each. Exact raw PBF bytes and NDJSON table validation remain BLOCKED; no substitution or inferred survey. New tool optionally verifies original PBF bytes if supplied; does not re-extract or certify. Fresh 21 native configurations, 407,304 orientation checks, 9 source-only geometry, 3 prior units, 5,382 world records, release, precision inventory controls and synthetic npm recovery PASS. Eight Python source-audit methods and standalone manifest recovery regression PASS; strict precision FAIL (26 candidates and legacy elevation). No native runtime source, public assets, release, dependencies or remote branch changes. Full locked web/typecheck/build and browser/GPU/actor acceptance NOT RUN. No formal phase advancement. See [retained source recovery](retained-corridor-evidence.md).


## R131 — retained evidence replay and release audit

R131 now requires exact width policy replay before counting retained native records. 634 unique records agree; neither lane-derived estimate nor raw width tag establishes survey boundaries or an ellipsoid datum. Original PBF and catalogue still blocked. See [retained evidence](retained-corridor-evidence.md).


## R132 — shared native road metadata admission

R132 validates all producer-derived road metadata, including one-way direction, bridge flag, junction and sidewalk tags, in retained and full catalogue routes. It does not authenticate raw tags independently of PBF, qualify boundary/height observations or promote estimates. See [audit](r132-road-semantics-audit.md).


## R133 — canonical source admission and preservation

R133 reproduces R132 accepting rehashed NDJSON with conflicting duplicate bridge keys. Replace all schema-1 catalogue read boundaries with fatal UTF-8/canonical JSON and LF row admission; manifest, membership, overview/search and NDJSON all validated. Synthetic PBF round trips and malformed controls PASS; 634 retained roads and 97-pack census replay exactly. New 20-record source registry: 5 repository bytes verified, 15 blocked, no invented backup links. Fresh 21/21 native configurations, 407,304 orientation checks, 10 source-only geometry fixtures, manifest recovery, 14 Python audit methods, world 5,382/5,382 and release PASS. Strict precision FAIL; original-source bytes BLOCKED, locked app/browser/GPU/actor/owner NOT RUN. No permanent world/runtime/dependency/release changes or phase advancement.

[Audit](r133-catalogue-audit.md) · [Source registry and owner recovery policy](source-registry.md) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r133.txt).

## R134 — current source identity continuation

Retained and legacy census outputs unchanged; original PBF and catalogue not exposed for byte verification. No qualified road-edge or datum evidence added.

[Audit](r134-source-identity-audit.md) · [Current handoff](continuation-state.md) · [Complete register](milestone-1-master-repair-register-r134.txt).


## R135 — spatial source membership

Raw/zlib controlled spatial membership replay passed; original PBF and national catalogue unavailable. Do not infer verified real geometry from synthetic data. See [audit and contracts](r135-spatial-membership-audit.md), [evidence](r135-spatial-membership-evidence.txt), [current handoff](continuation-state.md).


## R136 — represented native terrain axes

Original PBF/catalogue and independent height sources remain blocked. R136 corrects native source-node elevation lookup but provides no new qualified elevation or road boundary evidence.

[Audit](r136-terrain-axis-audit.md) · [Evidence](r136-terrain-axis-evidence.txt) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r136.txt).


## R137 — scoped continuation

Census and retained-road audits replay exactly. Geodesy projection now checks FP mode; original PBF/catalogue and physical evidence qualification remain blocked. [Audit](r137-terrain-rounding-audit.md) · [Evidence](r137-terrain-rounding-evidence.txt) · [Complete register](milestone-1-master-repair-register-r137.txt).


## R138 — scoped continuation

R138 legacy census and retained native road evidence reproduce R137 byte-for-byte; no source qualification or geometry change. Original PBF/catalogue access still blocked.

[Audit](r138-spatial-role-audit.md) · [Evidence](r138-spatial-role-evidence.txt) · [Full register](milestone-1-master-repair-register-r138.txt).


## R139 — resident geometry and diagnostic frame shape

Original source qualification unchanged; do not use controlled residency fixture as actual survey or source geometry. [Audit](r139-residency-audit.md) · [Evidence](r139-residency-evidence.txt) · [Full register](milestone-1-master-repair-register-r139.txt).
