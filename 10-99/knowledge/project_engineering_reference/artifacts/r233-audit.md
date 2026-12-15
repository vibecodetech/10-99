# R233 · Canal banks and bridge openings

[Hub](../README.md) · [R232](r232-audit.md) · [R231](r231-audit.md) · [R230](r230-audit.md) · [Roadmap](physical-world-roadmap.md) · [Tracker](quality-register.md) · [Operations](operations.md) · [Changelog](../../../../CHANGELOG.md) · [Hosted evidence](https://github.com/vibecodetech/10-99/issues/35) · [Road conflict register](https://github.com/vibecodetech/10-99/issues/34)

## R233 · 0.1.161-alpha · 15 December 2026 · Belize

Explicit Repair & Commit overrides staging. Shared canal bank corners and grades, solid wall mask coverage, physical coping support and skew-aware provisional canal bridge seats. New Road measured 7.10 m between submerged abutments along the span. Visual confirmation, wall sides and approach ownership remain open. Next staged rounds R234 and R235, then R236 commit unless explicitly superseded.

[Audit](r233-audit.md) · [Evidence](r233-validation-evidence.txt) · [Complete register](milestone-1-master-repair-register-r233.txt) · [Code map](generated-file-map.md)

### Previous task and new recording

Screen Recording 2026-12-15 164516.mp4, 149.97 seconds, HUD v0.1.160-alpha. Five-second samples across the recording plus stills at 8, 42, 72, 110 and 132 seconds. SHA256 in evidence. R230 tested deck overlays. R231 joined only the wet surface and bed at compatible bends. R232 narrowed generic canal estimates. None aligned every concrete end, raster and walking surface.

| Elapsed | Observed | Interpretation and next check |
|---|---|---|
| 00:02–00:13 | Mortuary Lane terminal, green bank slivers, view under terrain in flight | Flight can enter geometry. Inspect the end contour separately from ground movement. |
| 00:17–00:34 | Eve area bridge, railing and path ends | Retest landing alignment above and at water level. |
| 00:37–00:53 | Daly Street repeating triangles and open bends | Compare both faces at different camera distances and after patch recentering. |
| 01:07–01:17 | New Road concrete and columns inside the channel | Check submerged opening and sidewalk joints. |
| 01:32–02:30 | North Front suspended walkway, flight disabled, descent into water and return to bank | Video alone cannot distinguish stepping beyond a deck from losing collision. Test both deck edges, coping and path-to-land transition. |

### Decisions and ownership

[Topology](../../../../src/planet/channelTopology.ts) now retains source-vertex bank grades on ordinary canals through [corridor types](../../../../src/planet/chunkCorridorTypes.ts). [Wall planning](../../../../src/planet/channelBankSections.ts) consumes [shared ribbon sections](../../../../src/planet/channelRibbonJoins.ts). Only compatible, unobstructed bends with less than 49% longitudinal consumption on both sides receive a miter. Reject the pair together if a coping corner would fold or cross an opening. [Emission](../../../../src/planet/chunkChannelGeometry.ts) shares axes between lower walls, upper walls, coping and railing end coordinates. [Terminal](../../../../src/planet/canalTerminalGeometry.ts) follows the same vertex datum where authorized. No extra terminal inferred.

[Bank prisms](../../../../src/planet/channelBankProfile.ts) return actual top vertices. [Coping support](../../../../src/planet/canalCopingSupport.ts) projects the exact two triangles to WGS84 and ASL. The existing [urban props](../../../../src/planet/chunkUrbanPropsBuilder.ts) and [chunk publication](../../../../src/planet/chunkGpuCandidate.ts) register the support with [collision](../../../../src/planet/worldCollisionSystem.ts). Walking can reach the narrow tops, spawning excludes them. No invisible lateral barriers added.

[Local mask](../../../../src/planet/localCanalMask.ts) previously used a [square wet base](../../../../src/planet/canalMaskFootprint.ts) for every bend. A nearest pixel at 620 m / 2048 has up to 21.41 cm centre-to-corner error. A 48 cm wall covers just 2.4 cm inside the water edge. [Mask polygons](../../../../src/planet/canalMaskSections.ts) now follow actual ribbon miters and overlap only emitted upper walls to their centrelines, preserving asymmetric openings. The existing pixel snapshot remains shared by terrain and ocean shaders and CPU terrain rejection. No resolution increase. Extra polygon work scales with open spans. Narrow walls, local frame tolerances and canvas antialiasing still need GPU inspection.

[Vehicle builder](../../../../src/planet/chunkBridgeBuilder.ts) previously fell back to 2.2 m deep abutments and centre columns above the [short-span limit](../../../../src/planet/shortBridgeSupportPlan.ts). [Canal seats](../../../../src/planet/canalBridgeSupports.ts) only extend planning to generic straight crossings above 6 m up to 12 m. A first 85% transverse threshold missed the archived diagonal New Road span. Use the R232 70% projection guard plus finite corner clearance and a half-deck bearing floor. Exclude ambiguous intersections and preserve reviewed structures. Remaining 80% minimum refers to the longitudinal opening, not channel navigability. No deck elevation, input, building, parcel, raw pack or network changes. Revert the release as one unit to roll back.

### Reproduction

[Geometry runner](../../../../scripts/validateGeometry.mjs) executes [bank seam tests](../../../../tests/canal-bank-seams.ts) with corner, raster displacement, dry cut, collision, spawn and skew controls. Run the following offline with `node --import tsx tests/<name>.ts`.

- [city-canal-banks](../../../../tests/city-canal-banks.ts) checks emitted vertices and New Road submerged stations. Planner candidates include special structures whose builder keeps its original design.
- [canal-player](../../../../tests/canal-player.ts) registers coping and channel rails in addition to the earlier roads and buildings. Six W-key controller crossings at 60 Hz. No graphics or free-flight simulation.
- [city-landing-smoke](../../../../tests/city-landing-smoke.ts), [city-road-support](../../../../tests/city-road-support.ts), [city-road-graph](../../../../tests/city-road-graph.ts) and [city-frontage-review](../../../../tests/city-frontage-review.ts) retain R232 bounds and definitions. The road sweep measures road builders separately from coping.

R233-D1 · Daly Street green slivers. CPU polygon coverage passed 720 displacement controls including 334 old wet-side leaks. Real GPU aliasing, narrower banks and final contour remain unverified.
R233-D2 · Canal bends. 259 compatible joins among 492 city segments. Ambiguous turns and bank cuts intentionally remain independent. Inspect both bank returns at road edges.
R233-D3 · Coping. 1,778 support triangles checked against visible geometry. Six CPU controller walks passed with coping, rail and building registration. Side-wall collision and falls beyond the actual top require separate review.
R233-D4 · New Road. Generic intermediate canal support planning verified on an 8.70 m skew crossing. Seats remain provisional. Check the underside, deck joints and road approaches visually.
R233-G1 · Previous #34 and #35 stay open. Verify North Front path over water, Eve Street landing ownership, Mortuary Lane terminal, exposed foundations, property evidence and remaining road gaps. Preserve mapped footprints and axes.
R233-G2 · Retain all earlier terrain, Colón, source, streaming and owner acceptance gates. Inherited 139 requirements, 118 aliases, 8 partial, zero formally accepted. No verified milestone percentage or ETA.
