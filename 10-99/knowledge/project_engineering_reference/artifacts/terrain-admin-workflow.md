# Terrain administration and world defect workflow

[Hub](../README.md) · [R213 audit](r213-coast-audit.md) · [Map](r213-map.md) · [Evidence](r213-validation-evidence.txt) · [Existing reviewed terrain session](../../../../src/world/terrainReviewSession.ts)

## Phase 1 — report-only (R213 candidate)
F2 → Diag → Report Terrain / World Defect. Capture inspection focus (player, vehicle or camera, not crosshair). Frozen WGS84 coordinates, game ASL height, provenance, building ID, supporting/visible/collider elevation, water stage and road width when available. Missing probes null. Category/note; optional nonzero ±1000m proposed delta and >0–5000m radius (proposal bounds, not edit permissions). Download local JSON and attach optional screenshot/video. No network or terrain mutation; F2 is not administrator authentication. [Model](../../../../src/dev/terrainDefectReport.ts), [UI](../../../../src/ui/terrainDefectReportPanel.ts), [wiring](../../../../src/ui/devDiagnosticsTab.ts), [test](../../../../tests/terrain-defect-report.ts). Model/mock DOM pass, actual browser unverified.

## Phase 2 — planned editor
Authorized owner session, real mesh hit and WGS84 point/polygon/brush. Raise/lower, set measured absolute height with datum, flatten, slope, smooth, restore source, correct shoreline/drainage. Preview height and affected features, cross-section, undo/redo; no public F2 write authority. Owner observation distinguished from surveyed height. No arbitrary terrain displacement.

## Phase 3 — planned publication
Trusted owner review and authentication, expected source revision, bounded patch, author/reason/evidence. Preserve original L1/L2. Validate height datum, slopes, water, roads, sidewalks, bridges, foundations, structures, vegetation, mesh/collision, seams. Reconstruct all dependent geometry and physical support; version and hash affected packets, atomic publication, safe player relocation, rollback as new revision. No visual-only edits or direct collision-only change. Runtime streams persisted project assets. Administrative backend/write authorization not implemented.
Acceptance: browser report capture in foot/vehicle/flight; immutable JSON, stale rejection. Editor auth and invalid input controls, preview parity, source preservation, persisted patch across reload, rollback, performance/owner acceptance.
