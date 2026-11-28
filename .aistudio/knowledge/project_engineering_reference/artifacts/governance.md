# Engineering constitution

[Knowledge hub](../README.md) · [Core dependencies](core-dependencies.md)

- Name: 10-99; NARCO/NARCOS CA are legacy names only. True 1:1 WGS84 Earth; Americas/Caribbean first, Belize initial detailed validation region. External geography construction-time only. Preserve raw evidence and project-controlled persisted data; no arbitrary scale compression.
- Research and model individual assets using maps, aerial and street imagery, engineering references and tours. Explicitly distinguish measurements, estimates and unknowns. Render/collision parity independently tested; no false visual acceptance.
- Develop on engineering/smoke-remediation unless owner authorizes otherwise. Audit before changes. SRP, cohesion, low coupling, fewer than 500 governed authored lines per file; review exceptions and split by responsibility. Generated/vendor data separate. No god files/classes/functions.
- Every authored source/test/tool has truthful standardized header and meaningful comments for each code block, state transition, assumption, coordinate system, unit, lifecycle, failure and invariant. Keep direct and reverse references, tests, ADRs, changelogs and knowledge links synchronized; audit transitive effects. Do not fabricate relationships.
- Distinguish Implemented, Partially Implemented, Planned, Experimental, Deprecated, Not Verified. Document gameplay mechanics with controls, rules, states, data ownership, dependencies, interfaces, tests and acceptance. Do not invent gameplay/backend implementation.
- Validate exact revision via lint, unit, artifact integrity, geometry, build, browser/player/developer smoke and performance as applicable. Preserve evidence and positive/negative controls; report PASS/FAIL/NOT RUN/BLOCKED accurately. Local and deployed smoke are distinct. Owner supplies interactive smoke until automation can independently exercise the game.

## Header template

```ts
/**
 * File / module identity:
 * Purpose:
 * Responsibilities:
 * Non-responsibilities:
 * Architecture layer / subsystem:
 * State and data ownership:
 * Depends on (paths and contracts):
 * Depended on by (paths and contracts):
 * Public surface:
 * Invariants / units / coordinate frames:
 * Determinism / lifecycle / side effects:
 * Failure modes / limitations:
 * Tests / Knowledge Items / ADR / changelog:
 * Implementation status:
 */
```

## Hourly engineering report (America/Belize)

One timer only, verify status, no fabricated activity. Include time/interval, active branch and exact source/deployment SHA, completed work and files, mechanisms, tests/CI, deployment and runtime evidence, outstanding defects, blockers, decisions, research updates and next prioritized work. State unchanged if no progress. Percent only against a defined measurable scope, not invented. No timer is asserted active by this file.

```mermaid
flowchart TD
  A[Verify baseline and dependencies] --> B[Root cause and acceptance criteria]
  B --> C[Code, comments, documentation and tests]
  C --> D[Independent automated validation]
  D --> E{Pass?}
  E -->|No| B
  E -->|Yes| F[Exact deployment and player/developer smoke]
  F --> G{Accepted?}
  G -->|No or blocked| B
  G -->|Yes| H[Record evidence and close]
```

Validation: [package.json](../../../../package.json) · [.github/workflows/validate.yml](../../../../.github/workflows/validate.yml) · [.github/workflows/browser-smoke.yml](../../../../.github/workflows/browser-smoke.yml) · [tests/browser/run_smoke.py](../../../../tests/browser/run_smoke.py).
