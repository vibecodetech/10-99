/**
 * 10-99 System B — Infrastructure Corridor Topology Types, Math & Dual-Carriageway Pairing
 *
 * Purpose:
 *   Defines authoritative shared data structures for resolved road corridors,
 *   junctions, roundabouts, central medians, canal culverts, and waterway
 *   segments, plus pure 2D intersection/distance math and dual-carriageway
 *   median detection consumed by `chunkCorridorTopology.ts`.
 * Responsibilities:
 *   - Export strongly typed corridor specs shared by road, urban-props, and
 *     diagnostic overlay builders.
 *   - Source node keys preserve packaged six-decimal precision (~0.11 m latitude).
 *   - Re-export roadDimensionPolicy.ts width resolution; provide elevation-layer helpers, 2D segment
 *     intersection math, and dual-carriageway central median pairing.
 * Dependencies:
 *   - `../world/worldRegistryTypes.ts`, `./chunkRoundaboutBuilder.ts`.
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
import {MedianSegmentIndex} from './medianSegmentIndex.ts';
import {partitionMedianCandidates} from './medianCandidatePartition.ts';
import {ownsRoundaboutCore} from './roundaboutCurvePlan.ts';
import {canPairCarriageways,finiteMedianSpan,medianGradesCompatible} from './medianPairPolicy.ts';
import {planWideningSpan,selectWideningSpans,WIDENING_GAP_LIMIT_M,type WideningCandidate} from './medianWideningPolicy.ts';
import {canRetainMedianCandidate} from './medianSpanLengthPolicy.ts';
import {resolveWaterwayDimensions} from '../world/waterwayDimensions.ts';
import type {NarcoRoad, NarcoWaterway} from '../world/worldRegistryTypes.ts';
import type {WaterwayRailProfile} from '../world/waterwayRailPolicy.ts';
import type {DetectedRoundabout} from './chunkRoundaboutBuilder.ts';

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
  /** Elevated natural river endpoints; legacy coastal ribbon otherwise. */
  inlandRiver?:{startWaterY:number;endWaterY:number;startAsl:number;endAsl:number};
  bankTopY: number;
  bankTopAsl: number;
  curveDrop: number;
  /** Normalized [t0, t1] intervals along segment where roads/bridges cross cleanly. */
  crossingBreaks: Array<[number, number]>;
  /** Parallel-road conflicts affect only the bank actually intersected. */
  bankBreaks?:{left:Array<[number,number]>;right:Array<[number,number]>};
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
  segIsCulvert: boolean[];
  segInRoundaboutZone: boolean[];
  /** Finite opposing carriageway evidence, independent of sidewalk or solid
   * median ownership. Used by roadMarkingPolicy.ts; normalized per segment. */
  pairedCarriagewayIntervals?:Array<Array<[number,number]>>;
  /** Measured circular approach: finite side cuts permit exterior sidewalk emission. */
  roundaboutSidewalkIntervals?:boolean[];
}

export interface ResolvedChunkCorridor {
  roads: ResolvedRoadCorridor[];
  junctions: Map<string, JunctionNodeInfo>;
  roundabouts: RoundaboutEnvelope[];
  waterwaySegments: ResolvedWaterwaySegment[];
  /** Legacy clipped/capped topology for diagnostic compatibility, not emission. */
  medians: MedianStripSpec[];
  /** Uncapped dry/measured-filtered candidates for the production polygon-area engine. */
  dividerCandidates?:MedianStripSpec[];
  /** Finite imagery-derived paved surfaces; absent in legacy fixtures. */
  measuredPavements?:import('./measuredCorridorPavements.ts').MeasuredPavement[];
  /** v0.1.85 diagnostic record of exclusions already applied to road-side cuts. */
  inferredSidewalkRemovals?:import('./inferredSidewalkFragments.ts').InferredSidewalkRemoval[];
  /** Provisional fit or unresolved minimum clearance against source building rings. */
  buildingRoadWidthDecisions?:import('./roadBuildingWidthFit.ts').BuildingRoadWidthDecision[];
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
export function resolveDualCarriagewayMedians(
  resolvedRoads: ResolvedRoadCorridor[],
  metersPerLat: number,
  metersPerLon: number,
  roundabouts:readonly RoundaboutEnvelope[]=[]
): MedianStripSpec[] {
  const medians:MedianStripSpec[]=[];
  const major=resolvedRoads.filter(r=>r.isMajor&&!r.roundabout&&!r.isFootway);
  // Rebuild transient paint provenance on every topology resolution; do
  // not infer traffic direction from a subsequent sidewalk/median cut.
  for(const r of major)r.pairedCarriagewayIntervals=Array.from({length:r.pts.length-1},()=>[]);
  const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
  // Index each opposing way once; the exact old AABB predicate and order
  // are preserved without visiting all its distant segments per query.
  const indexes=new Map<number,MedianSegmentIndex>();
  // Each pair is processed once for solid construction; both sides still
  // receive finite inner-sidewalk exclusions. No whole-segment overhang.
  for(let ai=0;ai<major.length;ai++)for(let bi=0;bi<major.length;bi++){
    const a=major[ai],b=major[bi];
    if(!canPairCarriageways(a.road,b.road))continue;
    const index=indexes.get(bi)??new MedianSegmentIndex(b.pts);indexes.set(bi,index);
    const candidates:WideningCandidate[]=[];
    for(let i=0;i<a.pts.length-1;i++){
      const p=a.pts[i],q=a.pts[i+1];
      const pad=a.halfW+b.halfW+WIDENING_GAP_LIMIT_M+1;
      for(const j of index.query(p,q,pad)){
        const u=b.pts[j],v=b.pts[j+1];
        // Explicit pedestrian-side evidence retains the legacy pairing policy.
        const tagged=Boolean(a.road.sidewalk||a.road.sidewalkLeft||a.road.sidewalkRight||b.road.sidewalk||b.road.sidewalkLeft||b.road.sidewalkRight);
        const legacy=tagged?finiteMedianSpan(p,q,u,v,a.halfW,b.halfW,a.road.oneway==='-1',b.road.oneway==='-1',.05):null;
        const plan=tagged?(legacy?{span:legacy,seed:true,expanded:false}:null):planWideningSpan(p,q,u,v,a.halfW,b.halfW,a.road.oneway==='-1',b.road.oneway==='-1',.05);
        if(!plan||!medianGradesCompatible(p,q,u,v,a.layerY,b.layerY,plan.span.lo,plan.span.hi))continue;
        candidates.push({i,j,...plan});
      }
    }
    // Establish same-pair finite continuity before changing sidewalk ownership.
    for(const {i,j,span,expanded} of partitionMedianCandidates(selectWideningSpans(candidates))){
        const p=a.pts[i],q=a.pts[i+1],u=b.pts[j],v=b.pts[j+1];
        const {lo,hi,side,width,offset,nx,nz}=span;
        // Accepted finite opposing-road pairing already verified grade and
        // direction. Record it even if a solid island is too narrow or cut.
        a.pairedCarriagewayIntervals![i].push([lo,hi]);
        const mode=side<0?a.leftEdgeMode:a.rightEdgeMode,breaks=side<0?a.leftSidewalkBreaks:a.rightSidewalkBreaks;
        // Inner pedestrian exclusion and solid island admission are different
        // decisions. A finite compatible opposing way can enter the ring zone
        // before its partner; skipping that pair leaked ordinary sidewalk slabs.
        // Keep zone modes untouched so measured-ring exterior restoration can
        // still recover legitimate unpaired tails using the same finite cuts.
        if(!a.segInRoundaboutZone[i]&&hi-lo>=.995)mode[i]='median';
        else breaks[i].push([lo,hi]);
        if(ai>=bi||width<.45)continue;
        // The shared finite emitted core, not the survey status alone,
        // permits an approach candidate to survive to exact obstacle clipping.
        if(a.segInRoundaboutZone[i]||b.segInRoundaboutZone[j]){
          const near=roundabouts.filter(rb=>Math.min(
            pointToSegmentDist2D(rb.info.cx,rb.info.cz,p.e,p.s,q.e,q.s).dist,
            pointToSegmentDist2D(rb.info.cx,rb.info.cz,u.e,u.s,v.e,v.s).dist
          )<=rb.exclusionRadiusM+Math.max(a.halfW,b.halfW));
          if(!near.length||near.some(rb=>!ownsRoundaboutCore(rb.curve)))continue;
        }
        const len=Math.hypot(q.e-p.e,q.s-p.s);
        // Preserve finite source subdivisions until the shared station join pass.
        const tiny=(hi-lo)*len<.25;
        if(!canRetainMedianCandidate((hi-lo)*len,true,tiny))continue;
        // Admitted finite tapers move the inferred median center, not roads.
        const at=(t:number,offset:number)=>({e:mix(p.e,q.e,t)+nx*offset,s:mix(p.s,q.s,t)+nz*offset,
         lat:mix(p.lat,q.lat,t)-nz*offset/metersPerLat,lon:mix(p.lon,q.lon,t)+nx*offset/metersPerLon,
         y:mix(p.y,q.y,t)+a.layerY+.12,asl:mix(p.rawElev,q.rawElev,t)+a.layerY+.12});
        const x=at(lo,span.taper?.startOffset??offset),y=at(hi,span.taper?.endOffset??offset);
        // Preserve the underlying carriageway station, even when the offset
        // median center moves at the boundary between paired spans.
        const station=(t:number)=>({opponentId:b.road.id,station:i+t,e:mix(p.e,q.e,t),s:mix(p.s,q.s,t),side,nx,nz});
        medians.push({roadId:a.road.id,...(tiny?{tinyContinuity:true}:{}),startStation:station(lo),endStation:station(hi),ax:x.e,az:x.s,bx:y.e,bz:y.s,lat1:x.lat,lon1:x.lon,lat2:y.lat,lon2:y.lon,
         widthM:span.taper?Math.max(span.taper.profile.startWidthM,span.taper.profile.endWidthM):width,
         ...(span.taper?{taper:span.taper.profile}:{}),...(expanded?{wideningDivider:true}:{}),yStart:x.y,yEnd:y.y,aslStart:x.asl,aslEnd:y.asl,roadName:`${a.road.name||'Boulevard'} Median`});
    }
  }
  return medians;
}
