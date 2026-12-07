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
