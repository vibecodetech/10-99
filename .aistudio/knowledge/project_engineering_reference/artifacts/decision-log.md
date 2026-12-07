# Architecture decisions and documentation changelog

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
