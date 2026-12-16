# 10-99 — persistent 1:1 Earth and Moon

## Development access

[R239 canal edge and movement audit](10-99/knowledge/project_engineering_reference/artifacts/r239-audit.md) · [Current repair register](10-99/knowledge/project_engineering_reference/artifacts/milestone-1-master-repair-register-r239.txt)

[R223 terrain and door release](10-99/knowledge/project_engineering_reference/artifacts/r223-release-audit.md) · [Current R223 repair register](10-99/knowledge/project_engineering_reference/artifacts/milestone-1-master-repair-register-r223.txt)

[R220 cumulative architecture admission audit](10-99/knowledge/project_engineering_reference/artifacts/r220-release-audit.md) · [Historical R220 repair register](10-99/knowledge/project_engineering_reference/artifacts/milestone-1-master-repair-register-r220.txt)

[R217 cumulative packet admission audit](10-99/knowledge/project_engineering_reference/artifacts/r217-release-audit.md) · [Historical R217 repair register](10-99/knowledge/project_engineering_reference/artifacts/milestone-1-master-repair-register-r217.txt)

[R214 cumulative streaming audit](10-99/knowledge/project_engineering_reference/artifacts/r214-release-audit.md) · [Historical R214 repair register](10-99/knowledge/project_engineering_reference/artifacts/milestone-1-master-repair-register-r214.txt)

[R211 entry and streaming audit](10-99/knowledge/project_engineering_reference/artifacts/r211-release-audit.md) · [Historical R211 register](10-99/knowledge/project_engineering_reference/artifacts/milestone-1-master-repair-register-r211.txt)

[R208 engineering audit](10-99/knowledge/project_engineering_reference/artifacts/r208-release-audit.md) · [Full repair register](10-99/knowledge/project_engineering_reference/artifacts/milestone-1-master-repair-register-r208.txt)

**Engineering release:** v0.1.164-alpha (source checkpoint; [live release manifest](https://10-99.10-99.workers.dev/release.json) identifies the actually deployed version).

[Play 10-99](https://10-99.10-99.workers.dev/) · [Authoritative engineering source](https://github.com/vibecodetech/10-99/tree/engineering/smoke-remediation) · [Engineering knowledge base](https://github.com/vibecodetech/10-99/tree/engineering/smoke-remediation/10-99/knowledge/project_engineering_reference) · [Release history](https://github.com/vibecodetech/10-99/blob/engineering/smoke-remediation/CHANGELOG.md)

10-99 is an experimental persistent 1:1 Earth and Moon open-world simulation, initially focused on Belize. Native engine migration and physical-world acceptance remain incomplete. The default branch is a publication snapshot; the engineering branch is the sole development and automatic deployment authority.

**Current engineering state:** [Canonical continuation handoff](10-99/knowledge/project_engineering_reference/artifacts/continuation-state.md) is the single current checkpoint and release-cycle authority. It distinguishes the published release, staged candidate, validation, source authority and next-task order. Earlier dated evidence is historical, not fresh acceptance.

**Current direction:** native C++20 binary64 engine; CPU reference renderer implemented experimentally. Vulkan FP64 compute is the preferred acceleration candidate, not validated hardware. The existing browser game remains a noncompliant legacy reference while migration proceeds. No native playable build is available yet. No permanent lower-precision exception approved.

Read the [canonical engineering hub](10-99/knowledge/project_engineering_reference/README.md), [owner-approved seven-phase roadmap](10-99/knowledge/project_engineering_reference/artifacts/physical-world-roadmap.md), [native renderer decision](10-99/knowledge/project_engineering_reference/artifacts/native-renderer64.md), [precision audit](10-99/knowledge/project_engineering_reference/artifacts/numeric-precision-audit.md) and [documentation applicability index](10-99/knowledge/project_engineering_reference/artifacts/documentation-applicability.md).

## Native reference engineering validation (not gameplay)

Requires Python 3 and C++20 GCC or Clang. Run `python scripts/testRenderer64.py`; repeat with `CXX=clang++` and `--sanitize` where supported. The executable consumes binary64 scene packets and writes binary64 depth/RGB/IDs. No native desktop window or GPU backend is implemented. New NARE v3 terrain storage is described in [native terrain](10-99/knowledge/project_engineering_reference/artifacts/native-terrain64.md). Original legacy terrain files remain unchanged.

## Run the legacy browser build locally

Use the repository-pinned Node version and exact lockfile: `npm ci --no-audit --no-fund`, `npm run dev`. Validate via `npm run validate`; strict precision audit `python scripts/auditNumericPrecision.py --output <directory> --strict` currently fails because migration is incomplete. A passing web build is not 64-bit acceptance.

## Canonical development deployment

Canonical repository `vibecodetech/10-99`; engineering branch `engineering/smoke-remediation` is not production main. Cloudflare builds the legacy web game from the engineering branch for the single [canonical development URL](https://10-99.10-99.workers.dev/). Branch previews and version URLs are disabled; consult the [current handoff](10-99/knowledge/project_engineering_reference/artifacts/continuation-state.md) for exact deployment and acceptance status; GitLab is backup only. Native distribution remains planned. Accumulate two uncommitted rounds; audit and publish on the third round when applicable release gates pass, or on an explicitly authorized earlier commit. Update the [overall](CHANGELOG.md), [backend](CHANGELOG_BACKEND.md) and [player-visible](CHANGELOG_FRONTEND.md) changelogs together; no production promotion by default. See [Cloudflare operations](docs/cloudflare-pages.md), [legacy smoke](docs/browser-smoke.md), [release operations](10-99/knowledge/project_engineering_reference/artifacts/operations.md).
