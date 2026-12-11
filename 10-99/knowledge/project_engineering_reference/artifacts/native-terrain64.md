# R114 — NARE v3 binary64 elevation storage contract

**Current checkpoint:** [R138 continuation state](continuation-state.md) controls current status, open gates, source authority and next-task order. Earlier dated evidence is historical; do not treat prior validation as fresh R138 evidence.

**Status: Implemented codec, construction writer and experimental native reader/patch adapter, uncommitted (R115).** Existing deployed NARE v1 national/city assets unchanged; no recovered original DEM or physical acceptance. Production terrain residency, collision, RHE1/RHE2 and geoid migration remain planned. Strict full-engine compliance FAIL/BLOCKED. [Roadmap](physical-world-roadmap.md) · [Precision audit](numeric-precision-audit.md) · [Renderer ADR](native-renderer64.md).

## Exact storage format

Little-endian, 72-byte header followed by width × height binary64 samples, row 0 north, columns west to east, node registration includes endpoints. All physical fields are IEEE binary64; width/height uint64, safe extent checked before conversion to JS Number. Magic/version are existing dispatch protocol octets (two uint32 words), not physical floating arithmetic. This does **not** approve a permanent exception for the owner's literal no-lower-bit-width policy; encoded protocol/OS/pixel formats require explicit resolution before full acceptance.

| Offset bytes | Field | Encoding |
|---:|---|---|
| 0 | Magic 0x4e415245 | Existing LE uint32 tag |
| 4 | Version 3 | Existing LE uint32 dispatch |
| 8 | Width | LE uint64 |
| 16 | Height | LE uint64 |
| 24, 32, 40, 48 | minLat, maxLat, minLon, maxLon | LE binary64 degrees |
| 56, 64 | Actual minimum, maximum | LE binary64 metres |
| 72 + 8i | Sample i | LE binary64 metres |

Reject nonfinite samples/bounds/extrema, malformed/truncated/trailing payload, invalid dimension/bound ordering, incompatible version/magic and mismatched extrema. Extent computed with BigInt on reading; actual allocation failure is explicit. A source Float32Array is rejected by new writer, never silently widened. Exact input values may themselves reflect source limitations: original source provenance and scientific precision must still be recorded. Signed zero is encoded; extrema numeric comparisons do not distinguish +0/-0. No no-data mask or geoid conversion; masked native format requires separate migration. The legacy datum is not renamed to verified ellipsoid or MSL.

## Ownership and integration

| Provider | Consumer / contract |
|---|---|
| `scripts/narco/terrariumSampler.mjs` | `elevationBaker.mjs` source-sampled metres, verified required zoom |
| `scripts/narco/elevationBaker.mjs` | `belizeWorldBuilder.mjs` — resamples binary64, exact extrema metadata; no implicit Float32 staging |
| `scripts/narco/elevationBinaryCodec.mjs` | `elevationBaker.mjs`, `tests/elevation-binary-contract.ts` — v3 writer |
| `src/world/elevationBinary64.ts` | `narcoElevationGrid.ts::parseNarcoElevationBinary` — validated v3 reader, returns explicitly versioned `ParsedElevationGrid` |
| `src/world/narcoElevationGrid.ts` | `narcoWorldRepo.ts` loaded national/city grids; existing bilinear sampler and edge blend; v1/v2 legacy read only; current browser assets unchanged |
| `scripts/auditNumericPrecision.py` | `tests/native/test_precision_inventory.py` independent Python struct-based inventory; does not use TS parser |

Zero-copy typed-array view on little-endian hosts; copy/LE decode for other hosts. Caller owns immutable buffer lifetime. Readers must not mutate aliased sample arrays. No L2 write or network in reader. V3 format is ready for authorized source re-bake, not an automatic migration. Preserve source hashes, registration, vertical datum, licensing, versioned manifests, regional asset/derived texture consistency and rollback. Existing v1 v2 assets and their lower precision remain noncompliant legacy; do not merely widen their storage or invent recovered depths.

## Validation and blockers

Actual legacy v1 two asset checks / 30 malformed controls / eight invalid queries retained; v2 round-trip, four corners, bilinear and malformed checks retained using independent packet. V3 four non-Float32-exact values including deep bathymetry, four corner samples and bilinear, seven corrupt headers/samples, truncation/trailing and three invalid writer inputs; independent Python five malformed v3 controls. Full strict whole-engine gate remains red. National 821 legacy minimum-saturated samples cannot be reconstructed from v1 alone; exact L1 tile archive not located in current checkout or matching project search. Reacquire authorized original tiles and verify identity/licence; do not replace historical assets until independent geographic source and datum validation, applicable native and legacy regression gates, and explicit publication. Native C++ terrain consumption, masked storage, geoid, physical construction and collision still outstanding.

### Supplemental actual-baker validation
50 synthetic Terrarium PNG tiles across the actual required national/city zoom/halo coverage were processed by `bakeBelizeElevationAndRasters`. Independent planar encoded-pixel oracle compared all 458,752 nodes (384×512 national, 512×512 inset), maximum arithmetic difference 1.3642420526593924e-12 m; all 458,752 values differ from their Float32 representation. Header/manifest extrema match actual output; all four files idempotent on second bake. National v3 bytes 1,572,936; city 2,097,224. Synthetic source only, not actual Belize elevations, not survey and not a re-bake of permanent assets. Fixture and log are in R114 evidence.

## R115 — native terrain reader, patch assembly and construction failure isolation

`native/math64/vec3.hpp` provides shared binary64 vectors without a renderer dependency. `native/geodesy64/wgs84.hpp/.cpp` projects WGS84 degrees and explicitly ellipsoidal metre heights into binary64 ECEF. `native/terrain64/grid.hpp/.cpp` decodes only NARE v3, uses exact octet/uint64 header reading independent of host endian, validates caller sample budget, finite ordered bounds/extrema, every sample and exact EOF. It owns immutable samples; `at` and `coordinates` reject invalid indices; `sample` returns no value outside coverage and rejects nonfinite queries. Its bilinear interpolation is source sampling, not a claim of ray/mesh parity.

`native/terrain64/surface.hpp/.cpp` takes inclusive node bounds, required source-height-to-ellipsoid-height callable, first nonzero uint64 triangle ID, explicit triangle budget and normalized RGB. It computes each source vertex once through `geodesy64::toEcef`, emits two outward-wound triangles per cell with shared exact endpoints, checks nondegenerate geometry and ID extent, and rejects polar or hemisphere-spanning cells. Separate patch IDs must be allocated by caller; no global ID registry, LOD, polar tessellation, authoritative datum mapping, collision or residency publication. `renderer64::Scene` consumes the resulting triangles for headless visibility. No automatic conversion of legacy v1/v2.

`elevationBaker.mjs` now fully constructs and encodes national/city elevation and regional albedo/relief before its first write. The original actual baker negative control overwrote the national file on invalid raster input; the repaired regression preserves all four prior artifact bytes, verifies successful replacement and repeat idempotence. Multi-file atomic publication on IO/power failure remains unresolved. `tests/fixtures/terrarium64Fixture.mjs` shares the temporary exact constant-field source with both the registered staging test and the native integration script.

**Native validation:** `python scripts/testTerrain64.py`, `CXX=clang++ python scripts/testTerrain64.py`, `python scripts/testTerrain64.py --sanitize`. Actual JS codec fixture 9 exact samples, 8 triangles, 13 malformed storage controls, explicit datum and patch admission controls; independent WGS84 vertex comparison ~1.63e-9 m. Native reads complete synthetic national 384x512 and city 512x512 outputs of actual baker (458,752 exact -4096 m samples), renders bounded patches and rejects both original legacy v1 assets. Synthetic datum +25.125 m is a test-only controlled transform, not a claim of actual Belize geoid offset. No GPU, survey, full physical collision, live player or complete native game acceptance.

**Acquisition:** original tile archive absent in checkout and matching file search did not retrieve it; direct provider HEAD failed DNS (curl exit 6). 50 required tile URLs listed in R115 evidence; no new source hashes or actual tiles. Current provider data may be a different generation. Recover authorized sources and validate lineage/datum/independent controls before rebaking permanent assets.

## R116 — handled filesystem failures and shared support

R115 still overwrote the national file when the final raster destination was a directory; actual negative control reproduced. `scripts/narco/publishAssetBatch.mjs` replaces individual `writeIfChanged` calls: preflight unique regular destinations (reject symlinks), content hash/idempotence; stage every changed payload and copy previous regular files on the same filesystem; publish via rename; rollback successful replacements in reverse order on handled error (restore prior file or remove new file). Retain recovery directory if rollback fails. Single exclusive writer; no atomic generation switch for readers, no fsync/crash guarantee, no external concurrency guarantee. Cleanup errors identify whether publication succeeded or was rolled back; the retained staging path is explicit. Actual baker failure control and helper fault injection cover old/new target rollback, recovery copy retention, symlink/duplicate/path rejection, idempotence, staging failure and explicit post-publication cleanup failure. No permanent assets changed.

Native terrain surface now imports shared spatial geometry; renderer and physics64 use the same immutable index. The static point support test compares identity and exact ray depth on the actual 3x3 writer fixture and the two full synthetic-baker grids. [Native physical contract](native-physical64.md). The original 50-tile acquisition remains blocked (fresh provider DNS failure); no source recovery or scientific datum claim.


## R123 — solid terrain and visible-overlay separation

Native terrain64 emits explicitly solid bed triangles. Shared index admits visual-only surfaces for visible queries while excluding them before physical depth arbitration. In both actual synthetic-baker grids, controlled 2 m raised overlay gives visible ray ~18 m and physical solid bed ~20 m from same origin; exact bed primitive/depth unchanged. This is no actual water level, tide, bathymetry correction or actor traversal claim. Existing strict legacy v1 rejection and explicit datum control retained. See [native physical](native-physical64.md#r123--physical-participation-and-finite-civil-strips).


## R136 — represented native terrain axes

Represented-axis lookup now shares exact source node coordinates with patch assembly; two collapsed-axis controls reject and 18 node queries return stored elevations exactly. See full contract and explicit rounding/performance limitations in the audit.

[Audit](r136-terrain-axis-audit.md) · [Evidence](r136-terrain-axis-evidence.txt) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r136.txt).


## R137 — scoped continuation

Grid read/coordinates/sample, WGS84 projection and patch construction now explicitly require FE_TONEAREST. Each datum callback is checked immediately before its output is projected. Caller mode is never silently reset. The exact axis arithmetic, source samples and bilinear/triangle separation are unchanged. [Audit](r137-terrain-rounding-audit.md) · [Evidence](r137-terrain-rounding-evidence.txt) · [Complete register](milestone-1-master-repair-register-r137.txt).


## R138 — scoped continuation

R137 terrain guards remain unchanged; R138 now enforces their rounding contract on spatial consumers and renderer entry. Fresh terrain suite passes all three configurations. No source elevation replacement.

[Audit](r138-spatial-role-audit.md) · [Evidence](r138-spatial-role-evidence.txt) · [Full register](milestone-1-master-repair-register-r138.txt).


## R162 — staged engineering continuation

NARE v3 samples grow only for completed finite words; all prior axis, datum and terrain mesh tests retained. 72-byte malformed grid header largest allocation 8388608 to 47 bytes. Actual synthetic baker 458752 nodes and independent WGS84 projection error 1.6308535968561075e-9 m pass; not surveyed terrain or production geometry change.

[Audit](r162-stream-capacity-audit.md) · [Evidence](r162-stream-capacity-evidence.txt) · [Dependency delta](r162-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r162.txt).


## R166 — staged continuation (2026-12-10)

NARE v3 terminal read validation now rejects failbit even when peek returns EOF. Actual baseline/candidate reproduction and GCC, Clang, sanitizer checks completed.

Evidence: [audit](r166-stream-end-audit.md), [validation](r166-validation-evidence.txt), [dependency delta](r166-dependency-delta.md), [repair register](milestone-1-master-repair-register-r166.txt), [continuation state](continuation-state.md).


## R167 — terminal admission re-audit

Actual NARE v3 codec accepts clean masked EOF and rejects failed probes. Native terrain runner PASS; no coordinates or source asset change. [R167 native stream audit](r167-stream-mask-audit.md) · [Evidence](r167-validation-evidence.txt) · [Dependency delta](r167-dependency-delta.md) · [Handoff](continuation-state.md).
