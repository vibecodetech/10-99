# R192 dependency delta
- src/world/hydrologySegmentMetric.ts: existing imports unchanged; optional search radius; new regression consumer.
- src/world/narcoHydrology.ts: existing import edges unchanged; passes coast radius and width-aware waterway radius.
- tests/hydrology-metric-bounds.ts: imports metric and node:assert/strict; runner invokes via test list (runtime relationship).
- scripts/validateGeometry.mjs: test-list edge added; literal imports unchanged.
- Existing R191 map is incrementally updated only for these exact paths; full scanner rerun and dynamic/native/event coverage remain pending.
