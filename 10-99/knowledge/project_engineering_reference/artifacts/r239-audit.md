# R239 · Continuous channel cutouts and R238 movement integration

[Hub](../README.md) · [Register](milestone-1-master-repair-register-r239.txt) · [Evidence](r239-validation-evidence.txt) · [Map](generated-file-map.md) · [Roadmap](physical-world-roadmap.md) · [Quality](quality-register.md) · [Handoff](continuation-state.md) · [Operations](operations.md) · [Release](../../../../CHANGELOG.md)

## Defect and scope

[Parent fe40c01](https://github.com/vibecodetech/10-99/commit/fe40c01861c020984a624f6a85427ecd88f3f885) was live as 0.1.163-alpha. The [owner annotation](r239-owner.webp) shows sawteeth near 17.4877 N, 88.1921 W in fly mode. Sampled frames of Screen Recording 2026-12-15 224828.mp4 also show exposed margins and abrupt wall ends. Original recording retained in owner Library, SHA-256 02682f6f89aa1ab84e028a80f018a0ae69dfd6e985f343c90c26d250839a954b. The 228 MiB original is excluded from Git.

[R233](r233-audit.md) added finite concrete spans. [R234](r234-audit.md), [R235](r235-audit.md), [R236](r236-audit.md) and [R237](r237-audit.md) addressed grade, refinement, overlaps and clearance. The final discard still snapped to 620/2048 m cells, independent of terrain subdivision. The CPU used a nearest bitset. Previous corner-error assumptions did not guarantee visual smoothness. The [R238 audit](r238-audit.md) separately covers controller integration and earlier failed route checks.

## Decision and data flow · Implemented

[Section construction](../../../../src/planet/canalMaskSections.ts) supplies one set of finite rings to the [grade index](../../../../src/planet/canalTerrainGrade.ts) and [buildCanalDistance](../../../../src/planet/canalMaskDistance.ts). Merge rings as intervals in both axes before measuring distance to avoid internal caps. In a 1.65 texel band, encode shortest axis distance about 0.5. Along a straight bank this distance scales linearly with perpendicular distance. Filtering reconstructs a sharp zero contour. No geometry offsets, antialiasing overlay, named-place logic, extra requests or new runtime packages.

[LocalCanalMask.rebuild](../../../../src/planet/localCanalMask.ts) publishes one detached 4 MiB red array and grade generation to a stable Three.js DataTexture. [CanalMaskPixels.contains](../../../../src/planet/canalMaskPixels.ts) reads those bytes with clamped bilinear taps. [LocalEnvironment](../../../../src/planet/localEnvironment.ts) consumes them for physical terrain, grade sampling and fragment discard. Its getCutoutState feeds [OceanSystem](../../../../src/planet/oceanSystem.ts) and the [ocean shader](../../../../src/planet/oceanPatchShader.ts). Both shaders retain red > 0.5. No gameplay controls changed. Temporary scanline costs depend on clipped spans. Four local builds of 252 sections under concurrent test load ranged from 28 to 127 ms. Profile frame stalls before performance signoff.

## Validation · Local PASS

![R237 nearest control and R239 continuous WebGL contour](r239-webgl.png)

The [WebGL2 fixture](../../../../tests/browser/canal_edge_fixture.ts) uses [six resolved segments](../../../../tests/browser/zietown_segments.json) of rw_947458857, indices 31–36 of [bz_r89_c57](../../../../public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json) via [corridor topology](../../../../src/planet/chunkCorridorTopology.ts) with both local height grids and neighbouring hydrology. Bundle with node_modules/.bin/rolldown tests/browser/canal_edge_fixture.ts --format iife --file /tmp/test.js and load as a classic script in an empty HTML body. Require document title PASS. The first framing missed part of the diagonal and then included a real bank transition. Final six-metre window stays on one finite edge, with 600 independent columns at 100 px/m. Chromium SwiftShader measured maximum adjacent vertical steps of 31 and 1 pixels respectively. Worst south-axis error fell from 295.44 mm to 6.01 mm. This is an isolated shader comparison, not a gameplay screenshot.

[Contour probes](../../../../tests/canal-edge-continuity.ts) include shared ends, reversal, overlap and dry openings. The initial two-texel encoding failed at 2.202 mm. The revised band passed the unchanged 2 mm gate with 1.827 mm maximum across 16,016 probes. [Publication tests](../../../../tests/local-canal-mask-transaction.ts) check four rejection paths and replacement. [Movement](../../../../tests/character-barrier-slide.ts) passed and Chromium at Swing Bridge recorded 3.28 m forward and 5.66 m sprint. All 256 [registered checks](../../../../scripts/validateGeometry.mjs), TypeScript, unit, world (5,382 records) and production packaging passed. Large bundle warning persists. Static map covers 1,067 files with unresolved dynamic edges left visible.

## Open verification

Check the [live manifest](https://10-99.10-99.workers.dev/release.json) against the publishing commit. Revisit both sides of Zietown Street in low flight and at ground level, cross bridge openings and repeat after patch recentering. Inspect narrow corners, separate blue margins, shoreline contact, wall ends, support and road seams. Small features can round off and hardware interpolation may differ near threshold. Full route stability, surveyed accuracy and owner acceptance remain open. Roll back by reverting the cumulative release with its version records if necessary. No persisted world changes.

### Actual game smoke

[Spawn](r239-spawn.png) and [Q flight](r239-flight.png) in the local production bundle verified Zietown Street in player mode at the annotated coordinates. Entry took 46.358 s. The adjacent blue strip and abrupt wall termination remain visible. The [software rendering policy](../../../../src/planet/xrSessionBridge.ts) uses half resolution here. These images cannot certify the original overhead camera view or hardware antialiasing. Keep R239-D2 open.
