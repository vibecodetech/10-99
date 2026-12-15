# R213 dependency delta (candidate)
[Audit](r213-coast-audit.md) · [Evidence](r213-validation-evidence.txt) · [R212 map](r212-map.md) · [Admin](terrain-admin-workflow.md)

- [coastlineSourcePolicy](../../../../src/world/coastlineSourcePolicy.ts) → narcoHydrology and coastal-building-ground test; exact snapshot/coverage.
- [coastlineVertexIndex](../../../../src/world/coastlineVertexIndex.ts) → hydrologySegmentMetric; consumed by narcoHydrology and hydrology-candidate-window test; active directed incidence.
- [hydrologySegmentMetric](../../../../src/world/hydrologySegmentMetric.ts) → WGS84 geodesy; vertexSide and unchanged finite segment distance.
- [narcoHydrology](../../../../src/world/narcoHydrology.ts) → terrainSampleCore and architecture worker source replay.
- [architectureBake](../../../../src/planet/architectureBake.ts) → architecture.worker and scripts/bakeArchitecture; v2 key, static regeneration pending.
- [terrainDefectReport](../../../../src/dev/terrainDefectReport.ts) → types/releaseVersion, consumed by [terrainDefectReportPanel](../../../../src/ui/terrainDefectReportPanel.ts) and [terrain-defect-report test](../../../../tests/terrain-defect-report.ts).
- sceneHudPresentation → hudController → devDrawerView → [devDiagnosticsTab](../../../../src/ui/devDiagnosticsTab.ts) → report panel.
- [validateGeometry](../../../../scripts/validateGeometry.mjs) → existing [coastal](../../../../tests/coastal-building-ground.ts), [window](../../../../tests/hydrology-candidate-window.ts), new report test. Full map regeneration pending.
