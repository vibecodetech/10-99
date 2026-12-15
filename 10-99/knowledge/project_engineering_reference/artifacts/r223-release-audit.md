# R223 · 0.1.156-alpha · 15 December 2026

[Hub](../README.md) · [Continuation](continuation-state.md) · [Quality](quality-register.md) · [Operations](operations.md) · [Roadmap](physical-world-roadmap.md) · [Register](milestone-1-master-repair-register-r223.txt) · [Evidence](r223-validation-evidence.txt)

## Decision and traceability

Publish both validated stages together on engineering/smoke-remediation. The [R220 parent](https://github.com/vibecodetech/10-99/commit/7ed38b8341b5d991730eb37937e0c6724b36c51e) is the rollback point. Revert the complete release together if necessary to keep the loader, cache keys and packets compatible. Preserve immutable previous data.

- [R221 ownership decision](r221-door-audit.md) · [Code and tests](r221-map.md) · [Evidence](r221-validation-evidence.txt). Reject conflicting leaves before attachment and scope saved poses by owner through eviction.
- [R222 terrain decision](r222-terrain-audit.md) · [Code and tests](r222-map.md) · [Evidence](r222-validation-evidence.txt) · [Transects](r222-transects.json) · [CPU comparison](r222-shoreline.png). Resolve coastline ownership, subdivide mixed triangles and share local geometry with dry collision. Keep packet v2 invalidation with the five rebuilt packets.
- [Construction](unified-construction.md) · [Reconstruction](world-reconstruction.md). Existing directed coastline evidence is local. The mesh algorithm applies globally. Do not extrapolate the observed residuals to other source coverage.

## Release map

[GAME_VERSION](../../../../src/releaseVersion.ts) retains ten physical lines and unchanged imports and consumers in the [static map](generated-file-map.md). It feeds the HUD and residency signatures. [Preflight](../../../../scripts/validateReleaseVersion.mjs) checks [package](../../../../package.json), [lock](../../../../package-lock.json), [title notes](../../../../src/releaseNotes.json), [overall](../../../../CHANGELOG.md), [engine](../../../../CHANGELOG_BACKEND.md) and [player](../../../../CHANGELOG_FRONTEND.md) histories. No new runtime dependency.

## Acceptance still open

Match the pushed SHA to hosted validation and the active Worker. At Barrack Road and Marine Parade traverse both directions, compare water and road contact with support probes, cross a detail boundary and record patch time and frame stalls. Check narrow channels and door state after eviction. Keep visual approval open until player evidence exists. Local WebGL 2 was unavailable.
