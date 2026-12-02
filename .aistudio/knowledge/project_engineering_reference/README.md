# 10-99 — Permanent engineering knowledge base

## Active execution policy — GitHub direct to Cloudflare; GitLab independent mirror (2026-11-30)

Owner directed Cloudflare builds directly from GitHub vibecodetech/10-99. Existing Worker 10-99 git_repository provider github and automatic engineering preview engineering/smoke-remediation independently verified via Cloudflare API. Build npm run build:pages; preview npx wrangler preview; production main command npx wrangler versions upload --assets ./dist --name 10-99 (upload-only, no promotion); existing production deployment preserved at cutover. GitLab 10-99-group/10-99 project 89599650 is a backup mirror only; its lag does not gate GitHub commits or direct Cloudflare builds. Verify current GitHub HEAD, prior exact Cloudflare validation and no concurrent writer before writing with expected-head non-force guard. On a failed build, repair root cause without weakening assertions; do not stack unvalidated gameplay revisions. No GitHub Actions, GitLab CI, independent GitLab writes, force pushes or main/production promotion. Automatic push-trigger behavior remains to be verified on next commit. Source reconciliation history below is retained, but earlier GitLab-trigger and mirror-parity prerequisites are superseded. All owner and physical acceptance gates remain.

## Historical source reconciliation policy — superseded deployment routing (2026-11-30)

Owner authorized both repositories public and GitHub vibecodetech/10-99 as sole engineering writer; GitLab 10-99-group/10-99 (89599650) is native pull mirror for engineering/smoke-remediation. Original histories reconciled at 4dcdca598ff8a3c6e5f4766ca6a6d23033004317, exact v0.1.93 tree 0ca9b4f5c32f1c03ba190a56664c43b0aa62af0c. Both heads independently equal at baseline; Cloudflare build c6888cdb-4e3b-42db-a4f7-2b8994c23060 success, 88/88 geometry, 5382 world records, 0 failures, preview https://7518c48c-10-99.10-99.workers.dev. Owner UI showed Disable actions selected; Actions administration endpoint unavailable to connector. Owner confirmed temporary push removed; permanent pull enabled, overwrite=false, trigger pipelines=false verified via GitLab. No GitHub Actions or GitLab CI execution. Cloudflare exclusive build/test/deploy authority via existing GitLab preview integration. Before each write verify exact source parity, prior Cloudflare result and no concurrent writer; use GitHub non-force expected-head ref update. Verify GitLab pull and exact Cloudflare SHA. No independent GitLab commits, force pushes, billing/credential changes or production promotion. Both main branches untouched and separately divergent. Historical instructions below are provenance only where conflicting; all game and owner acceptance gates remain in force.

## Historical execution policy — Cloudflare only (2026-11-29; repository authority superseded)

Owner directed Cloudflare-only development execution. GitLab project 89599650 remains the private source repository, knowledge and defect tracker, not a CI runner. All future engineering builds, validation and deployment evidence must come from Cloudflare. Branch pushes trigger Workers Previews; protected main remains production, do not promote without applicable acceptance. Never launch, retry or depend on GitLab pipelines, or access GitHub. Historical GitLab CI definitions and evidence remain retained for provenance and possible migration; the engineering branch workflow rejects pipeline creation. Project-wide CI/CD toggle is still enabled at inspection and requires owner UI action (Settings > General > Visibility, project features, permissions > Repository > CI/CD off); the connector cannot edit project settings. No merge or production changes.

Exact prior candidate 1dc57e12f97b198323eb2ecc01438c88e8844bf5 v0.1.40-alpha: Cloudflare build e43dac79-648d-40cf-8568-6b537ec97248 succeeded, 51/51 geometry and release preflight PASS, preview https://cd28e070-10-99.10-99.workers.dev. GitLab pipeline 3128520677 (cd582c97) had eight ci_quota_exceeded jobs, none started. These are infrastructure failures, not source test failures. Cloudflare npm run build:pages retains typecheck, unit, world, geometry, build and release preflight. Migration byte-audit, knowledge generation, browser smoke and handoff migration to Cloudflare remain outstanding; do not claim those gates passed or remove their acceptance requirements. Retain all ten stages and 15 Stage 1 milestones, all defect records, draft MR !1, issue #13/#14; production v0.1.36 unchanged. Cloudflare Browser Run compatibility and costs not verified. No billing changes or credentials. This policy supersedes conflicting historical execution instructions below.

**Canonical unrestricted reference.** The short ChatGPT project instructions are an entry point; the full engineering constitution and detailed living encyclopedia reside here. Source snapshot [14d2871](https://github.com/vibecodetech/10-99/commit/14d287150e1a1f831e7986be0b46c70c928c9fed) before this expansion. 114 scoped source/test/tool files retrieved and verified against Git blob identities, 358 lexical import candidates, 328 named export candidates, 31,309 physical lines and 15 physical-LOC review candidates. 253 tracked blobs catalogued at that snapshot. Documentation status: expanded / partial semantic verification; no gameplay acceptance is claimed.

## GitLab migration — 2026-11-28

Historical migration repository: [10-99-group/10-99](https://gitlab.com/10-99-group/10-99), protected `main`. Imported v0.1.33-alpha at `c31c79408fb3aa932f2a5ab765d87886aa620478` (418 source files plus two bootstrap files). GitLab CI entry: [`.gitlab-ci.yml`](../../../.gitlab-ci.yml); modular jobs in `.gitlab/ci/`. Historical GitHub links and workflows are retained as provenance only and must not be accessed or executed. See [operations](artifacts/operations.md) for migration/validation state.

## Navigate the encyclopedia

| Topic | Document |
|---|---|
| Unrestricted master instructions and engineering constitution | [governance.md](artifacts/governance.md) |
| Dump truck physics and road engineering | [dump-truck.md](artifacts/dump-truck.md) |
| Full 118-item recording audit register | [recording-audit-register.md](artifacts/recording-audit-register.md) |
| Planetary continuity, flight audit and acceptance | [planetary-continuity.md](artifacts/planetary-continuity.md) |
| Current architecture, system ownership and runtime sequences | [architecture.md](artifacts/architecture.md) |
| Gameplay mechanics and controls | [gameplay.md](artifacts/gameplay.md) |
| Geography, source provenance and reconstruction | [world-reconstruction.md](artifacts/world-reconstruction.md) |
| Owner architectural and civil reference standard | [architectural-reference-standard.md](artifacts/architectural-reference-standard.md) |
| Unified world construction contracts | [unified-construction.md](artifacts/unified-construction.md) |
| Geodesy, movement and collision contracts | [geodesy-physics.md](artifacts/geodesy-physics.md) |
| Stage 1 dimensional milestones | [stage-1-dimensional-milestones.md](artifacts/stage-1-dimensional-milestones.md) |
| Actual local data models, storage, ERD and residency | [persistence.md](artifacts/persistence.md) |
| Future backend, networking and security (planned) | [backend.md](artifacts/backend.md) |
| Full scoped file/import/export snapshot and graphs | [source-inventory.md](artifacts/source-inventory.md) |
| Machine-readable snapshot | [source-inventory.json](artifacts/source-inventory.json) |
| Full tracked-file catalog | [repository-catalog.md](artifacts/repository-catalog.md) |
| Historical core dependency map | [core-dependencies.md](artifacts/core-dependencies.md) |
| No-god-file and code quality register | [quality-register.md](artifacts/quality-register.md) |
| Tests, defects and acceptance | [validation.md](artifacts/validation.md) |
| Continuous development and gameplay smoke loop | [continuous-repair-loop.md](artifacts/continuous-repair-loop.md) |
| Release, hourly reporting and performance | [operations.md](artifacts/operations.md) |
| Decision register and documentation changelog | [decision-log.md](artifacts/decision-log.md) |
| Knowledge, mechanic, ADR, API and evidence templates | [templates.md](artifacts/templates.md) |
| Existing remediation history | [Audit status](../audit_remediation/artifacts/status.md) · [Plan](../remediation-plan.md) · [Historical status](../remediation-status.md) |
| Existing reconstruction | [Belize City research](../belize_city_reference_reconstruction/artifacts/research.md) · [Road ownership](../road-ownership.md) |
| Existing operations | [Browser smoke](../../../docs/browser-smoke.md) · [Cloudflare](../../../docs/cloudflare-pages.md) |

## Navigation and continuity

Read [governance](artifacts/governance.md) before changes; choose the relevant subsystem map and mechanic/specification. Cross-link exact source paths, symbols, consumers, tests, contracts, decisions and evidence. Use [templates](artifacts/templates.md) for new records. Preserve existing knowledge and raw sources; update current records rather than duplicating. Status labels: Implemented, Partially Implemented, Planned, Experimental, Deprecated, Not Verified. Test outcomes separate. Source and verified evidence outrank assertions in documentation. Future backend diagrams are proposals, not implementation.

## Automated regeneration

The [generator](../../../scripts/generateKnowledgeMap.mjs) and [GitLab workflow](../../../.gitlab/ci/knowledge.yml) regenerate static module maps after branch pushes. Previous CI failed because TypeScript 7 no longer exposed the expected JS compiler API. The workflow now installs a pinned compatible TypeScript 5.9.3 parser in a separate temp directory; the application compiler and lockfile remain unchanged. First corrected run must be verified. Generated artifact is scoped to exact run revision, not automatically committed. Review and persist appropriate maps; source snapshot remains a durable reference.

Local example (POSIX shell):
```sh
npm ci --no-audit --no-fund
PARSER_DIR="$(mktemp -d)"
npm install --prefix "$PARSER_DIR" --no-save --ignore-scripts --no-audit --no-fund typescript@5.9.3
KNOWLEDGE_TYPESCRIPT_MODULE="$PARSER_DIR/node_modules/typescript/lib/typescript.js" node scripts/generateKnowledgeMap.mjs
```
Windows: set the same environment variable to the absolute parser lib/typescript.js path before running node. The output artifacts/generated-file-map.md is generated, not yet tracked by this expansion. The isolated parser is exact-version pinned, but not part of the game lockfile; separate tooling integrity lock is an open improvement.

The static map is not a full semantic call/event/data-ownership graph. Python/CSS inventory and semantic resolution, full member signatures and direct test coverage, source-wide header/comment remediation, god-file decomposition and actual hardware performance remain open. No timer activation, gameplay implementation or owner acceptance is implied. Use [quality register](artifacts/quality-register.md), [validation](artifacts/validation.md) and [operations](artifacts/operations.md) to track closure.

## Uncommitted consolidated repair batch — 2026-12-01

See [consolidated repair working record](artifacts/consolidated-repair-working.md), [local validation evidence](artifacts/uncommitted-repair-validation.json), [actual priority source inventory](artifacts/uncommitted-priority-source-audit.json), and [generated static map](artifacts/generated-file-map.md). Owner authorized the cumulative local checkpoint and subsequently requested v0.1.117-alpha for play. The exact repair commit is `252e7cf0e193c2275a53c621f22d8a616f42e45a`; the candidate release identity follows it. Remote transfer and Cloudflare gates are not yet verified. Subsequent repair cycles remain uncommitted until separately authorized. No production promotion or owner acceptance.
