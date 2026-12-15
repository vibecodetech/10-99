# Door ownership through eviction and replacement

[Hub](../README.md) · [State](continuation-state.md) · [R220](r220-release-audit.md) · [Map](r221-map.md) · [Evidence](r221-validation-evidence.txt) · [Register](milestone-1-master-repair-register-r221.txt) · [Roadmap](physical-world-roadmap.md) · [Gameplay](gameplay.md) · [Changelog](../../../../CHANGELOG.md)

## R221 · 15 December 2026 America/Belize · uncommitted 1/2

R220 v0.1.155-alpha at 7ed38b8341b5d991730eb37937e0c6724b36c51e passed hosted geometry 246/246 and serves all Worker traffic. R221 isolates closed door state by chunk and checks the full proposed neighborhood before attachment. Two R220 reproductions now pass. All five archive slots decoded and the occupied 840-door batch passed CPU pose restoration. 17 targeted entry points passed locally. WebGL 2 unavailable in the test browser. No R221 deployment, player acceptance, performance claim or milestone closure. R222 remains uncommitted, R223 is the cumulative commit and release ledger round after validation.

[Audit and decision](r221-door-audit.md) · [Evidence](r221-validation-evidence.txt) · [Map](r221-map.md) · [Full register](milestone-1-master-repair-register-r221.txt)

### Defects and decision

R221-D1. Closing a door, evicting its chunk and loading the same definition ID under a different owner restored the first owner's barrier. R220 indexed session poses by leaf ID alone. Store a set of closed IDs per chunk. Within one session an unchanged chunk and leaf recover their state. An unrelated owner starts open. Reopening frees the empty set. This assumes a stable chunk and definition pair. Reassignment within that same pair across source revisions remains unverified.

R221-D2. A worker checks packet membership, but a synchronous build can supply missing doors. Two locally prepared chunks with the same ID reached publication during the baseline test. The new guard checks the complete next set while rollback is still possible. Exclude retiring owners to permit normal replacement. Refuse blank or duplicate IDs explicitly. Registration checks before allocating a mesh. The manager checks before attaching groups or committing demand. A conflict preserves previous support and requires corrected input for retry. Direct installPrepared remains an internal commit contract, with no fallible checks during CPU publication. Linear time and transient space in proposed doors, no additional per-frame scan. No data migration, new dependency or world edits.

### Acceptance and continuity

Controls unchanged. Interaction selects the nearest visible door under 3 m, within 0.65 m of floor height, and rejects an occupied swing. Barrier replacement precedes visual and session updates. Validate in browser by closing a reachable door, walking against the closed leaf, leaving the residency area, returning, reopening and crossing. Compare developer barrier endpoints, height, visible mesh, owner and memory. Repeat after an offline rebuild and a warm IndexedDB read. Check retained roads and destination rollback during transitions. Record frame time and entry latency separately.

R220 hosted validation and existing archive compatibility verified for the checked catalog. The live page returned HTTP 200 and reported WebGL 2 unavailable twice. Local Chromium launcher lacked its executable. R221 full pinned typecheck, world and geometry suites, build, browser worker, IndexedDB, GPU, player and timing remain unverified. R222 must revisit these before advancing acceptance. R223 must reconcile the pending change with all release declarations and three changelogs. See the complete register for geography, native precision, collision, transport and remaining milestone work. No measured overall ETA.

Repository path follows [the migration gate](../../../../scripts/validateKnowledgePaths.mjs), which rejects the legacy root. One enabled hourly Belize progress monitor observed. No duplicate scheduled.
