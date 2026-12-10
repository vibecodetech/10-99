# R146 — bounded catalogue admission re-audit
Status: Partially Implemented, uncommitted; full integration BLOCKED. Parent R144 `eb672707cdfa2aefc30fe6224df9a17bf7758a4f`, R145 scoped continuation. Date 2026-12-09.

## Evidence and root cause
R145 ZIP independently extracted; 17/17 original checksums PASS. Fresh canonical JSON, pinned identity and path-admission suites PASS. Exact GitHub branch head remains R144, package 0.1.132-alpha. GitHub push workflow run query returns empty (not PASS); previous R145 archived R144 Cloudflare hosted success is historical evidence. Full source recovery: Git DNS unavailable; R142 Library project copy raw materialization denied; duplicate personal Library copy reported a path but file absent locally. No full checkout or lock install. No new deployment.

R145 readVerifiedArtifact calls readFileSync(fd) before comparing actual length; oversized substituted files can allocate and read unnecessary bytes. A 16 MiB fixture with a 7-byte expected length instrumented actual descriptor reads; R145 FAIL (2 read calls, expected zero). R146 adds opened-descriptor fstat extent admission to both entry points and bounds synchronous reads to the authorized extent plus one EOF probe. Concurrent growth, shrinkage, wrong digest, valid exact/empty data and lazy admission tested. Async stream still hashes exact consumed bytes and rejects excess before yielding; not a hostile ancestor race guarantee. No changes to permanent source/world assets or dependencies. Scope is shared catalogue readers, not unrelated archive paths or gameplay.

## Re-audit
`node tests/catalogue-json.mjs` passes all four suites with Node 22.16.0. Seven `.mjs` syntax checks pass. R146 patch independently applied to fresh R145 extraction and tests rerun PASS. Standalone changelog proposal is separate from the offline repair; see [contract](r146-title-changelog-contract.md). Full app typecheck/unit/world/geometry/build/native matrix/national PBF/actual game tests NOT RUN. Strict precision and physical-world gates remain open. Do not count R145/R146 as completed integration-validated rounds. No GitHub write, version change or publication.

## Affected dependencies
- `scripts/narco/catalogueArtifactBytes.mjs` -> `node:fs/path/crypto`, `sourceArchiveSnapshot.mjs`; consumers `catalogueJson.mjs`, `validateNativeSourceCatalogue.mjs` and regression tests. New fstat size gate and bounded sync IO; shared digest contract unchanged.
- `tests/catalogue-bounded-admission.mjs` -> `catalogueArtifactBytes.mjs`, Node fs/assert/crypto/os/path; consumed by `tests/catalogue-json.mjs` -> registered `scripts/validateGeometry.mjs` suite. No additional dependencies.
- Full static/runtime graph regeneration BLOCKED; no fabricated graph.

[Previous R145 audit](r145-path-admission-audit.md) · [R145 release cadence](r145-release-cadence.md) · [R146 ledger](r146-release-ledger.md) · [Evidence](r146-validation-evidence.txt) · [Source registry](source-registry.md) · [Governance](governance.md) · [Roadmap](physical-world-roadmap.md) · [Hub](../README.md).
