/**
 * R248 waterway constructionMetric is written by channelTopology.ts and consumed by canalMaskSections.ts; legacy synthetic fixtures may omit it.
 * R242 junctionFoundationDepths written by channelTopology.ts and read by chunkChannelGeometry.ts; depth in legacy ASL metres.
 * R241 waterwayJunctionBreaks: channelTopology.ts writes; channelBankSections.ts, chunkChannelGeometry.ts, canalBankCutFace.ts, canalTerminalGeometry.ts read. See r241-waterway-junction-audit.md.
 * 10-99 System B — Infrastructure Corridor Topology Types and Shared Metric Math
 *
 * Purpose:
 *   Defines authoritative shared data structures for resolved road corridors,
 *   junctions, roundabouts, central medians, canal culverts, and waterway
 *   segments, plus pure 2D intersection/distance math and dual-carriageway
 *   historical median data contracts; production inference is dividerEdgeCells.ts.
 * Responsibilities:
 *   - Export strongly typed corridor specs shared by road, urban-props, and
 *     diagnostic overlay builders.
 *   - Source node keys preserve packaged six-decimal precision (~0.11 m latitude).
 *   - Re-export roadDimensionPolicy.ts width resolution; provide elevation-layer helpers, 2D segment
 *     intersection math, and dual-carriageway central median pairing.
 * Dependencies:
 *   - `../world/worldRegistryTypes.ts`, `./chunkRoundaboutBuilder.ts`.
 *   - finiteSidewalkVehicleCut.ts (type-only exact intersections; roadSidewalkSpans.ts consumer).
 * Invariants:
 *   - Math helpers are pure; median resolution mutates caller-owned edge modes
 *     and normalized break arrays, never archived source data; no network calls.
 * Limitations:
 * v0.1.58 medianPairPolicy.ts bounds pairing to same named/ref opposing finite segments.
 * v0.1.56 reject solid paired medians on either roundabout approach.
 * v0.1.81 finite inner sidewalk exclusion remains active across the approach
 * boundary; solid island inference still excludes the roundabout zone.
 * Owns caller-provided edge modes and breaks; tests short-median-continuity.ts.
 * v0.1.82 allow finite candidates near measured circular cores; the topology
 * caller clips the complete core before caps/joins. Without ring evidence,
 * retain old exclusion. No source movement, survey or IO. Candidate.
 * v0.1.111 carries upstream pairedSinglePassage evidence to marking policy.
 * legacyPairedWidthPeers carries reciprocal broad identity to physical divider
 * grouping and finite side ownership, separate from narrow passage/traffic semantics.
 * v0.1.105 distinguishes physical through sections from non-junction continuations.
 * roadContinuationNodes.ts assigns; roadMiterSection.ts selects by actual owner.
 * v0.1.102 production dividerEdgeCells.ts owns area inference; the legacy
 * pairing implementation has been removed from this module and preserved
 * only in tests/legacy/legacyMedianPairing.ts for historical regression.
 * v0.1.98 medianSegmentIndex.ts exact bounded broad phase; preserve finite
 * 5–25cm source subdivisions only when both final seams validate.
 * Tests median-continuity-bounds.ts.
 * v0.1.90 MedianStripSpec.polygonClips carries finite L3 obstacle polygons.
 * v0.1.96 explicit closed circular cores also qualify for finite approach
 * candidates; identical core ownership in road, pedestrian and median clipping.
 * Depends on roundaboutCurvePlan.ts; tests compact-roundabout-ownership.ts.
 * v0.1.96 retain actual finite paired intervals for roadMarkingPolicy.ts;
 * tests paired-carriageway-paint.ts. No traffic rules or lane-count claim.
 * v0.1.87 medianWideningPolicy.ts extends finite corroborated widening profiles;
 * source station graph rejects unanchored wide gaps. v0.1.100 medianCandidatePartition.ts
 * reconciles overlapping projections of adjacent opposing source chords at a
 * common owner station; tests median-station-partition.ts.
 *   - Dual-carriageway pairing operates within the supplied chunk road array.
 * v0.1.63 medianStationJoin.ts: retain exact owner/opponent station identity for
 * finite median seams; clipping removes station metadata at new cut endpoints.
 * v0.1.67 medianSpanLengthPolicy.ts retains short source candidates; tests short-median-continuity.ts.
 * v0.1.68 medianTaperProfile.ts defines narrow finite width profiles, maximum width bounds;
 * tests narrow-median-taper.ts. No change to source road coordinates.
 * v0.1.74 medianPairPolicy.ts checks finite road surface grade before median or inner-sidewalk mutation; tests narrow-median-taper.ts. Existing combined type/resolver file remains decomposition debt.
 * v0.1.71 roundaboutSidewalkIntervals marks side-clipped exterior approaches;
 * roundaboutApproachSidewalks.ts writes, chunkRoadBuilder.ts reads.
 */

// Compatibility export for existing topology, clearance and diagnostic callers.
export {getEffectiveRoadWidth} from './roadDimensionPolicy.ts';
import {resolveWaterwayDimensions} from '../world/waterwayDimensions.ts';
import type {NarcoRoad, NarcoWaterway} from '../world/worldRegistryTypes.ts';
import type {WaterwayRailProfile} from '../world/waterwayRailPolicy.ts';
import type {DetectedRoundabout} from './roundaboutDetection.ts';

export interface CorridorVertex {
  e: number;
  s: number;
  y: number;
  rawElev: number;
  curveDrop: number;
  lat: number;
  lon: number;
  key: string;
  overCanal: boolean;
}

export interface JunctionNodeInfo {
  /** Unambiguous same-street endpoint seam, not a vehicle intersection. */
  continuation?:import('./roadContinuationSection.ts').RoadContinuation;
  /** Unique through-road geometry at a real multi-road junction. Does not
   * suppress junction pads, pedestrian cuts or the third vehicle leg. */
  throughSection?:import('./roadContinuationSection.ts').RoadContinuation;
  key: string;
  count: number;
  maxHalfW: number;
  y: number;
  rawElev: number;
  lat: number;
  lon: number;
  e: number;
  s: number;
  maxLayer: number;
  insideRoundabout: boolean;
}

export interface RoundaboutEnvelope {
  roadId: string;
  /** Complete stitched ring membership; roadId is the single mesh owner. */
  sourceRoadIds?:readonly string[];
  info: DetectedRoundabout;
  /** Shared circular-core plan; legacy fixtures may omit it. */
  curve?:import('./roundaboutCurvePlan.ts').RoundaboutCurvePlan;
  halfW: number;
  layerY: number;
  innerRadiusM: number;
  outerRadiusM: number;
  exclusionRadiusM: number;
  ringAslM: number;
  ringLocalY: number;
}

export interface MedianStripSpec {
  roadId: string;
  /** v0.1.102 production cell: both actual facing pavement-edge owners.
   * This record is an affine footprint chart, never an independently rounded strip. */
  dividerBoundaryOwners?:readonly [string,string];
  /** Source station provenance, retained only on uncut endpoints. */
  startStation?:import('./medianStationJoin.ts').MedianStation;
  endStation?:import('./medianStationJoin.ts').MedianStation;
  /** Actual finite source subdivision below the ordinary 0.25m gate. */
  tinyContinuity?:boolean;
  /** Shared turf eligibility from both actual neighboring endpoint profiles. */
  startTurfJoin?:boolean;
  endTurfJoin?:boolean;
  /** Rounded exposed ends, assigned after all clipping. */
  roundStart?:boolean;
  roundEnd?:boolean;
  /** Exact shared boundary cross-sections after final clipping. */
  startJoin?:import('./ribbonBoundaryJoin.ts').RibbonBoundaryJoin;
  endJoin?:import('./ribbonBoundaryJoin.ts').RibbonBoundaryJoin;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  lat1: number;
  lon1: number;
  lat2: number;
  lon2: number;
  /** Maximum width for conservative bounds; optional finite varying profile. */
  widthM: number;
  taper?:import('./medianTaperProfile.ts').MedianTaper;
  /** Finite corroborated widening profile; shorter terminal rounding. */
  wideningDivider?:boolean;
  /** v0.1.90 actual finite exclusion polygons for complex divider emission. */
  polygonClips?:readonly import('./medianPolygonPlan.ts').MedianPolygonClip[];
  yStart: number;
  yEnd: number;
  aslStart: number;
  aslEnd: number;
  roadName: string;
}

export interface CulvertCrossingSpec {
  roadId: string;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  lat1: number;
  lon1: number;
  lat2: number;
  lon2: number;
  halfW: number;
  deckStartY:number;
  deckEndY:number;
  deckStartAsl:number;
  deckEndAsl:number;
  pedestrian:boolean;
  yellowRail:boolean;
  waterY: number;
  roadName: string;
}

export interface ResolvedWaterwaySegment {
  waterwayId: string;
  kind: 'river' | 'canal' | 'drain';
  a: {e: number; s: number; lat: number; lon: number; elev: number};
  b: {e: number; s: number; lat: number; lon: number; elev: number};
  len: number;
  ux: number;
  uz: number;
  nx: number;
  nz: number;
  halfW: number;
  waterY: number;
  /** R248 original construction metric; inverse WGS84 offsets for terrain contact. */
  constructionMetric?:Readonly<{metersPerLat:number;metersPerLon:number}>;
  /** Elevated channel endpoints (legacy field name); coastal ribbon otherwise. */
  inlandRiver?:{startWaterY:number;endWaterY:number;startAsl:number;endAsl:number};
  /** Shared elevated and canal bank heights via channelTopology.ts (R233, tests/canal-bank-seams.ts, r233-audit.md); legacy flat segment fixtures omit this. */
  bankProfile?:{startTopY:number;endTopY:number;startTopAsl:number;endTopAsl:number};
  bankTopY: number;
  bankTopAsl: number;
  curveDrop: number;
  /** Normalized [t0, t1] intervals along segment where roads/bridges cross cleanly. */
  crossingBreaks: Array<[number, number]>;
  /** Finite road clearance affects only the bank actually intersected, including oblique approaches. */
  bankBreaks?:{left:Array<[number,number]>;right:Array<[number,number]>};
  /** R241: finite compatible wet-footprint cuts, separate from road reservations. */
  waterwayJunctionBreaks?:{left:Array<[number,number]>;right:Array<[number,number]>;endOpen:boolean};
  /** R242 adjacent deeper bed, only for retained foundation ends. */
  junctionFoundationDepths?:{left:readonly import('./waterwayJunctionOpenings.ts').JunctionFoundationCut[];right:readonly import('./waterwayJunctionOpenings.ts').JunctionFoundationCut[]};
  /** Normalized evidence profile; null is explicitly unresolved. */
  rail?:WaterwayRailProfile|null;
  /** Explicit source evidence; undefined is unknown, not open. */
  drainEnclosure?:'open'|'covered';
  /** Covered roadside drainage span, at the adjacent walkable surface elevation. */
  drainCover?: {startY:number;endY:number;startAsl:number;endAsl:number};
}

export type LateralEdgeMode = 'sidewalk' | 'median' | 'none';

export interface ResolvedRoadCorridor {
  road: NarcoRoad;
  pts: CorridorVertex[];
  width: number;
  halfW: number;
  layerY: number;
  isFootway: boolean;
  isMajor: boolean;
  isResidential: boolean;
  roundabout: RoundaboutEnvelope | null;
  leftEdgeMode: LateralEdgeMode[];
  rightEdgeMode: LateralEdgeMode[];
  /** Normalized [t0, t1] breaks along each segment where crossing roads interrupt the sidewalk. */
  /** Vehicle-owned intervals on standalone pedestrian ways. */
  footwayVehicleCuts?: Array<Array<[number, number]>>;
  leftSidewalkBreaks: Array<Array<[number, number]>>;
  rightSidewalkBreaks: Array<Array<[number, number]>>;
  /** Exact vehicle intersections paired with the SAME interval objects.
   * Conservative consumers retain the interval; only the polygon mesh may
   * reclaim its uncovered area. Other interval owners are never discarded. */
  leftSidewalkPolygons?:Array<Array<import('./finiteSidewalkVehicleCut.ts').FiniteSidewalkIntersection>>;
  rightSidewalkPolygons?:Array<Array<import('./finiteSidewalkVehicleCut.ts').FiniteSidewalkIntersection>>;
  segIsCulvert: boolean[];
  segInRoundaboutZone: boolean[];
  /** Finite opposing carriageway evidence, independent of sidewalk or solid
   * median ownership. Used by roadMarkingPolicy.ts; normalized per segment. */
  pairedCarriagewayIntervals?:Array<Array<[number,number]>>;
  /** Upstream corroborated narrow paired source, independent of physical divider coverage. */
  pairedSinglePassage?:boolean;
  /** Reciprocal admitted broad source IDs; transient evidence, not lane count. */
  legacyPairedWidthPeers?:ReadonlySet<string>;
  /** Finite provisional width and certified divided-lane intervals. */
  medianLaneProfile?:import('./medianLaneReconstruction.ts').MedianLaneProfile;
  /** Measured circular approach: finite side cuts permit exterior sidewalk emission. */
  roundaboutSidewalkIntervals?:boolean[];
}

export interface ResolvedChunkCorridor {
  roads: ResolvedRoadCorridor[];
  junctions: Map<string, JunctionNodeInfo>;
  roundabouts: RoundaboutEnvelope[];
  waterwaySegments: ResolvedWaterwaySegment[];
  /** Historical test-only diagnostic list; production always returns empty. */
  medians: MedianStripSpec[];
  /** Actual facing pavement-edge cells; physical exclusions occur in the area planner. */
  dividerCandidates?:MedianStripSpec[];
  /** Finite imagery-derived paved surfaces; absent in legacy fixtures. */
  measuredPavements?:import('./measuredCorridorPavements.ts').MeasuredPavement[];
  /** v0.1.85 diagnostic record of exclusions already applied to road-side cuts. */
  inferredSidewalkRemovals?:import('./inferredSidewalkFragments.ts').InferredSidewalkRemoval[];
  /** Provisional fit or unresolved minimum clearance against source building rings. */
  buildingRoadWidthDecisions?:import('./roadBuildingWidthFit.ts').BuildingRoadWidthDecision[];
  /** Unresolved physical lane capacity is retained for audit. */
  medianLaneDecisions?:import('./medianLaneReconstruction.ts').MedianLaneDecision[];
  /** Inferred sidewalk intervals removed because they enter source building rings. */
  buildingSidewalkCuts?:import('./buildingSidewalkClearance.ts').BuildingSidewalkCut[];
  culverts: CulvertCrossingSpec[];
  /** Exact connecting road surface ASL elevation keyed by quantized bridge abutment endpoint. */
  bridgeAbutments: Map<string, number>;
  toLocalRaw: (lat: number, lon: number) => {
    east: number;
    south: number;
    elev: number;
    rawElev: number;
    curveDrop: number;
  };
}

export function quantizeCoordKey(lat: number, lon: number): string {
  // Packaged OSM coordinates retain six decimals. Four-metre buckets merged
  // unrelated vertices and fabricated intersections at short bridge approaches.
  return `${Math.round(lat * 1_000_000)}_${Math.round(lon * 1_000_000)}`;
}

export function getRoadElevationLayerOffset(hw: string): number {
  switch (hw) {
    case 'motorway':
    case 'trunk':
      return 0.22;
    case 'primary':
      return 0.20;
    case 'secondary':
      return 0.18;
    case 'tertiary':
      return 0.16;
    case 'residential':
    case 'unclassified':
      return 0.14;
    case 'service':
      return 0.12;
    default:
      return 0.10;
  }
}

export function classifyWaterway(ww: NarcoWaterway): {kind: 'river' | 'canal' | 'drain'; halfW: number} {
  return resolveWaterwayDimensions(ww);
}

export function pointToSegmentDist2D(
  px: number, pz: number, ax: number, az: number, bx: number, bz: number
): {dist: number; t: number} {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-4) return {dist: Math.hypot(px - ax, pz - az), t: 0};
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return {dist: Math.hypot(px - (ax + t * dx), pz - (az + t * dz)), t};
}

export function segmentIntersect2D(
  ax: number, az: number, bx: number, bz: number,
  cx: number, cz: number, dx: number, dz: number
): {u: number; v: number} | null {
  const rX = bx - ax;
  const rZ = bz - az;
  const sX = dx - cx;
  const sZ = dz - cz;
  const denom = rX * sZ - rZ * sX;
  if (Math.abs(denom) < 1e-6) return null;
  const qpx = cx - ax;
  const qpz = cz - az;
  const u = (qpx * sZ - qpz * sX) / denom;
  const v = (qpx * rZ - qpz * rX) / denom;
  if (u >= -0.05 && u <= 1.05 && v >= -0.05 && v <= 1.05) {
    return {u: Math.max(0, Math.min(1, u)), v: Math.max(0, Math.min(1, v))};
  }
  return null;
}

/**
 * Detects parallel divided dual carriageways (e.g., Freetown Rd / Central
 * American Blvd), suppresses colliding inner sidewalks, and emits coordinated
 * shared curbed central medians.
 */
