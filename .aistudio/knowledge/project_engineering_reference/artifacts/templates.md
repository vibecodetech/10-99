# Reusable knowledge record and engineering specification templates

**Current checkpoint:** [R130 continuation state](continuation-state.md) controls current status, open gates, source authority and next-task order. Earlier dated evidence is historical; do not treat prior validation as fresh R130 evidence.

## R114 — current native binary64 migration contract

New mechanic/data/file/ADR/test records must specify physical numeric storage type, coordinate frame, units, rounding and error budget, legacy versus native status, compiler/device capability, wire format and lossless round-trip evidence; strict 64-bit compliance is separate from reference fixture passes and owner acceptance. Read [native renderer ADR](native-renderer64.md), [precision audit](numeric-precision-audit.md), [terrain storage](native-terrain64.md) and [controlling roadmap](physical-world-roadmap.md). Earlier revision-specific evidence below remains historical; it does not describe a compliant native game.

[Knowledge hub](../README.md) · [Source inventory](source-inventory.md) · [Governance](governance.md)

Source baseline: [14d2871](https://github.com/vibecodetech/10-99/commit/14d287150e1a1f831e7986be0b46c70c928c9fed). Requirements are normative; implementation and verification are separate.

Templates are required fields, not assertions of implemented functionality. Use stable IDs and link exact repository paths/symbols and evidence. Unknown is explicit. Store each new item under .aistudio/knowledge/<snake_case>/metadata.json and artifacts/, or extend existing cohesive item.

## Knowledge Item metadata
```json
{
  "topic": "snake_case_topic",
  "title": "Human-readable title",
  "version": "1.0",
  "baseline": "exact-commit-sha",
  "status": "NOT_VERIFIED",
  "artifacts": ["artifacts/specification.md"],
  "related": [],
  "source_paths": [],
  "test_paths": [],
  "evidence": []
}
```
Use human status labels in prose and consistent machine enums. Do not add fictitious source paths, tests or approvals.

## Mechanic specification
| Field | Required content |
|---|---|
| ID / name / status | Stable mechanic identity, implementation and acceptance separated |
| Purpose / player experience | Objective, scope and non-scope |
| Controls / inputs | Device, binding, preconditions, gating, conflicts, remapping |
| Rules and algorithms | Units, invariants, state transitions, formulas, determinism |
| State/data | Owner, reader/writer, lifetime, persistence, authority |
| Interfaces/events | Exact types, producer/consumer, payload, sequence, error behavior |
| Dependencies | Source files, symbols, subsystem boundaries, reverse references |
| Physics/rendering | Actual support, collision, animation, visual/physical parity |
| Failure modes | Invalid input, unavailable data, edge cases, recovery |
| Performance | Measurable budget or TBD, environment and measurement |
| Acceptance | Positive/negative fixtures, local/deployed/owner evidence |
| Decisions and history | ADR, changelog and release references |

Add state diagram and sequence diagram where meaningful. Define whether diagram describes actual source or proposed design.

## File/symbol/interface record
File and symbol, exact declaration/anchor, public/private status, responsibility/non-responsibility, direct dependencies and consumers, type contracts, input/output/error/units, state ownership, side effects, lifecycle, tests, knowledge links and implementation status. Record static and runtime edge types separately. Use code header format in governance; do not infer semantic calls from import alone.

## ADR
ID, title, date, status Proposed/Accepted/Superseded/Rejected, decision maker, problem/context, options with tradeoffs, chosen decision, constraints, consequences, affected code/contracts, migration/rollback, required tests, evidence, related ADR. No fabricated approval. Decisions requiring owner authorization stay Proposed.

## Geographic feature record
Stable feature ID, region/coordinates/datum, source IDs and acquisition dates, permitted reference links and attribution, source data checksum, measured/tagged/estimated dimensions and uncertainty, reconstructed mesh and collider IDs, materials, orientation, physical constraints, LOD, validation evidence, unresolved elements, acceptance and related records.

## API and persistence record (future contracts must stay Planned)
Endpoint/event/schema/version, producer/consumer, auth/authorization, request/response fields with units and optionality, idempotency/ordering, storage ownership, error codes/retries, concurrency/transaction, migration/compatibility, security and observability, tests and decisions. Do not fabricate endpoints. ERD labels must match actual model or be marked conceptual.

## Defect and evidence record
Stable defect ID, reported date, location/coordinates/build SHA, reproduction steps, expected vs actual, severity, source evidence, root cause, affected code, proposed repair, positive and negative regression tests, actual outcomes, deployed SHA, owner acceptance, remaining limitations, rollback. Preserve failure records and links.

## Changelog/release
Exact base/head/deployed SHA, timestamp, changed files and symbols, behavior and data migrations, decisions, tests/CI links, smoke evidence, limitations, known defects, rollback. No release identity inferred from source push.

## Performance result
Scenario/build/hardware/browser/renderer, units, sample count and window, warm/cold state, min/median/p95/p99/max as applicable, raw evidence, budget/threshold source, regression delta against comparable baseline. No invented data. Chart time series or distribution only from recorded measurements.
