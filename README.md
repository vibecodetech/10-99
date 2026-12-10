# 10-99 — persistent 1:1 Earth and Moon

**Current engineering state:** [Canonical continuation handoff](.aistudio/knowledge/project_engineering_reference/artifacts/continuation-state.md) is the single current checkpoint and release-cycle authority. It distinguishes the published release, staged candidate, validation, source authority and next-task order. Earlier dated evidence is historical, not fresh acceptance.

**Current direction:** native C++20 binary64 engine; CPU reference renderer implemented experimentally. Vulkan FP64 compute is the preferred acceleration candidate, not validated hardware. The existing browser game remains a noncompliant legacy reference while migration proceeds. No native playable build is available yet. No permanent lower-precision exception approved.

Read the [canonical engineering hub](.aistudio/knowledge/project_engineering_reference/README.md), [owner-approved seven-phase roadmap](.aistudio/knowledge/project_engineering_reference/artifacts/physical-world-roadmap.md), [native renderer decision](.aistudio/knowledge/project_engineering_reference/artifacts/native-renderer64.md), [precision audit](.aistudio/knowledge/project_engineering_reference/artifacts/numeric-precision-audit.md) and [documentation applicability index](.aistudio/knowledge/project_engineering_reference/artifacts/documentation-applicability.md).

## Native reference engineering validation (not gameplay)

Requires Python 3 and C++20 GCC or Clang. Run `python scripts/testRenderer64.py`; repeat with `CXX=clang++` and `--sanitize` where supported. The executable consumes binary64 scene packets and writes binary64 depth/RGB/IDs. No native desktop window or GPU backend is implemented. New NARE v3 terrain storage is described in [native terrain](.aistudio/knowledge/project_engineering_reference/artifacts/native-terrain64.md). Original legacy terrain files remain unchanged.

## Run the legacy browser build locally

Use the repository-pinned Node version and exact lockfile: `npm ci --no-audit --no-fund`, `npm run dev`. Validate via `npm run validate`; strict precision audit `python scripts/auditNumericPrecision.py --output <directory> --strict` currently fails because migration is incomplete. A passing web build is not 64-bit acceptance.

## Release and preview

Canonical repository `vibecodetech/10-99`; engineering branch `engineering/smoke-remediation` is not production main. Cloudflare builds the legacy engineering preview; GitLab is backup only. Native distribution remains planned. Accumulate five completed, validated uncommitted rounds; audit and publish on the sixth round when release gates pass, or on an explicitly authorized earlier commit. Update the [overall](CHANGELOG.md), [backend](CHANGELOG_BACKEND.md) and [player-visible](CHANGELOG_FRONTEND.md) changelogs together; no production promotion by default. See [Cloudflare operations](docs/cloudflare-pages.md), [legacy smoke](docs/browser-smoke.md), [release operations](.aistudio/knowledge/project_engineering_reference/artifacts/operations.md).
