# R232 · Estimated canal footprints and footbridge landings

[Hub](../README.md) · [R231](r231-audit.md) · [R230](r230-audit.md) · [Roadmap](physical-world-roadmap.md) · [Tracker](quality-register.md) · [Operations](operations.md) · [Changelog](../../../../CHANGELOG.md) · [Deployment follow-up](https://github.com/vibecodetech/10-99/issues/35) · [Road gaps](https://github.com/vibecodetech/10-99/issues/34)

## R232 · 0.1.160-alpha · 15 December 2026 · Belize

Explicit post-smoke commit request. Constrain generic canal widths using transverse bridge evidence and preserve mapped buildings. In 27 cells the exposed canal strip review drops from 134 to 65 contact pairs. Six CPU player runs crossed the recorded footbridges. Road gaps and parcel truth remain open. Stage R233 and R234 before R235 unless an explicit commit supersedes the cadence.

[Audit](r232-audit.md) · [Evidence](r232-validation-evidence.txt) · [Full register](milestone-1-master-repair-register-r232.txt) · [Code map](generated-file-map.md)

### Recording review

Screen Recording 2026-12-15 161140.mp4, 152.37 seconds. Five-second sampling and targeted stills. Elapsed times approximate. The source is private and identified by digest in the evidence.

| Time | Observation | Acceptance question |
|---|---|---|
| 00:02 | Mortuary Lane shows a rounded blue end beyond the straight water ribbon | Do the terrain cut and terminal share a contour? |
| 00:12–00:20 | Visible building undersides and green triangular wall breaks | Do foundations meet the land after carving? |
| 00:27–00:45 | Low Eve spans, interrupted banks and hard edges over water | Inspect both sidewalks and railing returns |
| 01:00–01:15 | Daly Street slabs protrude at the water | Measure deck ends against actual banks |
| 01:35–01:55 | Water visible beneath structures | Check bearing and centreline provenance |
| 02:02–02:30 | Flat North Front span and adjacent roadway | Test edge transitions and wheel clearances |

### Decision and dependency path

The old 14 m canal assumption displaced usable ground. The [compiler](../../../../scripts/narco/generateCanalConstraints.ts) reads native packs offline. It deduplicates IDs per region and projects straight bridge endpoints onto each finite canal normal using [WGS84 metres](../../../../src/geodesy/localWgs84Metric.ts). Reject multiple intersections, same-side endpoints, projected spans below 1 m, ratios below 0.35 and projections below 70% of length. Keep the majority within 25% of the median, requiring two distinct ways and vehicle evidence. Use the median of that cluster rounded to decimetres only below 11 m. These conservative engineering thresholds are provisional. A mapped deck can include approach slabs. This cannot establish a legal boundary or exact bank width. Offline work scales with channel segments times local bridge count. Partition further before larger imports.

Run `node --import tsx scripts/narco/generateCanalConstraints.ts` on pack revisions. [Generated witnesses](../../../../src/world/canalConstraints.json) feed [indexed matching](../../../../src/world/canalWidthEvidence.ts) through [reconstruction](../../../../src/world/reconstructionCorrections.ts). Preserve explicit widths, enclosures, previously reconciled evidence and revised shapes. Reject ambiguous simplified identities. Restore the detailed axis for admitted overview records, including unnamed ways. The Northside connector is an [archived culvert](../../../../src/world/subsurfaceWaterwayPolicy.ts). Keep it covered. No runtime network or pack-wide lookup.

[Hydrology](../../../../src/world/narcoHydrology.ts), [map](../../../../src/ui/mapVectorOverlay.ts) and [channel sections](../../../../src/planet/channelTopology.ts) share this evidence. Extracting bank and spatial indexing from [corridor topology](../../../../src/planet/chunkCorridorTopology.ts) brought the latter below 500 governed lines. The corridor applies the ordinary pedestrian allowance of 0.15 m to footbridge bank cuts. A 2.2 m vehicle allowance previously removed additional wall. [Landing planner](../../../../src/planet/footbridgeLandings.ts) runs before road and junction registration. A short straight canal crossing with both ends nearest the same section can substitute a surviving dry approach for an excavated endpoint only within 25 cm of the bank estimate. Ambiguous heights are discarded. [Deck grading](../../../../src/planet/canalFootbridgeGrade.ts) retains its grade separation and path checks. Initial North Front grade 3.78% failed the 2% gate. Final 0%. No change to controls or source footprints. Revert this release together to roll back.

### Reproduction and limitations

[Geometry runner](../../../../scripts/validateGeometry.mjs) invokes [archive check](../../../../tests/canal-constraints.ts) and [footbridge mesh and support](../../../../tests/canal-footbridge.ts). Run each manual fixture with `node --import tsx tests/<name>.ts`. [canal-player](../../../../tests/canal-player.ts) drives the real controller at 60 Hz with injected W and heading, local building colliders and barriers. Six runs reached within 6.5 cm, with no missing support in 1,262 ticks. [city-road-graph](../../../../tests/city-road-graph.ts) tests exact connectivity. [city-landing-smoke](../../../../tests/city-landing-smoke.ts) tests interior vehicle deck positions for same-level support. [city-road-support](../../../../tests/city-road-support.ts) probes whole source ways at approximately 20 cm intervals with one resident registry. This is discontinuous vertical sampling, excluding wall steering. [city-frontage-review](../../../../tests/city-frontage-review.ts) compares finite strip contacts including touches, excluding buried channels from both effective counts. No new pairs. 17,902 building IDs reviewed. Raw conflicts may include legitimate tight frontage. No parcel boundaries inferred. No citywide visual or GPU sign-off.

R232-D1 · Excessive canal carve. Partial. 13 estimated profiles from 97 packs. Northside contacts 36 → 16. Surveyed banks unknown. See tests/canal-constraints.ts and tests/city-frontage-review.ts.
R232-D2 · North Front 3.78% landing regression reproduced during development. Fixed on CPU with surviving approach grade. All six walks passed. Retest side contacts and rail alignment in graphics.
R232-G1 · #34 still open. Identical 3,992 missing pavement stations on 57 ways, including 24 now on dry terrain instead of a canal bed. Three isolated roads, 69 unresolved clearance decisions. No invented connectors or parcel edits.
R232-V1 · #35 verify Mortuary end cap, bank returns, exposed foundations, Daly approach slabs and close frontage at North Front and Eve. Check both banks from above and at street level after reload. GPU, frame timing, deployed traversal and owner review pending.
R232-V2 · Prior Colón, terrain coverage, streaming and overseas acceptance remain open. No source expansion.
Inherited 139 requirements, 118 aliases, 8 partial, zero formally accepted. No measured milestone percentage or ETA.
