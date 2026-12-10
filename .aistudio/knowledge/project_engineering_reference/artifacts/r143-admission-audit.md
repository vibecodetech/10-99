# R143 — pinned catalogue admission identity

Status: **Partially Implemented / uncommitted focused candidate**, 2026-12-08 America/Belize. Baseline: R142, v0.1.131-alpha, commit `3e3929d0d98f4f82f9a8e50335a41e182a41e7f7`. Exact remote package version and branch verified. Cloudflare engineering preview build `300ff00b-26bc-4f44-9c9b-d34838c03f2a` succeeded for that SHA at `2026-12-08T22:30:32.186Z`; hosted release JSON and gameplay not verified. No production promotion.

## Scope and defect

The R134 same-consumed-byte verifier still dereferences caller metadata after each asynchronous yield. On a 140,000-byte fixture, replace the expected SHA-256 after the first block; baseline incorrectly completes without throwing. The baseline regression exits 1 with `Missing expected rejection`. The public lazy NDJSON facade also defers capture until iteration. No evidence that a real national catalogue was corrupted; the actual published validator has locally owned manifest objects, so production exploitability is not established.

## Repair and contracts

- [`catalogueArtifactBytes.mjs`](../../../../scripts/narco/catalogueArtifactBytes.mjs): replace mutable expectation reads with a single detached path, extent and digest captured at invocation. The private iterator checks only that expectation. Synchronous reader shares admission policy. No external dependencies or geographical substitutions.
- [`catalogueJson.mjs`](../../../../scripts/narco/catalogueJson.mjs): pin identity and diagnostic label before returning lazy rows. Row data stays provisional until the verified stream exhausts; early iteration cancellation is not authentication.
- [`catalogue-admission-identity.mjs`](../../../../tests/catalogue-admission-identity.mjs): four substitution rejection controls and two valid pinned identity controls; temporary fixtures only.
- [`catalogue-json.mjs`](../../../../tests/catalogue-json.mjs): invokes new test through the existing registered [`validateGeometry.mjs`](../../../../scripts/validateGeometry.mjs) entry point. Existing canonical JSON tests retained.

The exported functions now validate metadata synchronously before returning an async iterator. Existing inspected consumers use `for await` or an async collection function; full consumer inventory and full PBF integration must still be verified. This repair does not establish multi-file atomicity, immutable disk paths, signed manifest trust, bounded maximum row size, or live physical-world geometry.

## Evidence

Exact recovered Git blobs before changes: `catalogueArtifactBytes.mjs` 9563171e7ad892f4a76fe204a64e8e13d039f247; `catalogueJson.mjs` bd966269312fc6a68a29d06521ee7f0576a1f4af; `sourceArchiveSnapshot.mjs` c7efa5d1cf18e528dd7654f0f14332b3813208d9; `tests/catalogue-json.mjs` d3376aea84dbb2323d00aa776f9b4d405f8f9a20. Verified via git hash-object. Node v22.16.0. New failing baseline and passing repaired logs are included in the continuation package, not yet in GitHub.

- Focused regression and existing canonical catalogue suite: PASS.
- Syntax checks of four changed/new modules: PASS.
- Full source tree reproduction, native 21-config matrix, all 210 geometry regressions, full typecheck/build, national original source replay, actual runtime and GPU: NOT RUN in R143.
- Direct Git clone/ls-remote: DNS failure. Authenticated GitHub read: PASS. Cloudflare exact R142 build: SUCCESS. Monitor direct lookup: tool 404; no duplicate or changes.

## Continuity and remaining gates

Read [R142 full register](milestone-1-master-repair-register-r142.txt), [R142 audit](r142-release-audit.md), [R134 audit](r134-source-identity-audit.md), [source registry](source-registry.md), [physical world roadmap](physical-world-roadmap.md), [continuation state](continuation-state.md), [validation](validation.md), [governance](governance.md), [decision log](decision-log.md), and [knowledge hub](../README.md). Existing 139 requirements/118 aliases are unchanged; no closure, no new milestone credit. Formal 0/139; historical partial 8/139. The existing strict precision failure, source recovery, 5,608/411 raw-source conflict census and production native integration remain open. No changes to permanent assets or playable mechanics. Full source/dependency inventory regeneration and canonical index/register/changelog updates remain required before publication. No new GitHub commit under the explicit commit gate. No phase advancement.

Next gate: reconstruct exact R142 full tree and locked dependencies, integrate patch, rerun all applicable suites, then resume qualified physical reconstruction and source recovery only after successful re-audit. ETA unavailable.
