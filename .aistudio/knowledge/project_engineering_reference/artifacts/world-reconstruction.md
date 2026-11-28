# World geography, data provenance and reconstruction specification

[Knowledge hub](../README.md) · [Source inventory](source-inventory.md) · [Governance](governance.md)

Source baseline: [14d2871](https://github.com/vibecodetech/10-99/commit/14d287150e1a1f831e7986be0b46c70c928c9fed). Requirements are normative; implementation and verification are separate.

## Layer ownership and maturity
| Layer | Owns | Must not own | Source anchors |
|---|---|---|---|
| L1 | Original GIS, OSM, elevation sources, photos, measurements, licenses, evidence | Runtime mutable world state | [scripts/narco/sourceArchive.mjs](../../../../scripts/narco/sourceArchive.mjs), [scripts/narco/osmPbfDecoder.mjs](../../../../scripts/narco/osmPbfDecoder.mjs) |
| L2 | Constructed immutable regional packages, manifest, source references, rasters, elevation, feature identity, physical reconstruction inputs | Frame-local GPU state | [scripts/narco/belizeWorldBuilder.mjs](../../../../scripts/narco/belizeWorldBuilder.mjs), [src/world/worldRegistryTypes.ts](../../../../src/world/worldRegistryTypes.ts) |
| L3 | Loaded chunk records, GPU geometry, active collision, temporary caches and diagnostics | Permanent source or constructed artifact deletion | [src/world/narcoWorldRepo.ts](../../../../src/world/narcoWorldRepo.ts), [src/planet/narcoChunk3dManager.ts](../../../../src/planet/narcoChunk3dManager.ts) |

```mermaid
flowchart LR
  S[Source archive] --> E[OSM extraction and elevation processing]
  E --> C[Construct chunks and metadata]
  C --> V[Integrity and geometry validation]
  V --> R[Publish same-origin manifest and assets]
  R --> I[IndexedDB hydration]
  I --> M[RAM and active neighborhood]
  M --> G[Render and collision]
  G --> P[Player and developer inspection]
  M -. evict inactive only .-> M
```

Construction states in worldRegistryTypes: NOT_IMPORTED, ACQUIRING, ACQUIRED, PROCESSING, RECONSTRUCTING, VALIDATING, READY, FAILED, UPDATE_AVAILABLE. This conceptual workflow does not assert every transition is implemented by a state machine. Maturity flags: planetary foundation; elevation/terrain; bathymetry/oceans; coastlines/hydrology/landcover; roads/settlements/infrastructure; buildings/environment; photorealistic refinement; live gameplay simulation readiness. Measure each independently rather than infer from presence of a package.

## Source and accuracy rules
- Record feature ID, lat/lon, datum, source date/version, acquisition date, license, checksum, coverage/resolution, original attributes, transformations, measurement uncertainty and reconstruction revision. Store original source unchanged, derived corrections separately. Keep source tags versus estimates distinguishable. No scraping or republishing protected imagery contrary to terms; archive permitted evidence or link to it.
- Evidence grades (documentation convention): surveyed/engineering measurement; authoritative source tag; derived from georeferenced measurement; photographic estimate; procedural default; unknown. Record method and uncertainty rather than imply rank proves accuracy.
- Geographic axes: WGS84 lat/lon in degrees, source tuples [lat,lon]; elevations in metres with datum explicitly stated. Source altitude versus WGS84 ellipsoid and approximate ASL must not be silently conflated.
- OSM identifiers stable across chunk duplicates. Preserve entire connected ways and assign a single active emitter where supported. Geometry may extend beyond a cell; do not trim in a way that breaks physical traversal.

## Feature reconstruction procedure
| Type | Research and dimensions | Physical acceptance |
|---|---|---|
| Roads/intersections/roundabouts | Centerline, width, lanes, junction continuity, grade, materials, traffic furniture | Continuous surface and sidewalk joins, legal openings, no overlapping false support |
| Bridges/overpasses | Deck, abutments, pillars, ramps, slope, clearance, rails and landings | Rendered triangles vs selected support, rail pushout, under-deck negative, accessible transitions |
| Buildings | Footprint, roof shape, total envelope, orientation, facade, plinth, entrance, windows, materials | Grounding, solid walls, accessible thresholds where intended; no invisible volume or arbitrary rooftop support |
| Canals/drainage | Bank and water footprint, depth evidence, culvert and cover extents, sidewalk, barriers | No land mask intrusion or false support; verify crossings and rail exclusions |
| Landmarks | Source-specific silhouette, position, base, orientation, materials, dimensions | No generic substitute accepted as final; separate actual solid geometry and visual-only parts |
| Vegetation/props/utilities | Observed distribution and height; avoid random obstructive objects | Grounded, no road/sidewalk intersections; appropriate collision and LOD |

Reference-quality acceptance requires side-by-side views from reproducible camera coordinates, feature dimension checks, mesh/collision probes, environmental fit, provenance and owner approval. Never use visual grading without evidence.

## Current Belize corridor reference anchors
- Existing [Belize City research](../../belize_city_reference_reconstruction/artifacts/research.md) is the canonical source record for the Flag Roundabout, Manuel Esquivel/Pallotti Overpass and Cleopatra White Polyclinic. Preserve exact measurements/estimates already recorded and reconcile new evidence there.
- National Flags Monument n_4946074275, 17.504275,-88.196351, roundabout w_25976873; [src/planet/nationalFlagsMonument.ts](../../../../src/planet/nationalFlagsMonument.ts). Sculpture and pole arrangement provisional; only masonry collision integrated. Do not claim surveyed dimensions or exact flags.
- Manuel Esquivel Overpass w_295708238: [src/planet/pallottiBridgeProfile.ts](../../../../src/planet/pallottiBridgeProfile.ts), [src/planet/chunkPedestrianBridge.ts](../../../../src/planet/chunkPedestrianBridge.ts), [tests/physical-corridor-surfaces.ts](../../../../tests/physical-corridor-surfaces.ts). Widths and grade estimates require field evidence and visual acceptance.
- Road ownership: [existing record](../../road-ownership.md); code [src/planet/chunkRoadOwnership.ts](../../../../src/planet/chunkRoadOwnership.ts), [src/planet/chunkResidencyPlan.ts](../../../../src/planet/chunkResidencyPlan.ts). New ownership signatures can retain unchanged inputs; historical docs are not proof of current runtime performance.
- Relevant source maps: [planet](source_maps/src_planet.md), [world](source_maps/src_world.md), [geospatial](source_maps/src_geospatial.md), [construction scripts](source_maps/scripts.md).

## Regional expansion gates
Start with Belize reference corridor and reproducible positive/negative probes. Expand to adjacent neighborhoods, remaining Belize and the Americas/Caribbean only with verified data coverage, performance and provenance. This is a proposed sequencing policy, not a dated delivery promise or percentage complete. Global baseline remains distinct from individually reconstructed places.

## Downtown physical scale audit — v0.1.8-alpha

[New source cross-section diagnostics](../../../../src/geospatial/corridorScaleAudit.ts) project immutable road and building source coordinates onto a local WGS84 tangent plane. Record length, finite nearest left/right polygon distance (null if absent), inside-source polygon IDs. Do not infer a curb or wall from an unclassified roof polygon; preserve exact IDs, compare independent geometry and use reproducible cross-sections. [Regression](../../../../tests/downtown-scale.ts) compares source and render-frame length to independent GeographicLib reference (Albert 555.0009365 m, Bishop 214.8850199 m), checks projected real Bishop road mesh width and standing rig bounds, negative compression and synthetic containment/open controls. Known raw-source Albert conflicts are explicitly OPEN even when the detection test passes. New exact legacy Bishop provisional envelope 5.5 m versus stored 4 m, constrained by min sampled side gap ~4.24 m with 1.15 m sidewalk and 0.25 m reserved margin each side; not surveyed or exhaustive. Original geographic records immutable; no global scale transform. [Overlay](../../../../src/world/reconstructionCorrections.ts), [paint policy](../../../../src/planet/roadMarkingPolicy.ts), [research](../../belize_city_reference_reconstruction/artifacts/research.md). Require independent georeferenced imagery/curb and wall records before relocating footprints or street axes; distinguish actual roof canopy and walkable arcades. Camera FOV, terrain geometry, physical dimensions and traversal independently accepted. CI pending; owner acceptance FAIL.

## Albert Street mapped sidewalk evidence (v0.1.9-alpha)

[Exact legacy evidence](../../../../src/world/albertStreetEvidence.ts) links two positive footway identities to [facade clearance](../../../../src/planet/buildingRoadClearance.ts) and known source conflict notes in [building output](../../../../src/planet/chunkBuildingBuilder.ts). [Audit](../../../../src/geospatial/corridorScaleAudit.ts) now includes interpolated source coordinates, and [regression](../../../../tests/albert-street-evidence.ts) samples recorded latitude window and verifies actual builder warning without changing original collider ring. Only speculative entrance projections restricted; existing walls, speculative eaves and other details not comprehensively cleared. Trial polygon clipping rejected as not independently supported; independent georeferenced ground-wall/curb observations required. See [research](../../belize_city_reference_reconstruction/artifacts/research.md). CI and owner acceptance pending.

## Provisional Albert physical repair (v0.1.10-alpha)

Source provenance and exact feature/segment records: [canonical research](../../belize_city_reference_reconstruction/artifacts/research.md), [reproducible derivation](../../../../scripts/narco/deriveAlbertFrontage.mjs), [derived data](../../../../src/world/albertFrontageOverlayData.ts), [source guard](../../../../src/world/albertFrontageOverlay.ts). 32 source-constrained inferred ground envelopes; no raw asset mutation, no global scaling. Four footprints retain <50% of original area; explicit survey uncertainty. Same derived polygon drives [mesh and solid collider](../../../../src/planet/chunkBuildingBuilder.ts), [commercial frontage](../../../../src/planet/albertStorefront.ts) and [surface helpers](../../../../src/planet/chunkBuildingSurfaces.ts). Source mismatch disables exact overlay with inspector status. [Road builder](../../../../src/planet/chunkRoadBuilder.ts) delegates continuous lowered Albert crossing aprons to roadSidewalkSpans.ts; red material provisional. [Actual-pack regression](../../../../tests/albert-frontage-repair.ts) verifies independent polygon cross-sections, projected road/sidewalk/building buffers, collision support and raw negative control; flat terrain isolate, real city validation still required. Preliminary source-only 3713 probes clear. Do not imply geographic/visual completion. CI pending.

## Curb paint, environmental details and named buildings (v0.1.11-alpha)

[Paint helper](../../../../src/planet/curbEdgePaint.ts) uses the existing road-facing inner sidewalk boundary, 0.12 m top lip and vertical riser; [sidewalk spans](../../../../src/planet/roadSidewalkSpans.ts) preserve concrete mesh/support and skip fully lowered paint; standalone paths remain neutral. [Roundabout](../../../../src/planet/chunkRoundaboutBuilder.ts) same island envelope, narrow outer lip material. [Prop polygon clearance](../../../../src/planet/propBuildingClearance.ts) local hash uses original source footprint and reserves canopy radius, used by [urban props](../../../../src/planet/chunkUrbanPropsBuilder.ts) and [resident biome occupancy](../../../../src/planet/narcoChunk3dManager.ts). Urban tree ground sampled at actual candidate; no surveyed tree positions. [Building identity](../../../../src/world/buildingIdentity.ts) uses explicit footprint name first, uniquely contained facility node only for unknown building and rejects ambiguity; [wall signs](../../../../src/planet/buildingNameSigns.ts) batched local geometry and atlas resources disposed by manager; [facade detail](../../../../src/planet/buildingFacadeDetail.ts) shallow window joinery/storey bands and corrected shutters. [Importer](../../../../scripts/narco/namedFacilityKind.mjs) extends source tags in belizeOsmExtractor.mjs for future acquisitions; legacy package unchanged. Downtown chunk bz_r89_c58 contains 1718 footprints, 208 named. Actual named source is not a current business verification. See [research](../../belize_city_reference_reconstruction/artifacts/research.md). [Regression](../../../../tests/urban-detail-repair.ts) actual-pack paint ratio, independent second footway, source identity and ambiguity, name signs, trim, actual foliage clearance, importer controls. CI pending.

## v0.1.13-alpha — intersections and inhabitable building transition

Owner recording 140.43 s (2026-11-27 23:58 Belize, v0.1.11-alpha) shows concrete sidewalks crossing intersections, generic frontage and later aerial views of poor junction alignment. [Finite crossing intervals](../../../../src/planet/roadCrossingIntervals.ts) now calculate side-specific finite cuts for direct oblique vehicle intersections; [span emitter](../../../../src/planet/roadSidewalkSpans.ts) uses asphalt for fully lowered Albert spans and [paint](../../../../src/planet/roadCrossingPaint.ts) for detected cuts only, with existing support triangles and no paint collider. No claim of surveyed markings, all T-junctions, standalone paths or real-terrain completion.

[Princess evidence](../../../../src/world/princessHotelEvidence.ts): exact legacy b_295732805 (bz_r90_c58, pack r9_c5), source 7 m height without explicit height/level provenance, original 23-point closed ring and center unchanged. Six reported floors, 160 reported rooms and elevator; 20.2 m provisional total massing estimate, not measured. Legacy polygon may include lower casino/annex wings; whole envelope is temporary, not claimed accurate. [Interior shell](../../../../src/planet/buildingInteriorShell.ts) provides inferred ground hall, floor and ceiling triangulation, 2 m by 2.35 m open door on selected primary facade, finite wall barriers and exact floor triangles; upper mass retains solid collision. [Building builder](../../../../src/planet/chunkBuildingBuilder.ts), [GPU manager](../../../../src/planet/narcoChunk3dManager.ts), [collision](../../../../src/planet/worldCollisionSystem.ts) wire real geometry/support. No functional elevator, stairs or room plan. [Regression](../../../../tests/hotel-crossings.ts) actual pack and independent mesh probe; CI pending. Owner rule in governance.md: every new building must be inhabitable at correct real scale, source-backed interiors; existing proxies are migration backlog, not accepted. Full interior streaming/vertical traversal design remains open.


## v0.1.14-alpha — global reality-first policy, partial implementation
[Crossing intervals](../../../../src/planet/roadCrossingIntervals.ts), [topology](../../../../src/planet/chunkCorridorTopology.ts), [footway emission](../../../../src/planet/roadFootwaySpans.ts) remove conflicting non-bridge pedestrian ribbons at transverse vehicle overlaps. Same emitted triangles drive support. Surveyed paint, actual miters, tunnel metadata and cross-chunk parity remain open. [Entry eligibility](../../../../src/planet/buildingEntryPolicy.ts) is location/name independent, checks opening clearance and terrain threshold and reports unresolved solid fallback. Existing hotel pilot remains provisional. [Envelope allocation](../../../../src/planet/buildingEnvelope.ts) reserves feasible reported storey height without inflating total. [Regression](../../../../tests/reality-first.ts) covers global fixtures, cut geometry and unsafe thresholds. No complete room, staircase, elevator, L2 constructed interior or on-demand interior streaming implementation; all are required for reference-quality acceptance.
