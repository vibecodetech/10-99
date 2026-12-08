# Backend, networking, security and future authoritative architecture

**Current checkpoint:** [R130 continuation state](continuation-state.md) controls current status, open gates, source authority and next-task order. Earlier dated evidence is historical; do not treat prior validation as fresh R130 evidence.

## R114 — current native binary64 migration contract

Planned native client/backend contracts must preserve binary64 physical fields and uint64 identities without JSON Number narrowing of identifiers. Version schemas and byte order, authorize durable L2 revisions and verify round-trip coordinates across body-fixed/inertial frames. Existing browser IndexedDB is legacy; no new service, network protocol, native backend or multiplayer implementation claimed. Read [native renderer ADR](native-renderer64.md), [precision audit](numeric-precision-audit.md), [terrain storage](native-terrain64.md) and [controlling roadmap](physical-world-roadmap.md). Earlier revision-specific evidence below remains historical; it does not describe a compliant native game.

[Knowledge hub](../README.md) · [Source inventory](source-inventory.md) · [Governance](governance.md)

Source baseline: [14d2871](https://github.com/vibecodetech/10-99/commit/14d287150e1a1f831e7986be0b46c70c928c9fed). Requirements are normative; implementation and verification are separate.

**Status: Planned / Not Verified for authoritative multiplayer backend.** Current repository is a browser client with construction tooling, packaged assets, local IndexedDB, simulation, diagnostics and static deployment. No separately implemented authoritative multiplayer service, player database, session/authentication API or replication protocol is verified. Do not turn the product name into an assumed game design. No NPC, economy, missions, combat or vehicle architecture is approved by this document.

## Current separation
| Responsibility | Existing boundary | Future server question |
|---|---|---|
| World geography | project-controlled static artifacts, repository/hydration | version distribution, integrity and compatibility |
| Local simulation | character, collision and scene | authoritative state, reconciliation and interest management |
| Client presentation | render, HUD, map, audio | read-only replicated state and interpolation |
| Developer tooling | flight, inspection, diagnostics | privileged access and audit |
| Persistence | local cache | durable transactional player/world mutation ownership |

## Conceptual responsibility diagram (not implementation or approved technology)
```mermaid
flowchart LR
  C[Client input and presentation] --> A[Authentication and session boundary]
  A --> S[Authoritative simulation]
  S --> P[Persistence and versioned state]
  S --> R[Replication and interest management]
  R --> C
  O[Operations and permissioned diagnostics] --> A
  W[Versioned world artifacts] --> S
  W --> C
```

```mermaid
sequenceDiagram
  participant C as Client
  participant G as Session boundary
  participant S as Authoritative simulation
  participant D as Durable storage
  C->>G: Authenticate (future protocol TBD)
  G-->>C: Session (future contract)
  C->>G: Input intent plus sequence
  G->>S: Validated intent
  S->>S: Apply authoritative rules
  S->>D: Persist eligible durable mutation
  S-->>C: Authoritative state / correction
```

Proposed constraints: clients send intent, not authoritative balances/positions or ownership mutations; server validates identity, permission, input, sequencing and rate. Preserve version compatibility, idempotency where necessary, transaction semantics, replay/reconnect, timeouts, resource caps, observation and least privilege. Never trust client debug controls as server authority. Decide protocols, authentication, data engine, tick rate, region partition, consistency model, anti-cheat, operational/SLO targets and migration only via owner-reviewed ADRs. Security design should cover threat modeling, secret management, authorization, abuse controls, input validation, dependency audits, transport protection, backups/restore and privacy; do not claim existing enforcement from requirements.

## Conceptual future persistence entities (not a schema approval)
```mermaid
erDiagram
  ACCOUNT ||--o{ SESSION : authenticates
  ACCOUNT ||--o{ PLAYER_STATE : owns
  WORLD_REVISION ||--o{ REGION_STATE : versions
  REGION_STATE ||--o{ STATE_EVENT : records
  PLAYER_STATE ||--o{ STATE_EVENT : participates
```

No field names, storage engine or migration are finalized here. Use [persistence](persistence.md) for actual local models and [templates](templates.md) for decision/API contracts. Explicitly separate frontend, local engine services and future authoritative backend in every report.
