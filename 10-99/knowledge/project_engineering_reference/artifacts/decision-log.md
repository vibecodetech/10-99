## R245 · 0.1.167-alpha · 16 December 2026 Belize

R245 supersedes the R244 hard source cap at the exterior boundary. Carry the strongest cubic influence separately from the lowest bed and wet stage. Apply it once, without accumulating depth when polygons overlap. [Audit](r245-audit.md) · [Evidence](r245-evidence.txt) · [Full register](milestone-1-master-repair-register-r245.txt)

## R244 · 16 December 2026 · Round 2 uncommitted

Keep source elevation as an independent upper bound inside finite wet ribbons. Keep dry bank seating and the compact exterior taper unchanged. No new runtime IO or ownership transfer. [Audit](r244-publication-audit.md) · [Full register](milestone-1-master-repair-register-r244.txt)

# R178 — current engineering increment

R178 owner-authorized double caps and remove fake orbital paths. Adopt public-domain archived Natural Earth source as generalized land classifier, retain provisional heights explicitly until measured global DEM; no separate orbital image. Physical near plane 0.22 m and 18 km airborne demand boundary selected as engineering defaults.

[Audit](r178-orbit-audit.md) · [Evidence](r178-validation-evidence.txt) · [Dependency delta](r178-dependency-delta.md) · [Current handoff](continuation-state.md).

## Prior record

# R177 — Current playable flight and release handoff

R177 owner-authorized early release v0.1.140-alpha on exact R176 staged tree 0d176e0183fd8b2a086fe70ea72159bd70735779, parent R175 1a7ea06f1ab757c84dfc8030711aed3a3601f2c0. R176 recovery checksums 11/11 and scoped fixtures 62/62 PASS fresh. R177 actual policy baseline 18/40 failures, repaired 40/40 PASS. Shared playable-character local clearance above highest bed, physical support or water stage; original horizontal 12/24 and vertical 5 m/s through 15 m clearance, then .5 per second gain (1 with Shift) capped at 6000/12000 m/s per horizontal magnitude and vertical component. Fixed-step damping, stale speed limiting, lateral reset on flight exit. 60 Hz flat reference ascent to 100 km clearance: normal 32.8167 s, Shift 19.1167 s, descent to .08766 m in 18.15 s. Not browser timing. Supplemental TS5.8.3 policy-only strict PASS; test typecheck blocked by local missing Node type declarations. Added real held-key character fixture and R176 registry transaction controls to geometry runner; full pinned application, integration, build and browser NOT RUN locally. R175 hosted exact 218/218 geometry and 5382 world records PASS. Full R177 hosted gate retained, no deployment claimed at preparation. Library executable recovery denied and direct Git DNS blocked. No dependency/L2 changes. Strict precision remains historical FAIL/BLOCKED; source registry 5/20; milestone 8/139 partial, 0/139 formal; 118 aliases. Owner early commit resets cadence, R178–R181 four uncommitted rounds, R182 next scheduled commit if no earlier owner instruction. Verify hosted exact build, actual actor and registry integration before proceeding. No ETA or owner acceptance.

[R177 audit](r177-player-flight-audit.md) · [Evidence](r177-validation-evidence.txt) · [Dependency delta](r177-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r177.txt).

# Architecture decisions and documentation changelog

## R150 — v0.1.133-alpha cumulative engineering release candidate

Five staged rounds completed; final release gate now binds specialized ledgers. Fresh full application PASS 211/211 geometry, 5382 world records; title component/HUD fixtures PASS; strict binary64 FAIL; actual hosted/owner acceptance separate. [Audit](r150-release-audit.md) · [Evidence](r150-validation-evidence.txt) · [Raw logs](r150-validation-raw.zip) · [Full register](milestone-1-master-repair-register-r150.txt) · [Dependency delta](r150-dependency-delta.md). No physical geometry changes.


## R149 — staged update

ADR R149: extract existing archive path policy and extend shared descriptor gate rather than duplicate a source verifier. Existing snapshot publication and independent catalogue pin preserved. Fixed-buffer hash-only verification excludes later parse, network acquisition and hostile ancestor confinement.

[R149 audit](r149-source-archive-audit.md) · [Validation evidence](r149-validation-evidence.txt) · [Raw logs](r149-validation-raw.zip) · [Full register](milestone-1-master-repair-register-r149.txt) · [Affected dependency map](r149-dependency-delta.md) · [Static map](generated-file-map.md).

**Current checkpoint:** R150 cumulative engineering release candidate; publication receipt separate. [Continuation state](continuation-state.md) controls status; prior evidence remains historical.

## R147 — staged update

ADR R147: construction must use a separately retained manifest identity; unpinned validation is diagnostic only. No trust in a digest recomputed from an unknown catalogue. New owner directive: separate backend and player-visible changelogs in each cumulative commit.

[Audit](r147-catalogue-pin-audit.md) · [Evidence](r147-validation-evidence.txt) · [Raw validation archive](r147-validation-raw.zip) · [Raw source-screening archive](r147-source-screening-raw.zip) · [Full register](milestone-1-master-repair-register-r147.txt) · [Dependency delta](r147-dependency-delta.md) · [Static map](generated-file-map.md).

## R146 — staged update

R146 (uncommitted 2/5): exact R142 tree 63c57f620a4fc3d80005c5c4de13f44df3357b15 and exact R145 tree afb22b16c4d12c030949e118a0b09bfe5c639ab4 recovered. Published R144 eb672707cdfa2aefc30fe6224df9a17bf7758a4f v0.1.132-alpha, Cloudflare build 1fbc11e5-dad1-4fcc-b1ff-d081df1c889b SUCCESS 2026-12-08T23:11:44.395Z; served SHA and live browser unverified. R145 source/test closure full npm validate PASS with consistent R142 release metadata; actual R145 PBF mutation fixture PASS. Reproduced manifest FIFO block (2s deadline); shared descriptor-bound bootstrap and matching canonical exclusive writer enforce 1 MiB schema-1 UTF-8 metadata budget. R146 canonical/identity/descriptor/manifest controls and actual PBF integration PASS; release identity, typecheck, unit, 5382 world records, production build, 210/210 geometry PASS, 15 Python tests PASS where stated. 105 locked Linux x64 payloads verified, offline npm ci PASS, Node 22.16.0 vs pinned 22.23.5. Static map 879 files regenerated using available TypeScript 5.8.3 vs prior 5.9.3; semantic/runtime/native linking not proven. Strict precision FAIL/BLOCKED (26 runtime candidates, 262144 legacy samples, 821 saturated); original PBF raw access denied, original catalogue/DEM unresolved. Native matrix historical, not rerun; actual actor/GPU/browser/owner acceptance unverified. No source geography, permanent asset, package or release version changes. Read-only hourly monitor restored, other six paused. No branch write; R147 next 3/5, R150 cumulative commit only after validation. Historical 139 requirements and 118 aliases preserved; 8 partial/139 (5.76%), 0 formally accepted; ETA unavailable.

[Audit](r146-manifest-admission-audit.md) · [Evidence](r146-validation-evidence.txt) · [Full register](milestone-1-master-repair-register-r146.txt) · [Dependency delta](r146-dependency-delta.md) · [Static map](generated-file-map.md).

## R145 — staged update

R145 ADR: pinned file expectations must be rechecked at open time, descriptors must be regular and bounded, and fixtures must prove actual mutation. POSIX no-follow/nonblocking flags required; controlled archive root still necessary. Owner cadence: five uncommitted rounds then cumulative commit on sixth, with acceptance gates intact.

[R145 audit](r145-file-admission-audit.md) · [Evidence](r145-file-admission-evidence.txt) · [Full register](milestone-1-master-repair-register-r145.txt) · [Affected dependency delta](r145-dependency-delta.md).

## R144 — scoped update

ADR R143/R144: capture expected path, extent and digest at public invocation instead of consulting mutable caller metadata during stream suspension. Preserve exact consumed-byte verification and provisional-row contract. No new dependency or schema. Scoped publication authorized by owner; no full acceptance.

[Audit](r144-commit-audit.md) · [Evidence](r144-validation-evidence.txt) · [Full register](milestone-1-master-repair-register-r144.txt) · [Affected dependency delta](r144-dependency-delta.md).

## R142 — scoped update

R142 rejects empty L3 replacements rather than treating them as silent removals; retained snapshot identity unchanged. [Audit](r142-release-audit.md) · [Evidence](r142-release-evidence.txt).

## R141 — current scoped update

R141 decision: preserve R64CHK1 format; verify independently expected exact asset bytes and extent in bounded buffer before structural decode. Dependency-free native standard SHA256 with independent hashlib oracle; no cryptographic certification or trusted registry claim. [Audit and tests](r141-asset-admission-audit.md).

## R140 — current scoped update

R140 decision: distinct L2 reference format rather than repurposing camera-bearing diagnostic R64SCN2; preserve explicit roles and feature keys, expected manifest identity, bounded counts, use shared spatial admission. Single-owner lifetime is noncopyable/nonmovable. No format migration, authenticity, concurrency or crash-recovery claim. [Audit](r140-chunk-audit.md) · [Evidence](r140-chunk-evidence.txt) · [Full register](milestone-1-master-repair-register-r140.txt).

## R116 — current scope

R116 decision: one canonical native spatial64 triangle index for reference rendering and bounded support, not a second independently computed collision surface. Move renderer BVH into shared layer, retain compact frame ABI; physical normal queried separately. No native dynamic collision, material admission or gameplay claim. Stage and rollback construction batch IO errors without asserting crash atomicity. [Native physical contract](native-physical64.md).

## R115 — current native terrain integration

Retain exact original sources and browser reference. Separate native math from renderer-specific primitives, reject legacy NARE assets at the strict native boundary, require explicit vertical datum transform before ECEF geometry, and stage all derived terrain artifacts before publishing any. Do not claim multi-file IO atomicity, a production native collider, scientific datum authority or new real-world elevation recovery. See [native terrain](native-terrain64.md).

## R114 — current native binary64 migration contract

R113 owner-authorized native C++20 binary64 CPU reference and conditional Vulkan FP64 compute direction remains controlling. R114 replaces defective Moller-Trumbore edge ownership with shared ray-aligned edge evaluation and adds NARE v3 binary64 writer/reader. No GPU/desktop cutover, original asset recovery or approved permanent precision exception. See native-renderer64.md and native-terrain64.md. Read [native renderer ADR](native-renderer64.md), [precision audit](numeric-precision-audit.md), [terrain storage](native-terrain64.md) and [controlling roadmap](physical-world-roadmap.md). Earlier revision-specific evidence below remains historical; it does not describe a compliant native game.

[Knowledge hub](../README.md) · [Source inventory](source-inventory.md) · [Governance](governance.md)

Source baseline: [14d2871](https://github.com/vibecodetech/10-99/commit/14d287150e1a1f831e7986be0b46c70c928c9fed). Requirements are normative; implementation and verification are separate.

| ID | Status | Decision / scope | Evidence |
|---|---|---|---|
| GOV-001 | Owner-directed | Name 10-99; true 1:1 Earth, Americas/Caribbean first, Belize initial region | [Governance](governance.md) |
| GOV-002 | Owner-directed | L1/L2/L3 separation; no external geographic APIs at runtime | [World reconstruction](world-reconstruction.md) |
| GOV-003 | Owner-directed | No god files; target fewer than 500 governed lines; headers/comments/maps mandatory | [Quality register](quality-register.md) |
| GOV-004 | Owner-directed | Canonical knowledge repository, hourly reporting, evidence gates | [Operations](operations.md) |
| GOV-005 | Owner-directed scope; R97 Partially Implemented (count admission only) | Global hierarchical world representation and streaming across every asset class; physical and simulation safety independent of camera LOD; preserve L1/L2/L3 and 1:1 Earth | [Hierarchical world streaming](hierarchical-world-streaming.md) |
| DOC-001 | Implemented documentation decision | Expand existing hub rather than fork; inventory exact snapshot and separate lexical/AST/runtime scope | [Source inventory](source-inventory.md) |
| DOC-002 | Tooling correction, validation pending | TypeScript 7 native package lacks required JS compiler API; use isolated pinned TypeScript 5 parser for knowledge tooling only, do not downgrade application compiler or alter gameplay lockfile | [Validation](validation.md) |
| DESIGN-001 | Proposed / Not Verified | Separate future authoritative server, persistence and replication; no protocol or storage engine selection | [Backend](backend.md) |

These are a decision register, not retroactively fabricated ADR approvals. Owner-directed items reflect explicit project requirements. Proposed backend and decomposition choices require review before implementation.

## Changelog
- 86a02b0: initial central knowledge hub, 15-file core map, governance and initial diagrams.
- 14d2871: read-only map CI workflow, initial run failed due to parser API incompatibility; existing engineering validation succeeded.
- This expansion: full scoped pre-change inventory and source maps, unrestricted constitution, detailed architecture/gameplay/world/physics/persistence/backend/validation/operations/quality/templates, map workflow repair. Exact resulting SHA is Git history; new run outcomes must be independently checked. No gameplay source intentionally changed.

### R98 — GOV-005 scoped buffer capacity and conditional invalidation
Keep existing 760 maximum terrain slots; default explicit budget derived from the actual fixed tile layout plus one staging allowance, not a guessed hardware capability. Lower capacity may be supplied but cannot starve six roots. No hardware adaptive thresholds yet. Conditional integrity retirement binds the exact source pack; explicit owner invalidation may retire pending identity but never releases unfinished work. Reuse the narrow byte ledger for future asset-class adapters only when their accounting extent is known. Status: candidate, no deployment/owner acceptance.


### R99 — optional storage and map work must not displace required demand
Preserve verified RAM readiness by omitting optional mirrors under pressure rather than adding an unbounded queue. Use 12 optional copy slots, explicitly provisional count, not hardware measurement. Map views retain detailed access using four bounded optional reads with 18 shared read slots left free at admission for required demand. Retain currently visible map footprint only during optional eviction selection, not as physical pins. On same-view saturation defer detail instead of repeatedly reloading; required loads may replace warm map records. Continue the existing overview fallback and immutable native source. Scope does not resolve all concurrent view arbitration, hydrology revision churn or asynchronous required admission; measure before retuning. R99 candidate, no version or deployment change.


### R100 — title search uses native catalogue, not external geocoder
Owner requested a country-search dropdown and selectable cities/towns/villages/POIs/vistas from title. Use existing verified offline index and atlas instead of external API or duplicated place data. Distinguish native records and reference anchors, keep distinct source identities, split explicit cross-border labels, exclude developer orbit and linear segments except bridges. Page at 60 records to bound DOM. Preserve default Belize and manual input, reject invalid coordinates explicitly; do not bypass the existing safe spawn gate. Ordinary in-progress entry freezes UI and releases it on settlement. Include validated R99 under owner commit authorization; no main merge/promotion. Physical geographic acceptance remains open.


### R101 — share destination UI instead of duplicating search data
Owner requested title country and POI browser within the game. Integrate into the existing M atlas search row, keeping the original street lookup, map inspectors and manual coordinate tools. Share catalogue projection once, but independent form state/IDs. Explicit Travel here replaces title Enter World; no title XR entry control in playing mode. The existing teleport callback now reports success; close only on success and guard modal/global shortcuts while pending. Existing safe-position deviation remains authoritative; do not claim exact physical spawn from callback coordinates. No commit authorization in this task, release remains 0.1.126-alpha.

### R102 — SDK-managed XR and exactly-once entry ownership
Use the existing locked XR Blocks session manager so its scene lifecycle stays authoritative, retaining the clicked coordinates until managed session and physical preparation finish. External SDK entry still uses the title guard. Retire atlas view callbacks without pretending to abort physical IO; preserve one lease release for every acquired reservation. Reentrant post-construction cancellation rejects actor admission, not a claim of construction rollback. No asset changes.


### R103 — destination readiness is not relocation authority (uncommitted)
Decision: replace the boolean handoff contract rather than repeatedly adding cancellation checks around asynchronous consumers. Evidence: R102 synchronous release reentry allowed two successful competing requests; a release could cancel during completion; even a corrected preparation boolean could become stale across a microtask. Claim generation before retiring the prior lease; revalidate after release; require one-use claim at each actual actor handoff. Scope: three runtime TS files and two tests. Alternatives rejected: location-specific patches, delaying callbacks arbitrarily, or claiming transaction rollback without implementation. Tests and limits in R103 register and validation.

### R104 — relocate the construction boundary, not another asynchronous check (uncommitted)
Negative control on the exact R103 production coordinator: one construction callback executed before actor authorization, versus required zero. The R103 permit could be discarded after physical neighborhood publication. Decision: replace the prepare/claim boundary; defer construction, retain reservation, and bound unclaimed lifetime. Reject stale or denied claims; run dependent props while the lease is held. Add actual L3 cache-pressure regression, preserve original failure, deadline and reentrant cancellation cases under the new contract. Conservative title XR termination retires any pending title entry rather than allowing unexpected entry after session loss. No new package, geography-specific branch, persistent asset or commit. Alternatives rejected: adding more checks after early construction, timing-based delays, weakening tests or asserting arbitrary rollback. See validation and R104 register.


### R105 — staged physical residency and deadline ownership (uncommitted)
R105 chooses a one-use demand transaction rather than reverting RAM snapshots after failed construction: a stale rollback could overwrite a newer owner. The previously eager `getActiveChunksAround` is removed. Check generation/revision and destination ownership while staged geometry remains reversible. Reject delayed timer races using monotonic deadlines, not longer timeouts. No geography-specific branch, persistent asset or dependency change. Retirement after publication and dependent prop/actor mutation are separate unresolved rollback boundaries.


### R106 — postcommit retirement and callback generation ownership (uncommitted)
R106 chooses bounded deferred postcommit cleanup over synchronous disposal or attempting to roll back already-published physical state. Failed precommit candidate cleanup remains synchronous. The next physical reconciliation drains the old batch under a reentry guard. Postcommit errors are logged/counted rather than represented as rejected construction. No change to L1/L2, regional coverage or dependency versions.


### R107 — immutable retirement ownership and failure reporting (uncommitted)
Use immutable cleanup identity snapshots rather than trying to repair a mutable Three.js traversal mid-event. Do not swallow actual resource errors: attempt all captured resources and preserve aggregate diagnostics. Source load failure observers cannot change the public null/cooldown contract. No geographical special case, build dependency changes, new scheduler policy or arbitrary byte limit.

### R108 recovery / R109 — measurement before shared admission
Decision: independently reconstruct the interrupted R108 scope from verified R107; use a separate generic allocation ledger and chunk-specific collector rather than enlarging the scene orchestrator or conflating serialized, CPU and GPU bytes. Guard existing diagnostic attachment with the physical reconciliation boundary. Measure returned fixed-size buffer identity and observed peaks, not speculative hardware capacity. No new cap or shared scheduler until measured and independently validated. Owner authorized cumulative commit; no main promotion. See GOV-005 and validation records.

### R110 planning — owner-approved physical-world priority order
Owner approved seven phases: scale audit; unified roads/land/buildings; authoritative terrain; surface-to-space continuity; volumetric atmosphere; real Earth–Moon celestial engine; integrated Belize City–Moon return. See [controlling roadmap](physical-world-roadmap.md). GOV-005 is enabling work; retain prior open tasks and acceptance gates. No runtime implementation or commit in this planning change.


## R110 — repair physical ownership before choosing source corrections
Owner-approved roadmap Phase 1 active. An independently reproduced missing cross-chunk building input requires a shared ready-neighborhood road occupancy view. Retain original architecture ownership and immutable source, use existing topology and pavement mask policy; invalidate topology and GPU signatures when foreign context changes. No L2 migration, Earth rescale or arbitrary building trimming. The complete raw source screen is an independent witness index, not authoritative conflict adjudication. Existing GOV-005 work remains enabling only; no roadmap advancement or acceptance credit.

## R111 — symmetric occupancy, not arbitrary source correction
R110 negative fixture proves foreign road can admit unsafe building steps. Reuse existing access/footprint/prop contracts with explicit shared ready input rather than make a second building emitter. Retain actual owner feature arrays, local urban classification and no-road-dependency behavior of road-only chunks. Conflict detection does not authorize moving a road or building, nor construction of a false interior. No release/version/source change or phase advancement.


## R112 — Mandatory binary64 precision gate

Owner directive: 64-bit mandatory everywhere, no 32-bit exception approved. See [complete precision audit and migration gate](numeric-precision-audit.md). Phase 1 now includes explicit precision tracing and versioned data migration planning. Strict gate FAIL/BLOCKED; renderer replacement and nonphysical encoded-format scope require architectural decision. Preserve R110/R111 repairs and all 139 requirements/118 aliases. No runtime migration or physical acceptance claimed.

## R113 — native FP64 renderer selection (owner authorized)

Select custom C++20 CPU binary64 ray renderer as reference; Vulkan FP64 compute preferred candidate for acceleration only after actual device and parity tests. Reject assuming WebGPU or conventional native rasterization is fully double precision. No production cutover, no new release. [ADR and acceptance](native-renderer64.md).

## R118 — slope threshold without inverse trig

Supersede R117 angle comparison with the homogeneous cross/dot inequality in the owning native support module, not a new collision subsystem. The policy remains caller-supplied minimum cosine and nearest original-winding face. No geographic override or tolerance relaxation.

## R119 — exact constant-depth invariant and local checkpoint

Preserve a represented common depth when every contributing barycentric vertex has that depth; do not use a tolerance, alter source dimensions or replace proven oblique edge arithmetic. Use the shared index owner, not renderer- or support-specific clipping. Native matrix passes; exact locked npm dependencies remain unavailable and strict precision is failed. Owner explicitly requested a commit; record an exact-parent local checkpoint only, not a release or automatic deployment on the engineering branch.


## R120 — canonical projected depth

R120 replaces projected depth evaluation to make identical face permutations and exact-on-edge sloped depth deterministic within the reference build. Original winding, exact constant depth, strict clipping, stable ID policy and prior slope/normal fixes retained. Both new regressions fail R119 and pass R120. Nine native configurations, nine source-only commands, three unit commands and all 5,382 world records pass. Full legacy validation and strict precision still blocked. No commit, deployment or next phase.

Decision: replace the inline depth block with a single shared canonical evaluator instead of adding region or consumer-specific tolerances. Query-local ordering does not mutate source triangles. No changes to public geometry or packet schema. See [complete R120 register](milestone-1-master-repair-register-r120.txt).


## R121 — reference camera and dependency recovery

R121 repairs the native reference camera basis: construct the cross product from independently power-of-two-scaled source directions before unit normalization, explicitly reject zero/nonrepresentable directions and a collapsed perspective scale. R120 accepted proportional vectors (1,2,3) and (11,22,33) and a smallest-positive binary64 FOV; both now reject. Six collinear cases, three scaling cases, valid camera and two malformed packet controls pass; existing R120 depth and other native regressions retained. The actual locked package inventory is 199 entries, 105 Linux x64/glibc payloads, 94 incompatible optional entries excluded. Default cache contains none; alternate system cache contains only seven exact payloads across the full lock. Registry DNS/proxy unavailable. New optional locked-payload recovery utility verifies SHA-512 and exact lock identity; synthetic collect and offline npm install pass, real acquisition NOT RUN. Nine native configurations, nine source-only commands, three unit commands, world integrity and release preflight pass. Strict precision and full legacy gates remain blocked; no publication or phase advancement.

[Complete R121 register](milestone-1-master-repair-register-r121.txt).

Decision: do not change shared spatial depth or add region-specific camera tolerances without evidence. Reject malformed basis/projection at native reference camera boundary. Preserve current deployment workflow and exact lock; transfer verified registry payloads instead of bypassing gates.


## R122 — shared compensated determinants and validation boundary

R122 replaces cancellation-sensitive 2x2 determinants in shared native vector cross products and projected triangle edge weights with symmetric explicit binary64 FMA residual compensation for close finite products. R121 rejected a valid near-parallel camera and a nonzero-area face (exact determinant 2^-54); independently retaining R121 projected weights returned 1 m instead of 2.5 m for an exact dyadic sloped interior fixture. R122 passes positive/negative controls, preserves winding, collinear rejection, exact shared edge, near/far and prior regressions. Not a general exact-predicate or production performance claim. R121 recovery followed a redirected URL before rejection; R122 denies redirects before the second request. Loopback and synthetic offline npm ci pass. All nine native configurations, nine source-only geometry commands, three dependency-free unit commands, 5382 world records and release preflight pass. Full locked web validation remains blocked by unavailable registry/cache; strict precision FAIL. Cloudflare exact R109 preview build a4df85ec-178e-459f-b87b-21162dfd222a succeeded; no R122 cloud build, commit, deployment or next phase. Owner cannot download to PC; use an online file/runner route only, no local collector requirement.

[Complete R122 register](milestone-1-master-repair-register-r122.txt).


## R123 — explicit physical domain and finite geodetic strip admission

Keep one immutable canonical ECEF geometry owner rather than duplicate solid/render geometry or infer solidity from color. Use explicit role on each primitive; filter before physical depth selection to avoid phantom support or hidden real bed. Keep legacy packet ABI and visible query semantics; new civil builder requires role, explicit source boundaries and heights, and bounded construction. Source key and SHA-256 are caller provenance, not independent survey. Local orientation and edge budgets fail closed; global source reconciliation and dynamic physics remain separate gates. R122 published and hosted validation completed; R123 remains uncommitted. [Physical contract](native-physical64.md#r123--physical-participation-and-finite-civil-strips) · [register](milestone-1-master-repair-register-r123.txt).


## R124 — bounded open-strip topology admission

R124 reproduces an R123 open strip whose final cell duplicates its first despite all cells having locally outward winding. New `native/civil64/stripFootprint.hpp/.cpp` validates the emitted open strip in one bounded tangent chart: positive projected face orientation, simple perimeter, adjacent backtrack rejection, deterministic x-sorted edge sweep with explicit comparison budget. `buildStrip` now requires `FootprintLimits` (radius in metres, uint64 max_pairs); no geometry modification or tolerance widening. A nonidentical overlapping revisit, coincident closed ring, radius and work exhaustion reject; valid curved strip, five dateline fixtures, independently generated seam, archived Craig Street controlled dimensions and visual/solid separation pass. GCC/Clang/nonrecovering ASan/UBSan 12/12; 17 invalid civil controls; nine source-only geometry commands, three unit commands, 5382 world records, release identity, precision negative controls and synthetic npm recovery pass. Strict precision FAIL; full R124 web/strict test/browser/native GPU/actor acceptance not run. Published R122 SHA 57d5cabdccf89a516f74733121d1928305e3bc59 and Cloudflare successful build 2d7bd07d-37c4-4f03-af16-1e73f580b1ad verified unchanged. Reference open strips only; closed rings, grade-separated or cross-feature topology and source truth require separate admission; no universal exact-predicate or performance claim. No new commit, permanent asset, dependency or release change.

[Complete R124 register](milestone-1-master-repair-register-r124.txt).


## R125 — actual civil face connectivity admission (uncommitted)

R125 reproduces a public footprint validator contract defect: R124 reused presumed station endpoints without validating all actual supplied faces. A malformed repeated vertex was accepted by the expanded native test. Validate finite, exact 3D equality of both previous station endpoints and both shared diagonal endpoints before projecting each next station; no snapping, tolerance or geometry mutation. Seven new direct malformed-face controls (six independently displaced endpoints, one NaN), valid direct admission, 24 total civil negative controls, prior curved/open, overlap, seam, Craig Street, role and five dateline fixtures pass. Fresh GCC/Clang/nonrecovering ASan/UBSan 12/12; nine source-only geometry commands, three unit commands, 5382 world records, release version, precision negative controls and synthetic npm recovery PASS. Strict precision FAIL; full R125 locked web/strict test/browser/native GPU/actor acceptance NOT RUN. Published R122 SHA 57d5cabdccf89a516f74733121d1928305e3bc59 and Cloudflare build 2d7bd07d-37c4-4f03-af16-1e73f580b1ad success verified unchanged. No new commit, permanent asset, dependency or release change; no phase advancement. Direct connectivity is not a cross-feature topology, grade, source survey or exact-predicate guarantee.

[Complete R125 register](milestone-1-master-repair-register-r125.txt).


## R126 — bounded exact-sign civil topology predicate (uncommitted)

R126 independently reconstructs R125 tree `9ef5df1df1563b89bea6d7feaf901af940e566f9`; R125 footprint validation rejects a valid thin planar strip as boundary backtracking because coordinate subtraction rounds away a 2^-55 m separation before the compensated determinant. Replace all strip orientation tests with `native/math64/orientation2d.hpp`: a conservative separated-determinant filter, then error-free two-sum and FMA product expansions of the six original-coordinate products for uncertain signs. Fixed 12-double stack storage; represented chart coordinates zero or absolute value in [2^-200, 2^200], IEEE round-to-nearest, no fast-math/reassociation/contraction. Out-of-domain values explicitly reject. Exact sign is for the represented chart, not unrounded WGS84/projection coordinates, and not a general 3D intersection predicate. No geometry, epsilon, datum, IDs, or physical-role changes. Actual R125 regression exits nonzero with `civil footprint boundary backtracks`; repaired thin-strip control passes, as do the prior 24 negative civil controls, Craig Street controlled fixture and five dateline cases. Independent Python Fraction oracle (test only) evaluates 22,628 represented triples: 9,530 negative, 3,569 collinear, 9,529 positive; C++ tests all six permutations (135,768 checks/configuration) and four domain-rejection controls. Fresh GCC, Clang and nonrecovering ASan/UBSan 15/15 across renderer, terrain, support, civil and orientation. Nine source-only geometry commands, three unit commands, 5,382 persistent world records, release version, precision controls and synthetic locked npm recovery pass. Strict precision FAIL; full R126 web/strict test/browser/GPU/actor validation NOT RUN. Published R122 commit and successful Cloudflare build verified unchanged. No production performance or live gameplay acceptance claim. No new release commit, permanent asset, dependency or release change. No phase advancement.

[Complete R126 register](milestone-1-master-repair-register-r126.txt).


## R127 — enforced orientation execution contract

R127 reproduces an exact-sign contract violation under a non-nearest FP mode: R126 yields +1 instead of zero for two identical represented points under FE_TOWARDZERO. New `std::fegetround()` guard rejects all unsupported modes before orientation arithmetic and leaves caller mode unchanged. New regression fails R126, passes R127; all 15 native configurations PASS, 407,304 rational oracle checks with zero mismatches, 3 rounding-mode controls per orientation configuration. Source-only 9 geometry + 3 units, world 5382/5382, release consistency, precision negative controls and synthetic recovery PASS. Strict precision FAIL; full locked R127 web/strict test/browser/GPU/actor gates NOT RUN. No geometry, assets, dependencies, version or deployment changes. Exact R122 GitHub/Cloudflare baseline verified. [Current handoff](continuation-state.md).

[Complete R127 register](milestone-1-master-repair-register-r127.txt).


## R128 — bounded shared road corridor admission

R128 audits the exact R127 archive/tree and prior orientation/civil behavior; no new defect reproduced in that tested numerical scope. Within active Phase 1, replace isolated-strip-only admission with shared `validateGridFootprint` for finite explicit road corridors. `buildStrip` delegates to the same single-band path; private `stripConstruction.hpp` draft is only consumed by the single-strip and corridor constructors, and cannot be published before final admission. `corridor.hpp/.cpp` accept station-major WGS84 boundaries with explicit ellipsoid heights, ordered semantic bands, feature/source key and digest, role and bounded total IDs/triangles/edge/radius/sweep policy. Validate actual ECEF cross-band seams, all positive common-chart faces and the complete perimeter including terminal intermediate vertices. Owner divided-road policy requires equal opposing groups of >=2 supplied lanes per side, contiguous lane groups, one distinct median; reject interior sidewalks and missing/invalid lanes rather than widening or inventing source data. Direction ordering is independent of driving side. The archived Central American Boulevard fixture uses records w_375406276 and w_25981989 (both stored width 7 m), interpolated source centrelines and controlled derived 3.5 m lanes, 1.5 m sidewalks, 2 m ellipsoid height and visual-only median role, not surveyed widths/grades or real median classification. All 28 faces/24 vertices compared to independent ECEF oracle; 14 visible probes, 12 solid probes, 2 visual-only physical misses, 12 cross-band seam cells. Measured carriageway widths 7.0000021925–7.0000021960 m, derived median gap 3.3153906652–3.4874530119 m. Independent translated strip is individually admissible but rejected as an inconsistent corridor; 17 negative controls, undivided lane, exact terminal uint64 ID, five synthetic 3+3 dateline fixtures with reverse direction ordering PASS. All 18 GCC/Clang/nonrecovering ASan+UBSan configurations across renderer, terrain, support, civil, orientation and corridor PASS; 407304 orientation checks, 9 source-only geometry, 3 dependency-free unit, 5382 world records, release consistency, precision inventory controls and synthetic recovery PASS. Strict precision FAIL; locked web/typecheck/build, browser, GPU and actor acceptance NOT RUN. This is an experimental reference constructor, not real-world lane reconstruction or live browser repair. No source assets, lockfile, release or deployment changes. Cross-feature topology/closed rings, grade-separated junctions, actual source boundary acquisition, curb walls, traffic, role-aware persistence and actor contact remain open. No formal phase advancement.

[Complete R128 register](milestone-1-master-repair-register-r128.txt) · [Current handoff](continuation-state.md).


## R129 — anchored corridor source evidence

R129 adds bounded anchored station reconciliation and a reproducible legacy source-field census. Production evidence, cross-feature ownership and persistent native construction remain outstanding; current validation and closure criteria are in [R129 source readiness and admission contract](corridor-source-readiness.md) · [Complete R129 register](milestone-1-master-repair-register-r129.txt) · [Current handoff](continuation-state.md).


## R130 — retained native source recovery

R130 fixes source-audit input admission, recovers exact historical catalogue manifest bytes, and inventories 634 retained native road IDs. Full original PBF/catalogue access remains blocked; no surveyed corridor or live gameplay claim. See [R130 source recovery](retained-corridor-evidence.md) for source identity, manual dependencies, fresh tests and closure gates.


## R131 — retained evidence replay and release audit

R131 decision: replay the actual extractor rather than maintain a parallel Python width formula or accept a provenance label independently of numeric value. Global exact represented-value contract; mismatches explicitly reject, historical policy differences require review. No physical survey inference.


## R132 — shared native road metadata admission

R132 decision: centralize the actual producer metadata projection in roadRecordSemantics.mjs; compare explicit absence and value for each known metadata field in native catalogue construction, reader and retained audit. Preserve current extractor policy and field order; do not infer source truth from shared validation or rehashed bytes. No legacy production pack rewrite.


## R133 — canonical source admission and preservation

R133 reproduces R132 accepting rehashed NDJSON with conflicting duplicate bridge keys. Replace all schema-1 catalogue read boundaries with fatal UTF-8/canonical JSON and LF row admission; manifest, membership, overview/search and NDJSON all validated. Synthetic PBF round trips and malformed controls PASS; 634 retained roads and 97-pack census replay exactly. New 20-record source registry: 5 repository bytes verified, 15 blocked, no invented backup links. Fresh 21/21 native configurations, 407,304 orientation checks, 10 source-only geometry fixtures, manifest recovery, 14 Python audit methods, world 5,382/5,382 and release PASS. Strict precision FAIL; original-source bytes BLOCKED, locked app/browser/GPU/actor/owner NOT RUN. No permanent world/runtime/dependency/release changes or phase advancement.

[Audit](r133-catalogue-audit.md) · [Source registry and owner recovery policy](source-registry.md) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r133.txt).

## R134 — current source identity continuation

ADR R134: remove hash/reopen double reads, validate the exact consumed artifact bytes and require acyclic source provenance. Preserve schema-1 encoding and prior evidence. No new dependency.

[Audit](r134-source-identity-audit.md) · [Current handoff](continuation-state.md) · [Complete register](milestone-1-master-repair-register-r134.txt).


## R135 — spatial source membership

ADR R135: require spatial membership consistency in writer and read admission, retain historical grid/format and POI cardinality limitation. Avoid inferred geometry and location-specific IDs. See [audit and contracts](r135-spatial-membership-audit.md), [evidence](r135-spatial-membership-evidence.txt), [current handoff](continuation-state.md).


## R136 — represented native terrain axes

R136 replaces approximate inverse grid index with exact-node bracketing over represented coordinates. Reject collapsed axes rather than nudging or widening bounds; retain original samples and source geometry. No new dependency or schema.

[Audit](r136-terrain-axis-audit.md) · [Evidence](r136-terrain-axis-evidence.txt) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r136.txt).


## R137 — scoped continuation

Decision R137: enforce existing FE_TONEAREST execution contract at terrain and geodesy API boundaries and after datum callbacks. Reject rather than reset caller state; retain previous orientation and corridor guards. No silent fallback, no new data or dependency. [Audit](r137-terrain-rounding-audit.md) · [Evidence](r137-terrain-rounding-evidence.txt) · [Complete register](milestone-1-master-repair-register-r137.txt).


## R138 — scoped continuation

ADR R138: extend existing nearest-rounding guard to shared spatial owner and renderer entry; do not silently mutate caller FP state. Version diagnostic scene packet rather than silently changing legacy bytes: v1 implicit solid, v2 explicit role, no unknown-role fallback. Keep L2 transactional persistence separate.

[Audit](r138-spatial-role-audit.md) · [Evidence](r138-spatial-role-evidence.txt) · [Full register](milestone-1-master-repair-register-r138.txt).


## R139 — resident geometry and diagnostic frame shape

Decision: use revision-checked whole-chunk replacement and shared immutable index before optimizing incremental BVH; reject ambiguous operations, no mutation on failure. [Audit](r139-residency-audit.md) · [Evidence](r139-residency-evidence.txt) · [Full register](milestone-1-master-repair-register-r139.txt).


## R162 — staged engineering continuation

R162 engineering decision: consolidate native decoded payload storage growth in one reusable bounded vector helper. Reject speculative whole-extent allocation based solely on headers or expected identity; read complete records/blocks first, preserve exact formats and trust boundaries, keep geometry and publication separate. No dependency changes or new architecture phase.

[Audit](r162-stream-capacity-audit.md) · [Evidence](r162-stream-capacity-evidence.txt) · [Dependency delta](r162-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r162.txt).


## R163–R164 engineering continuation

R163/R164: use a lock-addressed payload spool and separate verified partial transfer from complete offline assembly; never change dependency resolution or weaken integrity. Networked collection remains distinct from offline archive admission. No app architecture change.

[R163 audit](r163-locked-payload-audit.md) · [R164 audit](r164-locked-transfer-audit.md) · [Exact inventory](r163-locked-payload-inventory.json) · [Evidence](r164-validation-evidence.txt) · [Complete register](milestone-1-master-repair-register-r164.txt).


## R165 cumulative engineering checkpoint

R165 fifth-round publication decision: preserve unchanged hosted locked build gate as full application validation where local package acquisition remains blocked. Do not treat scoped results or commit as live readiness. Rebind seven verified tarballs to exact version-only new lock without changing dependency graph.

[Release audit](r165-release-audit.md) · [Raw evidence](r165-validation-raw.txt) · [Complete register](milestone-1-master-repair-register-r165.txt).


## R166 — staged continuation (2026-12-10)

Adopt a single exact stream-end admission contract in native decoding instead of independent incomplete EOF predicates. This is a staged engineering decision, not a released version.

Evidence: [audit](r166-stream-end-audit.md), [validation](r166-validation-evidence.txt), [dependency delta](r166-dependency-delta.md), [repair register](milestone-1-master-repair-register-r166.txt), [continuation state](continuation-state.md).


## R167 — exception masks and checkpoint reconciliation

Preserve caller's exception mask and reject actual failure bits; preserve both parallel R166 candidates and reconcile documentation instead of last-writer replacement. One R166 receipt malformed persistence blob corrected from tree. No production commit until fifth-round gate. [Audit](r167-stream-mask-audit.md) · [Continuity](r167-continuity-audit.md).


## R168 — explicit invalid physical-state rejection

Do not allow nonfinite selection bounds to erase reach restrictions via JS NaN comparison. Validate shared scalar/triangle selection interval, and registry directional altitude before any spatial candidate. Preserve deliberate spawn unbounded query and existing valid geometry behavior. No new dependencies or engine replacement justified for this root cause. Native prior scope replayed; full pinned/physical release gates open. [R168 audit](r168-vertical-query-audit.md) · [Evidence](r168-validation-evidence.txt) · [Dependency delta](r168-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r168.txt) · [Map](generated-file-map.md).


## R169 — reject malformed physical-query operands at shared registry boundary

One pure admission module, no per-country fixes. Invalid queries throw before lookup; valid queries retain current physical result. Do not conflate malformed-input regression with owner acceptance or real geography. Keep version/changelog synchronized only at R170 authorized cumulative release. [R169 audit](r169-collision-query-audit.md) · [Evidence](r169-validation-evidence.txt) · [Dependency delta](r169-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r169.txt) · [Map](generated-file-map.md).


## R172 — shared analytic admission decision

Reuse common guards and preserve triangle authority; validate only used analytic fields and finite computed operands. No extra dependency, special Belize rule or automatic correction of malformed input. Keep index publication admission separate with explicit failure, bounded allocation and transactional preservation requirements. No milestone acceptance. [R172 audit](r172-analytic-surface-audit.md) · [Evidence](r172-validation-evidence.txt) · [Dependency delta](r172-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r172.txt).


## R173 — fail-closed detached index admission

Preserve existing staged construction transaction and chunk-bounds diagnostic. New pure validation and per-build reservation closure reject invalid/oversized input before publication; do not alter physical source geometry. Provisional caps require profiling and partitioning for legitimate large colliders, not geographic compression. No new dependency. R174 must address remaining ownership and coverage contracts and integration. [R173 audit](r173-index-admission-audit.md) · [Evidence](r173-validation-evidence.txt) · [Dependency delta](r173-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r173.txt).


## R174 — independent immutable physical snapshots

Use native structuredClone, recursive plain-data freezing, read-only lookup facade and a private WeakSet identity instead of mutable shared construction/index references. Authenticate before registry writes. Keep construction types mutable and published bundle/cell views read-only. Copy/freeze only during preparation, not each query; no new dependency or world asset change. Preserve R173's rejected-replacement assertions with the immediate pre-attempt identity. Clone overhead and whole-candidate integration remain open. R175 release must first resolve mixed-archive identity gaps and run exact-candidate gates. [R174 audit](r174-prepared-index-audit.md) · [Evidence](r174-validation-evidence.txt) · [Dependency delta](r174-dependency-delta.md) · [Complete register](milestone-1-master-repair-register-r174.txt).


## R175 — recover exact executable inputs before release

Reconcile historical archives by Git identity, not filename; restore exact terrain contracts rather than modifying working production algorithms to satisfy stale files. Authenticate all 1058 non-KB paths, retain 374 exact remote KB objects; separately check active path and metadata membership. Reuse all 105 exact locked payloads. Full geometry 218/218, native runners 6/6 and Python 18 PASS; final eight release identity files only. No dependency substitution, geometry or permanent world change. Treat strict precision FAIL/BLOCKED and owner acceptance separately from ordinary engineering release validation. [R175 audit](r175-release-audit.md) · [Evidence](r175-validation-evidence.txt) · [Complete register](milestone-1-master-repair-register-r175.txt).
