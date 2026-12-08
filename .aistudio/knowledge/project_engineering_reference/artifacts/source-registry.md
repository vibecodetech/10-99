# R133 — Source recovery and preservation registry

**Current checkpoint:** [R144 continuation state](continuation-state.md) controls current status, open gates, source authority and next-task order. Earlier dated evidence is historical; do not treat prior validation as fresh R144 evidence.

## R144 — scoped update

R143/R144 pin catalogue admission expectations; no source acquisition, source identity or registry count change. Original PBF/catalogue/DEM recovery remains open. No raw-byte substitution or new geographic claims.

[Audit](r144-commit-audit.md) · [Evidence](r144-validation-evidence.txt) · [Full register](milestone-1-master-repair-register-r144.txt) · [Affected dependency delta](r144-dependency-delta.md).

## R142 — scoped update

Three geographical outputs match R141; original raw authorization remains blocked. [Audit](r142-release-audit.md) · [Evidence](r142-release-evidence.txt).

## R141 — current scoped update

Source registry unchanged (5 verified, 15 blocked). R141 persistent asset byte identity is a separate requirement from source-registry authenticity; do not conflate the two. [Audit and tests](r141-asset-admission-audit.md).

**Status: Partially Implemented.** [Machine-readable registry](source-registry.json) · [Read-only audit](../../../../scripts/narco/auditSourceRegistry.py) · [Tests](../../../../tests/native/test_source_registry.py) · [R133 audit](r133-catalogue-audit.md) · [Current continuation](continuation-state.md).

## Owner-directed recovery order and preservation policy

1. GitHub `vibecodetech/10-99` is primary engineering authority. Look for original archive bytes, pinned release assets or LFS, exact hashes, and recovery instructions before requesting assistance.
2. Search 10-99 Project Sources, then ChatGPT Library, distinguishing a visible record from raw-byte authorization. Preserve project-provided original data when rights allow.
3. Recover from the original provider only when the exact acquisition can be authenticated, or register a new version explicitly. Never substitute a newer extract under an old digest. An inaccessible decoder can be rebuilt, but inaccessible original bytes cannot be reconstructed from a checksum.
4. Owner assistance last: place any genuine download request at the end of the report in bold uppercase, with a verified direct download link. If no verified link exists, report the access blocker and do not request an impossible download.
5. Preserve permitted original bytes and derived data in project-controlled durable storage, preferably GitHub; for size limits or license constraints, use approved durable storage with GitHub as authoritative manifest/recovery index. Review source licensing and attribution before redistributing. Do not commit credentials, private material or unauthorized raw datasets. L1/L2 preservation never depends on runtime cache. Explicit Commit gate applies to GitHub changes.

## Registry contract

`source-registry.json` schema 1 records stable identity, filename, type, provider, acquisition date (null when unknown), byte count, SHA-256, identity basis, access state, pinned GitHub location or null, known recovery locations, rights review status, source relationships and linked actual repository paths. Identity basis distinguishes locally verified repository bytes, historical manifest claims, listed size only, and unknown. Access states are separate: `repository-bytes`, `blocked`, `not-verified`. A blocked entry cannot declare a verified repository path or backup URL. The audit validates exact local byte identities, path containment/no symlink, pinned project URL syntax, related file existence and source reference IDs. It does not perform remote HTTP reachability checks or assert ownership/rights. Unknowns must remain explicit; no automatic download or mutation.

Initial R133 priority inventory: **20 records, 5 repository byte identities verified against recovered R130 source, 15 blocked** (original PBF, catalogue archive, 10 expected catalogue members, three historical height archives). Pinned links record prior publication location for exact matching repository bytes, not a new independent network probe of each link. The registry is not exhaustive Earth source coverage. Raw original catalogue and PBF were previously located in Library but failed authorized materialization repeatedly. Last Project Sources lookup did not expose them to this session. No verified direct download of the exact original historical archive exists in the reviewed evidence. Do not ask the owner to re-download it without such a link. [Prior recovery evidence](retained-corridor-evidence.md) and [source readiness](corridor-source-readiness.md) remain authoritative for known gaps.

Run `python scripts/narco/auditSourceRegistry.py` and `python -m unittest discover -s tests/native -p test_source_registry.py`. Registry checks PASS do not mean all sources are available. Before physical admission, independently verify each original and extracted table against its expected digest, qualify actual boundary/datum/uncertainty, and persist source provenance. New acquisitions must extend the registry; add verified backup location once published, not before.

## R134 — current source identity continuation

Registry now enforces an acyclic provenance graph; 20 records replay unchanged. Fresh GitHub blob verification for all five local verified entries matches the pinned R130 identities. Fifteen blocked entries remain. Graph consistency does not certify authenticity.

[Audit](r134-source-identity-audit.md) · [Current handoff](continuation-state.md) · [Complete register](milestone-1-master-repair-register-r134.txt).


## R135 — spatial source membership

R135 registry replay is byte-identical; two original raw files still deny materialization. No new source backup or identity claims. See [audit and contracts](r135-spatial-membership-audit.md), [evidence](r135-spatial-membership-evidence.txt), [current handoff](continuation-state.md).


## R136 — represented native terrain axes

R136 rechecked Project Sources (20 accessible entries, no original PBF/catalogue filenames) and Library raw materialization (both denied); the 20-record registry output is byte-identical to R135. No new verified direct original download link.

[Audit](r136-terrain-axis-audit.md) · [Evidence](r136-terrain-axis-evidence.txt) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r136.txt).


## R137 — scoped continuation

20 records unchanged: 5 verified repository-backed, 15 blocked. Raw materialization denied for original PBF/catalogue again. No verified direct original download link. [Audit](r137-terrain-rounding-audit.md) · [Evidence](r137-terrain-rounding-evidence.txt) · [Complete register](milestone-1-master-repair-register-r137.txt).


## R138 — scoped continuation

R138 registry output byte-identical to R137 (5 verified repository resources; 15 blocked). Original raw bytes remain inaccessible. No invented link or backup.

[Audit](r138-spatial-role-audit.md) · [Evidence](r138-spatial-role-evidence.txt) · [Full register](milestone-1-master-repair-register-r138.txt).


## R139 — resident geometry and diagnostic frame shape

Fresh exact registry replay unchanged; original PBF/catalogue raw authorization denied, no new backup or owner download. [Audit](r139-residency-audit.md) · [Evidence](r139-residency-evidence.txt) · [Full register](milestone-1-master-repair-register-r139.txt).
