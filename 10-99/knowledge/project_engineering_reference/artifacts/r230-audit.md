# R230 · Bridge landing and frontage audit

[Hub](../README.md) · [R227](r227-release-audit.md) · [R228](r228-handoff-audit.md) · [R229](r229-admission-audit.md) · [R229 dependency map](r229-map.md) · [Changelog](../../../../CHANGELOG.md) · [Tracker](quality-register.md) · [Roadmap](physical-world-roadmap.md)

[Audit and decisions](r230-audit.md) · [Evidence](r230-validation-evidence.txt) · [Contact pairs](r230-frontage.jsonl) · [Full register](milestone-1-master-repair-register-r230.txt) · [Map](generated-file-map.md)

## R230 · 0.1.158-alpha · 15 December 2026 · Belize

Cumulative commit round after R228 and R229. Implemented deck ownership, finish and marking corrections plus ground path building exclusions. In 27 archived cells, 1,468 sampled vehicle deck interiors had 351 ordinary road/culvert and 710 junction duplicate hits before repair. Both counts now zero. All 92 source bridge ends share a node. Of five ways outside the main component, two have external neighbours. Three service ways require source review. Keep 69 minimum-width conflicts, 116 road centre and 137 canal footprint pairs under review. No survey or parcel edits. R228 and R229 CPU regressions pass, including both prior terrain timeouts. Application types, units, build, packaged integrity and 246 individual geometry entries passed after recovery and retests. Interactive travel blocked by WebGL 2. Hosted release, performance and owner acceptance remain separate. R231 starts staged round 1/2, R232 round 2/2, R233 next scheduled commit unless superseded.

### Baseline and evidence

GitHub engineering/smoke-remediation parent c9a4fa78079934b6526a3fc65f66ff43f6653850, tree 383d660b3653cb78eef3e86e724f917896a00987. No push Actions runs returned. Cloudflare Worker ac680b73-2e04-4b4b-bca3-424fff37ed39 at 100% before publication, matching the R229 record. One enabled hourly release monitor, America/Belize. GitHub's R158 migration and [path gate](../../../../scripts/validateKnowledgePaths.mjs) prohibit a second legacy knowledge tree. This audit updates the tracked hub in place.

The R229 cumulative archive passed all 18 original Git blob and 28 overlay SHA-256 checks. The local build combined recovered project files, pinned GitHub files and verified local lock payloads. This was a reconstruction, not an independent clean checkout or npm ci. Release tree uses the unchanged GitHub parent plus only the reviewed paths. No production data or dependency upgrades. TypeScript 7.0.2, Three 0.186.1, BVH 0.9.18. Both previous timeout suites completed. GPU performance remains unmeasured. The production bundler reports large chunks.

### Owner recordings · sampled visual evidence on 0.1.157-alpha

The video tool rejected local references. Local decoding sampled every 12 seconds plus targeted stills. No audio inference. Raw recordings remain private. The evidence file identifies them by SHA-256.

| Recording and elapsed time | Observation | Acceptance action |
|---|---|---|
| 103944 · 00:18–01:06 | Southern Foreshore toward North Front, exposed banks and underside views during flight | Compare ground-level and flight camera states against terrain and walls |
| 103944 · 01:42 | Swing Bridge avatar partly obscured by paving during jump | Repeat on foot with actual height and collision telemetry |
| 103944 · 02:42–03:06 | Craig Street overhead road ends and building spacing before satellite comparison | Check original alignments and setbacks against licensed plan data |
| 104632 · 00:30 | Eve Street, narrow deck stripe and interrupted sidewalk edges | Check both approaches and walkways |
| 104632 · 00:54 | Barrack Road, dark striped rectangle entering pale junction | Check material continuity, duplicate support and deck edge |
| 104632 · 01:42 | New Road, structure extends over exposed canal edge | Verify foundation and true canal profile before changing land |

### Decision and ownership

A blanket junction fan previously ignored bridge and culvert triangles. Ordinary approach extensions could also enter the deck. Preserve existing coordinates and subtract only the compatible finite surface. [Deck clipping](../../../../src/planet/deckGradeClip.ts) indexes real bridge support including foreign resident geometry reconstructed into disposable buffers. Each approach triangle supplies its own plane. Clip the deck to ±0.35 m relative grade, the existing junction tolerance. Snap horizontal round-trip differences below 0.1 micrometre at common vertices. [Pavement clipping](../../../../src/planet/civilPavementClip.ts) preserves the original plane. [Junction fill](../../../../src/planet/junctionGapGeometry.ts) subtracts compatible surfaces. The [road builder](../../../../src/planet/chunkRoadBuilder.ts) uses residuals for mesh, support and paint. Missing adjacent source context, arbitrarily close separate levels, other road-road overlaps and circular cores remain limitations.

```mermaid
flowchart TD
  Bridge[Vehicle bridge triangles] --> Index[Deck grade index]
  Bridge --> Fan[Junction grade filter]
  Index --> Road[Approach residual]
  Rings[Building rings] --> Road
  Rings --> Walk[Exterior path residual]
  Road --> Paint[Paint clipping]
  Road --> Output[Mesh and support]
  Fan --> Output
  Walk --> Output
```

The [bridge builder](../../../../src/planet/chunkBridgeBuilder.ts) previously emitted unconditional white stripes and the caller always supplied asphalt. Use [source finishes](../../../../src/planet/roadSurfaceAppearance.ts) and [marking eligibility](../../../../src/planet/roadMarkingPolicy.ts). Barrack and New Road carry concrete tags. Eve Street carries asphalt. The independent [parity test](../../../../tests/bridge-parity.ts) requires concrete for both archived concrete bridge fixtures and retains the original drift and negative checks.

Vehicle tops already subtracted building rings. Independent outdoor paths bypassed them, including [split pedestrian windows](../../../../src/planet/roadFootwaySpans.ts). Reserve actual occupied rings in both paths without creating indoor, stair or overpass cuts. Native crossing ownership remains separate. No building downsizing, cadastral inference or wet foundation fill. [Unit controls](../../../../tests/deck-grade-clip.ts) cover coincident, sloping, separated and foreign decks, paint, materials and a building edge.

### Limits and next work

Run the [landing smoke](../../../../tests/city-landing-smoke.ts), [source graph](../../../../tests/city-road-graph.ts) and [frontage review](../../../../tests/city-frontage-review.ts) with node --import tsx from repository root. Cells r87–92, c53–59 in packs r8_c5 and r9_c5 form an engineering window, not municipal limits. 27 present records include duplicate cross-cell references. Full source ways count once. The deck test samples each cell independently, excluding triangle edges. It does not prove continuous traversal. The graph ignores direction and grade. The source review compares conservative local ribbons against rings before final clipping. Its centre strip extends 1 cm each side. The 1,583 road, 206 path and 137 canal pairs include contacts, potential legitimate overhangs and provisional widths. The 116 centre contacts are a subset. The 69 minimum-width cases use a different eligibility test. Do not add these numbers together.

Next resolve source conflicts using independent surveyed boundaries and bank evidence, verify pedestrian transitions, inspect under-deck camera and repeat traversal with WebGL 2. Check owner transfer, different arrival orders and vehicle width. The cloud browser failed before world entry on two attempts. Local Chromium launcher had no executable and remote loopback did not serve the build. No FPS, owner or player acceptance claimed. Static inventory retains prior edges with incremental import updates. Runtime relationships shown here are partial. Legacy chunkCorridorTopology.ts remains over the file gate. Extract water topology and grade assignment behind parity tests in a separate refactor. Current road builder stays below 500 governed lines, with future separation of marking emission advisable.
