# Architecture decisions and documentation changelog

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
