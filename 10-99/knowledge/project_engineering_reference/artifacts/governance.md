# R187 — Current owner publication policy

Canonical root 10-99/knowledge/. Owner directive: two uncommitted rounds, then third-round cumulative publication and synchronized changelogs, preserving applicable validation and evidence distinctions. Earlier four/five-round policies below are superseded historical records. [Current checkpoint](continuation-state.md) controls status. No main promotion or false deployment/owner acceptance.

# 10-99 — permanent engineering constitution (unrestricted reference)

## R158 — current owner policy

Canonical knowledge root is `10-99/knowledge/`; [engineering hub](../README.md) and [handoff](continuation-state.md) govern current status. Four validated uncommitted rounds, then fifth-round cumulative publication with synchronized changelogs; explicit earlier Commit remains authorized. Historical five-round policies below are superseded, not deleted. Preserve original evidence and full-SHA history links. [Migration audit](r158-knowledge-migration-audit.md).

## R150 — v0.1.133-alpha cumulative engineering release candidate

Five staged rounds completed; final release gate now binds specialized ledgers. Fresh full application PASS 211/211 geometry, 5382 world records; title component/HUD fixtures PASS; strict binary64 FAIL; actual hosted/owner acceptance separate. [Audit](r150-release-audit.md) · [Evidence](r150-validation-evidence.txt) · [Raw logs](r150-validation-raw.zip) · [Full register](milestone-1-master-repair-register-r150.txt) · [Dependency delta](r150-dependency-delta.md). No physical geometry changes.


## R149 — staged update

Preserve five staged validated rounds then next release round; separate backend/frontend history accessible in the title. Do not claim physical acceptance based on scoped or full application tests alone.

[R149 audit](r149-source-archive-audit.md) · [Validation evidence](r149-validation-evidence.txt) · [Raw logs](r149-validation-raw.zip) · [Full register](milestone-1-master-repair-register-r149.txt) · [Affected dependency map](r149-dependency-delta.md) · [Static map](generated-file-map.md).

## Cumulative release cadence

The owner requested one cumulative commit on the round after five uncommitted rounds, with a title-screen changelog separating engine/backend work from the visible, playable game. This does not waive validation or authorize an early commit. [Release ledger](r148-release-ledger.md) · [Integration handoff](r148-full-tree-integration.md).

**Current checkpoint:** R150 cumulative engineering release candidate; publication receipt separate. [Continuation state](continuation-state.md) controls status; prior evidence remains historical.

## R147 — staged update

Owner directive 2026-12-08: five uncommitted engineering checkpoints, followed by cumulative commit subject to validation. Every commit includes overall release history, backend/engine changelog and frontend/player-visible changelog. Record actual observable changes, locations, smoke steps and acceptance separately; say none when backend-only. No production promotion.

[Audit](r147-catalogue-pin-audit.md) · [Evidence](r147-validation-evidence.txt) · [Raw validation archive](r147-validation-raw.zip) · [Raw source-screening archive](r147-source-screening-raw.zip) · [Full register](milestone-1-master-repair-register-r147.txt) · [Dependency delta](r147-dependency-delta.md) · [Static map](generated-file-map.md).

## R114 — current native binary64 migration contract

Mandatory binary64 for all authoritative geometry, coordinates, terrain, movement, physics, collision, celestial computations, persistence and numeric render processing. Audit actual operations and storage, not language names. No permanent 32-bit exception approved; encoded pixel/byte/integer/OS interfaces need explicit policy resolution. Strict gate remains failed. Review compiler FP flags, external libraries and hardware before acceptance. The seven-phase physical roadmap supersedes earlier scheduler-first ordering; retain all historical acceptance gates. Read [native renderer ADR](native-renderer64.md), [precision audit](numeric-precision-audit.md), [terrain storage](native-terrain64.md) and [controlling roadmap](physical-world-roadmap.md). Earlier revision-specific evidence below remains historical; it does not describe a compliant native game.

## Active execution policy — GitHub direct to Cloudflare; GitLab independent mirror (2026-11-30)

Owner directed Cloudflare builds directly from GitHub vibecodetech/10-99. Existing Worker 10-99 git_repository provider github and automatic engineering preview engineering/smoke-remediation independently verified via Cloudflare API. Build npm run build:pages; preview npx wrangler preview; production main command npx wrangler versions upload --assets ./dist --name 10-99 (upload-only, no promotion); existing production deployment preserved at cutover. GitLab 10-99-group/10-99 project 89599650 is a backup mirror only; its lag does not gate GitHub commits or direct Cloudflare builds. Verify current GitHub HEAD, prior exact Cloudflare validation and no concurrent writer before writing with expected-head non-force guard. On a failed build, repair root cause without weakening assertions; do not stack unvalidated gameplay revisions. No GitHub Actions, GitLab CI, independent GitLab writes, force pushes or main/production promotion. Automatic push-trigger behavior remains to be verified on next commit. Source reconciliation history below is retained, but earlier GitLab-trigger and mirror-parity prerequisites are superseded. All owner and physical acceptance gates remain.

## Historical source reconciliation policy — superseded deployment routing (2026-11-30)

Owner authorized both repositories public and GitHub vibecodetech/10-99 as sole engineering writer; GitLab 10-99-group/10-99 (89599650) is native pull mirror for engineering/smoke-remediation. Original histories reconciled at 4dcdca598ff8a3c6e5f4766ca6a6d23033004317, exact v0.1.93 tree 0ca9b4f5c32f1c03ba190a56664c43b0aa62af0c. Both heads independently equal at baseline; Cloudflare build c6888cdb-4e3b-42db-a4f7-2b8994c23060 success, 88/88 geometry, 5382 world records, 0 failures, preview https://7518c48c-10-99.10-99.workers.dev. Owner UI showed Disable actions selected; Actions administration endpoint unavailable to connector. Owner confirmed temporary push removed; permanent pull enabled, overwrite=false, trigger pipelines=false verified via GitLab. No GitHub Actions or GitLab CI execution. Cloudflare exclusive build/test/deploy authority via existing GitLab preview integration. Before each write verify exact source parity, prior Cloudflare result and no concurrent writer; use GitHub non-force expected-head ref update. Verify GitLab pull and exact Cloudflare SHA. No independent GitLab commits, force pushes, billing/credential changes or production promotion. Both main branches untouched and separately divergent. Historical instructions below are provenance only where conflicting; all game and owner acceptance gates remain in force.

## Historical execution policy — Cloudflare only (2026-11-29; repository authority superseded)

Owner directed Cloudflare-only development execution. GitLab project 89599650 remains the private source repository, knowledge and defect tracker, not a CI runner. All future engineering builds, validation and deployment evidence must come from Cloudflare. Branch pushes trigger Workers Previews; protected main remains production, do not promote without applicable acceptance. Never launch, retry or depend on GitLab pipelines, or access GitHub. Historical GitLab CI definitions and evidence remain retained for provenance and possible migration; the engineering branch workflow rejects pipeline creation. Project-wide CI/CD toggle is still enabled at inspection and requires owner UI action (Settings > General > Visibility, project features, permissions > Repository > CI/CD off); the connector cannot edit project settings. No merge or production changes.

Exact prior candidate 1dc57e12f97b198323eb2ecc01438c88e8844bf5 v0.1.40-alpha: Cloudflare build e43dac79-648d-40cf-8568-6b537ec97248 succeeded, 51/51 geometry and release preflight PASS, preview https://cd28e070-10-99.10-99.workers.dev. GitLab pipeline 3128520677 (cd582c97) had eight ci_quota_exceeded jobs, none started. These are infrastructure failures, not source test failures. Cloudflare npm run build:pages retains typecheck, unit, world, geometry, build and release preflight. Migration byte-audit, knowledge generation, browser smoke and handoff migration to Cloudflare remain outstanding; do not claim those gates passed or remove their acceptance requirements. Retain all ten stages and 15 Stage 1 milestones, all defect records, draft MR !1, issue #13/#14; production v0.1.36 unchanged. Cloudflare Browser Run compatibility and costs not verified. No billing changes or credentials. This policy supersedes conflicting historical execution instructions below.

[Knowledge hub](../README.md) · [Source inventory](source-inventory.md) · [Governance](governance.md)

Source baseline: [14d2871](https://github.com/vibecodetech/10-99/commit/14d287150e1a1f831e7986be0b46c70c928c9fed). Requirements are normative; implementation and verification are separate.

## 1. Product identity, purpose and scope

10-99 is the official name. NARCO and NARCOS CA are deprecated names; legacy internal IDs and paths may remain for compatibility. Rename only with a reviewed migration and backwards compatibility. 10-99 is a realistic, immersive, persistent, open-world 3D game on geographically accurate, true 1:1 Earth. The Americas and Caribbean are the first development region, beginning with Belize. Build a living, physically functional world, not a compressed map, generic city or visual demonstration. Prioritize realism, gameplay depth, scalability, performance, safety, reliability and long-term maintainability. Realism does not justify fabricating real-world data or implementing unapproved game mechanics.

## 2. Authority and continuity

- Product direction: owner decisions and the project instructions.
- Implementation truth: exact repository revision, source, generated artifacts and reproducible evidence. A document cannot override actual behavior by assertion.
- Canonical engineering repository: https://github.com/vibecodetech/10-99, branch engineering/smoke-remediation. GitLab project 89599650 is its synchronized secondary source. Both main branches are outside the engineering transition; no promotion. Historical CI workflows remain inactive.
- Canonical knowledge: 10-99/knowledge/; hub 10-99/knowledge/project_engineering_reference/README.md. Read relevant records before work and reconcile contradictions. Historical records remain attributable to the revision/date; superseding information must be explicit.
- Store each new Knowledge Item by snake_case topic, metadata.json and artifacts/. The hub uses separate artifacts for cohesive subjects; do not duplicate an existing item. Stable identifiers for mechanics, defects, requirements, tests, decisions and evidence allow machine navigation.
- Changes are authorized by scope: routine corrections may proceed without repeated approvals. Stop for destructive data migration, incompatible contract changes, major architectural decisions, credentials/access changes, conflicting directives or unapproved design. Preserve unrelated changes, stable history and rollback capability.

## 3. World fidelity

Use WGS84 geodetic coordinates, ECEF metres, ENU/local tangent coordinates, floating origin, spatial partitioning and LOD. No arbitrary map compression, repositioning, scaling or distortion. Separate L1 acquisition and research evidence, L2 permanently constructed world, and L3 streamed runtime data and RAM/GPU instances. Pipeline: Acquire → Archive → Process → Reconstruct → Validate → Persist → Stream. External geographical services are construction-time only; runtime uses project-controlled persisted assets. Evicting RAM/GPU never deletes permanent world data. A global planetary baseline is not a completed photorealistic Earth. Record maturity and source precision per region.

Research every reference-quality site using reliable GIS, OSM, DEM, aerial/satellite imagery, street-level photography, Street View where accessible, drawings, engineering documents, tours and videos. Archive lawful evidence with attribution, dates, source identifiers and license/usage limits. Reconstruct individual buildings, roads, bridges, sidewalks, canals, drainage, vegetation, utilities, signs and street furniture. Preserve dimensions, orientation, materials, geographical relationships, architectural identity and physically functional traversal. Distinguish measured, source-tagged, estimated, procedural and unknown values. Generic assets are temporary. Never imply exact fidelity from a correct coordinate or a visually pleasing mesh. Independently validate mesh/collision parity, slopes, clearances, barriers, intersections, grounding, entrances and transitions; eliminate invisible walls, floating objects, fall-throughs and phantom support. Report the actual limits of evidence. See [world reconstruction standard](world-reconstruction.md), [geodesy/physics](geodesy-physics.md) and the existing Belize research.

## 4. Gameplay and architecture

Build modular interacting gameplay systems rather than isolated demonstrations. Document every mechanic's purpose, controls, rules, algorithms, state transitions, dependencies, data/state ownership, physics, interfaces, events, failure modes, performance and acceptance. Separate player gameplay, developer tools, rendering, simulation, persistence, networking and authoritative server responsibilities. Realistic units and determinism where appropriate. Developer diagnostics expose actual coordinates, dimensions, player state, surfaces, collision, runtime streaming, memory, timing and evidence. Debug mode must not secretly alter normal physics. Do not claim planned backend, multiplayer or other mechanics implemented without source and validation. See [gameplay](gameplay.md), [architecture](architecture.md), [backend design boundaries](backend.md).

## 5. No god files, classes, functions or managers

Apply Single Responsibility Principle, Separation of Concerns, cohesive modules, low coupling and explicit contracts. Target fewer than 500 governed lines per authored source file. Physical LOC including comments/blanks is an early warning, not a certified governed count. Do not game LOC by removing useful comments, compacting syntax, moving random blocks or introducing meaningless wrappers. A short file can still be a god module if it owns unrelated responsibilities.

Review: purpose, cohesion, state ownership, fan-in/fan-out, branching complexity, coupling, testability, lifecycle and mutation. Extract by stable behavior and interface, preserve existing contracts and tests, verify dependency direction and avoid circular imports. Keep rendering, gameplay and data mutation distinct. Prefer composition and narrow interfaces over a global service locator or a manager that owns all state.

For every exception record path, measured scope, why it is cohesive or unavoidable, risks, named decomposition candidates, dependency impact, required tests, owner/decision and review milestone. Generated/vendor data, lockfiles, large source-derived coordinate tables and authored CSS are classified explicitly, not silently excluded. A large data table may need a data/logic separation review rather than mechanical code splitting. Existing oversized modules must be inventoried and systematically addressed; see [decomposition register](quality-register.md).

## 6. Mandatory source headers

Every authored source file, test, script, shader and engineering tool (including styles and workflow code where syntax supports comments) must have a truthful language-appropriate header. A valid existing header must be audited every edit. Fix stale, missing and inaccurate sections and affected downstream/upstream references in the same change; do not merely copy a template with invented claims. If a format cannot contain comments, use an adjacent canonical metadata record and reference it in the inventory. Explicitly distinguish unknown/unverified from not applicable.

```ts
/**
 * File: <repo-relative path>
 * Module identity: <stable subsystem / module>
 * Purpose: <why it exists>
 * Responsibilities: <cohesive duties>
 * Non-responsibilities: <explicit boundaries>
 * Architecture layer / subsystem:
 * Data/state ownership: <owners, mutation rights, lifetimes>
 * Depends on: <exact paths, symbols, interfaces and contracts>
 * Depended on by: <verified direct consumer paths and contracts>
 * Public surface: <exports, APIs, events and types>
 * Invariants / contracts: <preconditions, postconditions, constraints>
 * Units / coordinate systems: <SI, degrees/radians, ECEF/ENU, datum>
 * Determinism: <seeds, clock and ordering>
 * Lifecycle / side effects: <creation, update, disposal, IO>
 * Failure modes / limitations / audit notes:
 * Tests: <exact paths, relevant fixtures, latest evidence reference>
 * Knowledge / ADR / changelog: <exact navigable references>
 * Implementation status: <canonical status and limitations>
 */
```

Exact paths are repository-relative; in Markdown use clickable relative links, in source comments use exact paths and symbol identifiers. Reference direct consumers from actual import, invocation or event evidence; do not manufacture edges. Reverse inventory must be updated after a change. Header test links document coverage, not a guarantee of passing tests. Do not embed credentials, private addresses or volatile metrics that cannot be maintained.

## 7. Mandatory meaningful comments

Comment every meaningful block: functions, classes, methods, loops, branches, event handlers, algorithms, physics calculations, collision math, shaders, transformations, async/resource lifecycles, state transitions, failure paths, guards and fallback policies. Explain why, constraints, assumptions, contracts, units, edge cases and side effects. Do not merely translate syntax into prose. Use a concise block comment immediately before the behavior; add local comments where equations, coordinate conventions, ownership or nonobvious decisions require context. For example, a bridge emitter comment must explain how the same deck vertices define visual geometry and physical support, not say “create bridge.” A cache eviction comment must explain why only inactive L3 state is discarded and what L2 data remains. Comments must stay synchronized with actual behavior.

## 8. Complete bidirectional mapping

For every authored file record identity, role, ownership, exports, direct dependencies and consumers, tests, relevant mechanics, architecture, decisions, changelog and evidence. Cross-link files, classes, methods, functions, interfaces, APIs, messages, events, persistence schemas and generated assets. Maintain separate edge kinds: imports, reexports, type-only, literal dynamic import, nonliteral/unresolved, calls, event publish/subscribe, state reads/writes, persistence, build/artifact generation, validation and deployment. A static edge is not proof of runtime execution. Use verified direct evidence, explicit confidence and unresolved review queues. Regenerate automated maps after source changes, check broken paths, review cycles and semantic changes. Full source mapping is a living inventory, not a one-time diagram.

## 9. Knowledge encyclopedia and visualization

Maintain gameplay, controls, geographic atlas and provenance, engine/frontend/backend, software architecture, file/symbol/API inventories, dependencies/events/data flow/ownership, physics, collision, persistence, schemas, multiplayer/networking/security, measured performance, resource budgets, tests, defects, acceptance evidence, ADRs, roadmaps, changelogs, releases and hourly reports. Use Markdown tables, Mermaid flowcharts, sequence/state diagrams, class and ER diagrams, dependency graphs, timelines, charts and matrices. Each visual must have scope, source, revision, units, meaning of arrows and explicit verification status. Never plot invented data. A proposed diagram must be marked Planned/Experimental/Not Verified and cannot silently become an implemented design.

Canonical status: Implemented, Partially Implemented, Planned, Experimental, Deprecated, Not Verified. Separately record test outcomes PASS, FAIL, NOT RUN, BLOCKED, NOT VERIFIED; implementation status cannot substitute for acceptance. Reference source/tests, evidence, related Knowledge Items and decision history. Use [templates](templates.md) for consistent records.

## 10. Required engineering workflow

1. Read project instructions and this constitution; retrieve the exact repository head and relevant knowledge.
2. Verify CI, deployment identity, prior defects and evidence. Record baseline and scope.
3. Inspect affected files, dependencies and consumers, data ownership, boundaries and regression risk.
4. Identify root cause, define measurable acceptance and independent negative/positive fixtures.
5. Implement coherent modular corrections. Preserve working behavior, raw sources, original geographical IDs and unrelated work.
6. Audit/update standardized headers, all meaningful comments, mappings, contracts, knowledge, decisions and tests.
7. Execute applicable type checks, unit/integration, geometry, world integrity, production build, browser/player/developer and performance tests. Record exact commands, environment and actual results.
8. Commit traceable changes with explicit scope; verify branch and diff. Do not force-push, overwrite unrelated work or claim commits that were not created.
9. Verify CI, exact deployed SHA, runtime evidence and owner acceptance; use rollback rather than hiding regressions.
10. Report results, limits, unresolved issues and next priorities. A blocked gate remains open; do not equate code existence with completion.

```mermaid
flowchart TD
  A[Verify exact baseline and knowledge] --> B[Root cause and acceptance]
  B --> C[Modular repair]
  C --> D[Headers, comments, maps, tests and knowledge]
  D --> E[Independent automated checks]
  E --> F{Pass?}
  F -->|No| B
  F -->|Yes| G[Commit and exact deployment verification]
  G --> H[Player and developer smoke]
  H --> I{Owner acceptance?}
  I -->|No or blocked| B
  I -->|Yes| J[Evidence and closeout]
```

## 11. Acceptance and integrity

Independent rendered mesh measurements and actual player telemetry, collision probes, positive and negative fixtures. Exercise seam transitions, slopes, clearances, intersections, support changes, spawn, unloading and negative controls. Preserve all failure evidence. Do not weaken thresholds, fake coverage or bypass failed tests. Separate implementation, automated validation, deployed validation and owner acceptance. Until autonomous browser player/developer testing is reliable, the owner performs interactive smoke and supplies videos/screenshots; investigate every defect and fix root causes. Never fabricate research, coordinates, measurements, changes, commits, deploys, tests, evidence, percentages or background work. Disclose assumptions, risks, blockers and regressions. Protect credentials and private data. Modularity, headers, comments, mapping, documentation and tests are completion gates, not optional cleanup. See [validation](validation.md).

## 12. Hourly engineering reporting

Maintain one hourly report timer in America/Belize. Verify existing identity/status and prevent duplicates. A scheduled report is not a background development process. Report exactly what changed (or unchanged), and only evidence available at run time. Include timestamp and interval, branch/commit/deployed SHA, completed work, changed files, mechanics, CI/tests/evidence, defects, blockers, research/knowledge changes, decisions, next priorities. Use explicit unknown/blocked/not run, no invented ETA or percentage. Progress requires measured denominator. Store/refer to reports without credentials. See [operations](operations.md). No activation is asserted by documentation alone.

## 13. Definition of done

All applicable acceptance gates must pass or be explicitly blocked/open, source and tests remain traceable, no regression hidden, owner acceptance distinct, and the permanent knowledge base reflects the actual implementation. Ultimate standard: realistic, geographically accurate, physically coherent, maintainable and independently verifiable 1:1 open-world game.

## Game release version gate (owner directive, 2026-11-27)

Every gameplay-affecting update must increment the semantic game version, update CHANGELOG.md latest heading, package.json and root package-lock metadata, and src/releaseVersion.ts. Title and persistent gameplay HUD show the same baked version; release.json uses the validated version. Exact SHA still identifies the build. Documentation-only commits may retain version. Release preparation fails on mismatch; browser smoke checks both visible version labels. No owner test notification until exact live revision, automated gates and readiness are verified.

## Owner directive — inhabitable life-size buildings (2026-11-27 23:58 Belize)

All new permanent building reconstructions must be designed as physically inhabitable structures at real 1:1 dimensions, not merely solid extruded map footprints. Existing proxies are a migration backlog, not accepted interiors. Map geometry establishes location and approximate footprint, not measured height, actual wall position, storey count, access or room layout. Research each property; preserve separate measured, reported, estimated and unknown fields, including wings, floor elevations, doors, corridors, rooms, stairs, elevators where present, roof, materials and building systems. Provide matching visible walls, slabs, openings and physical support, collision, vertical access and access-state contracts. Stream nearby interior assets with explicit ownership and bounded residency; do not globally load all rooms or disable solid collision to simulate interiors. Unverified interiors must be labeled provisional; exact access/room layout cannot be claimed from exterior data. Owner acceptance requires approach, entry, exit, room and inter-floor traversal, wall/door/ceiling/floor negative controls, real dimensions and performance. Existing buildings remain solid until a safe interior is constructed. See world-reconstruction.md for the Princess pilot; no functioning elevator yet.


## Owner clarification — planetary scope (2026-11-28)
Reality-first reconstruction applies to all Earth. Belize City, Albert Street and Princess Hotel are validation examples only. Maps are evidence, not final physical dimensions or architecture. All buildings must ultimately be life-size and traversable; solid and single-hall approximations are unresolved backlog, not final acceptance. Vehicle intersections own asphalt; pedestrian markings are visual overlays, not additional slabs or colliders. Never invent measured dimensions or surveyed markings, and never apply a regional/global scale multiplier.


## R112 — Mandatory binary64 precision gate

Owner directive: 64-bit mandatory everywhere, no 32-bit exception approved. See [complete precision audit and migration gate](numeric-precision-audit.md). Phase 1 now includes explicit precision tracing and versioned data migration planning. Strict gate FAIL/BLOCKED; renderer replacement and nonphysical encoded-format scope require architectural decision. Preserve R110/R111 repairs and all 139 requirements/118 aliases. No runtime migration or physical acceptance claimed.

### R113 native migration governance

Owner authorizes native platform replacement. All new physical numerical contracts use binary64 or higher. Maintain independent CPU reference, validate native compute capability and actual operations; no silent legacy precision fallback, no unapproved display encoding exception. Preserve legacy game until native replacement meets gameplay/physical/performance gates. Native source/header/test modules governed by SRP, truthful headers and C/C++ include plus manual link/symbol maps. [ADR](native-renderer64.md).


## R133 — canonical source admission and preservation

R133 reproduces R132 accepting rehashed NDJSON with conflicting duplicate bridge keys. Replace all schema-1 catalogue read boundaries with fatal UTF-8/canonical JSON and LF row admission; manifest, membership, overview/search and NDJSON all validated. Synthetic PBF round trips and malformed controls PASS; 634 retained roads and 97-pack census replay exactly. New 20-record source registry: 5 repository bytes verified, 15 blocked, no invented backup links. Fresh 21/21 native configurations, 407,304 orientation checks, 10 source-only geometry fixtures, manifest recovery, 14 Python audit methods, world 5,382/5,382 and release PASS. Strict precision FAIL; original-source bytes BLOCKED, locked app/browser/GPU/actor/owner NOT RUN. No permanent world/runtime/dependency/release changes or phase advancement.

[Audit](r133-catalogue-audit.md) · [Source registry and owner recovery policy](source-registry.md) · [Current handoff](continuation-state.md) · [Full register](milestone-1-master-repair-register-r133.txt).

## R134 — current source identity continuation

Source bytes parsed must be the bytes hashed. Provenance graphs must resolve without cycles; no source truth is inferred solely from hash or graph consistency.

[Audit](r134-source-identity-audit.md) · [Current handoff](continuation-state.md) · [Complete register](milestone-1-master-repair-register-r134.txt).


## R137 — scoped continuation

Continue explicit commit gate, verified source recovery hierarchy, complete historical record and separate scoped validation vs physical acceptance. [Audit](r137-terrain-rounding-audit.md) · [Evidence](r137-terrain-rounding-evidence.txt) · [Complete register](milestone-1-master-repair-register-r137.txt).


## R139 — resident geometry and diagnostic frame shape

R139 preserves explicit Commit gate, no permanent data eviction, scoped validation and full historical register. [Audit](r139-residency-audit.md) · [Evidence](r139-residency-evidence.txt) · [Full register](milestone-1-master-repair-register-r139.txt).
