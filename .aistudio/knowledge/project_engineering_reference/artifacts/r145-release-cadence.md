# R145 — owner-directed release cadence (2026-12-09)

Status: **Planned operational policy; owner authorized; staged, not published**. Supersedes older explicit-only commit gate at the automatic release cadence. Five completed, validated uncommitted rounds accumulate on existing engineering branch baseline. The sixth round audits cumulative changes and publishes only when applicable release gates pass; no forced update, no production promotion. An explicit owner-authorized earlier commit may reset the cycle. Failed/incomplete attempts do not count as completed validated rounds. Preserve uncommitted patch/evidence and old registers. After publication, verify exact remote SHA and preview deployment; reset counter only on successful publication.

| Ledger field | Current |
|---|---|
| Last published baseline | R144, 0.1.132-alpha, eb672707cdfa2aefc30fe6224df9a17bf7758a4f |
| Candidate | R145, staged round 1, scoped local tests PASS, full integration pending |
| Completed eligible rounds | 0/5 |
| Next automatic publication | Sixth completed-round cycle, subject to release gates |

Every release includes separate backend/engine changelog and frontend/in-game world changelog. Backend may describe source acquisition, physics, simulation, storage, construction, performance, and infrastructure. Frontend names actual visible/playable changes and specific owner tests; never present offline repair as visible change. Record limitations and test status. If owner assistance is necessary after GitHub, Project, Library and provider recovery, put the request last in bold all-caps with verified direct download links.

[Operations](operations.md) · [Governance](governance.md) · [Audit](r145-path-admission-audit.md) · [Backend](r145-backend-changelog.md) · [Frontend](r145-frontend-changelog.md).
