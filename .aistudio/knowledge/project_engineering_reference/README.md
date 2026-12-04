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
| Current R64 static source map (uncommitted candidate) | [generated-file-map.md](artifacts/generated-file-map.md) |
| Complete R49 Master Repair Register (candidate, includes R48 geodata) | [milestone-1-master-repair-register-r49.txt](artifacts/milestone-1-master-repair-register-r49.txt) |
| Complete R47 Master Repair Register (candidate) | [milestone-1-master-repair-register-r47.txt](artifacts/milestone-1-master-repair-register-r47.txt) |
| Historical R46 Master Repair Register (candidate) | [milestone-1-master-repair-register-r46.txt](artifacts/milestone-1-master-repair-register-r46.txt) |
| Historical R45 Master Repair Register (candidate) | [milestone-1-master-repair-register-r45.txt](artifacts/milestone-1-master-repair-register-r45.txt) |
| Historical R44 Master Repair Register (candidate) | [milestone-1-master-repair-register-r44.txt](artifacts/milestone-1-master-repair-register-r44.txt) |
| Historical R43 Master Repair Register (candidate) | [milestone-1-master-repair-register-r43.txt](artifacts/milestone-1-master-repair-register-r43.txt) |
| Historical R42 Master Repair Register (candidate) | [milestone-1-master-repair-register-r42.txt](artifacts/milestone-1-master-repair-register-r42.txt) |
| Historical R41 Master Repair Register (candidate) | [milestone-1-master-repair-register-r41.txt](artifacts/milestone-1-master-repair-register-r41.txt) |
| Historical R40 Master Repair Register (candidate) | [milestone-1-master-repair-register-r40.txt](artifacts/milestone-1-master-repair-register-r40.txt) |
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


R50 uncommitted validity-aware native terrain: see [complete historical register and current gate](artifacts/milestone-1-master-repair-register-r50.txt) and [world reconstruction](artifacts/world-reconstruction.md). Research-only RHE2; no runtime acceptance.

R51: [complete historical register](artifacts/milestone-1-master-repair-register-r51.txt); [regenerated static inventory](artifacts/generated-file-map.md), 613 authored files (available TS5.8.3 parser, lexical scope). Exact repository recovered; native dependency installation remains blocked. Research-only numerical terrain repair.

R52: [complete historical register](artifacts/milestone-1-master-repair-register-r52.txt); [regenerated static inventory](artifacts/generated-file-map.md), 613 authored files. Exact 105 locked packages verified and installed offline; local typecheck/unit/world/build and 157 distinct geometry/source suite commands PASS on Node 22.16.0 (not exact .node-version); shared RHE1/RHE2 numerical axis repair, no production activation.

R53: [complete historical register](artifacts/milestone-1-master-repair-register-r53.txt); shared native datum metadata casing repair and actual byte-identical GEDTM30 re-encoding. Offline lifecycle install passed; exact Node and browser physical acceptance remain open.

R54: [complete historical register](artifacts/milestone-1-master-repair-register-r54.txt); [regenerated static inventory](artifacts/generated-file-map.md), 616 authored files; exact Node runtime recovered and offline locked lifecycle installation passed. Locality-ordered RHE2 batch queries preserve numerical results and reduce offline range reads; no production admission, browser acceptance or release increment.

R55: [complete historical register](artifacts/milestone-1-master-repair-register-r55.txt); [regenerated static inventory](artifacts/generated-file-map.md), 620 authored files. Shared native axis endpoint repair, same-product RHE2 cross-pack research mosaic and actual source-derived seam validation; no production admission or physical gameplay acceptance.

R56: [complete historical register](artifacts/milestone-1-master-repair-register-r56.txt); [regenerated static inventory](artifacts/generated-file-map.md). Explicit vertical reference preserved by both research mosaics; reviewed immutable global GTX sampler and WGS84 height normalization; actual EGM96 independently checked against PROJ. EGM2008 provider-grid acquisition/validation and production integration remain blocked/open; no release increment or gameplay acceptance.

R57: [complete historical register](artifacts/milestone-1-master-repair-register-r57.txt); [static inventory](artifacts/generated-file-map.md). Validate one frozen geoid review snapshot; reject ambiguous primary TIFF directories in all three research importers. Actual EGM96 and terrain seams replayed; EGM2008 original still unavailable.

R58: [complete historical register](artifacts/milestone-1-master-repair-register-r58.txt); [static inventory](artifacts/generated-file-map.md). Authentic EGM2008 imported via new explicit complete-grid GUG1 encoding; 37,333,440 native samples, 11,415 worldwide PROJ controls and 5,018 actual regional normalization controls PASS. No production wiring; authenticated streaming remains next.

R59: [complete historical register](artifacts/milestone-1-master-repair-register-r59.txt); [regenerated static inventory](artifacts/generated-file-map.md). Reviewed source metadata captured once; authenticated chunk range descriptors and asynchronous RHE2 scalar/batch reader validated against actual regional pack. GUG1 range-byte witness only, full geoid sampler remains synchronous; no production integration or physical acceptance.

R60: [complete historical register](artifacts/milestone-1-master-repair-register-r60.txt); [regenerated static inventory](artifacts/generated-file-map.md). Authenticated orphan-transport cancellation fixed; common geoid layout and signed height contract, range-backed GTX/GUG1 sampler, and fully asynchronous RHE2/EGM2008 normalization verified against actual reference controls. No production wiring, HTTP transport or physical acceptance.

R61: [complete historical register](artifacts/milestone-1-master-repair-register-r61.txt); [regenerated static inventory](artifacts/generated-file-map.md). Project-owned strict HTTP 206 and static manifest-addressed 200 transport adapters, actual local 2054-object reconstruction and selected geographical replays PASS; no production asset activation, infrastructure change or owner acceptance.

R62: [complete historical register](artifacts/milestone-1-master-repair-register-r62.txt); [regenerated static inventory](artifacts/generated-file-map.md). Shared session budget for admitted authenticated geographical readers, FIFO chunk work, cancellation and consistent HTTP extent validation; both local HTTP modes retain geographical results. Production integration remains outstanding.

R63: [complete historical register](artifacts/milestone-1-master-repair-register-r63.txt); [regenerated static inventory](artifacts/generated-file-map.md). Pre-verification descriptor admission now uses shared reader/read leases; HTTP verifies one descriptor. Native query planning shared with geoid and asynchronous normalized batches. Actual regional scalar/batch parity and worldwide geoid reference replay PASS; production authority remains disconnected.

R64: [complete historical register](artifacts/milestone-1-master-repair-register-r64.txt); shared asynchronous native mosaic ownership, cache-before-factory admission, actual source-derived seam and fresh independent PROJ normalization controls PASS. Production terrain authority remains disconnected.

R65: [complete historical register](artifacts/milestone-1-master-repair-register-r65.txt); [static inventory](artifacts/generated-file-map.md). Shared authenticated corner-frontier scheduling replaces asynchronous RHE2 anchor-tile ordering in single packs and mosaics. Actual 5018 normalized results identical, 1484 distinct terrain chunks each read once, 73.8485% combined scalar-to-batch read reduction. Production terrain authority remains disconnected.

R66: [complete historical register](artifacts/milestone-1-master-repair-register-r66.txt); [static inventory](artifacts/generated-file-map.md). Trusted geographical catalogue, checked static release staging, optional release gate, and catalogue-backed HTTP normalized terrain session; actual 2054-object reconstruction and 5018-query replay PASS. Research-only; production world activation and physical acceptance remain open.

### R67 current candidate — player-demand terrain construction review
[Complete R67 Master Repair Register](artifacts/milestone-1-master-repair-register-r67.txt); [world reconstruction](artifacts/world-reconstruction.md), [architecture](artifacts/architecture.md), [release operations](artifacts/operations.md). Exact shared local micro-grid now supports an explicitly configured research candidate; no production authority or live collision transfer. See evidence in cumulative R67 package.

### R68 — explicit physical vertical-reference candidate
[Complete R68 register](artifacts/milestone-1-master-repair-register-r68.txt) · [Geodesy and physics](artifacts/geodesy-physics.md) · [World reconstruction](artifacts/world-reconstruction.md). Preserve source H, signed N and normalized h through the actual reviewed player-demand construction path; exact catalogue extent admission repair. Production authority transfer, infrastructure seating, hydrology and collision remain pending. Owner explicitly authorized cumulative engineering branch commit; check separately verified remote commit and CI evidence.

### R69 — release identity correction
[Complete R69 register](artifacts/milestone-1-master-repair-register-r69.txt) · [Release operations](artifacts/operations.md). Owner observed the R68 branch release still identified as 0.1.122-alpha; align the game, package, lockfile and changelog at 0.1.123-alpha. Runtime world assets and physical authority remain unchanged; deployment and interactive acceptance require independent verification.
