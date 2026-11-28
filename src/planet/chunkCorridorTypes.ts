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
 *   - Provide deterministic road width/elevation-layer helpers, 2D segment
 *     intersection math, and dual-carriageway central median pairing.
 * Dependencies:
 *   - `../world/worldRegistryTypes.ts`, `./chunkRoundaboutBuilder.ts`.
 * Invariants:
 *   - Pure functions & immutable data structures; zero side effects or network calls.
 * Limitations:
 *   - Dual-carriageway pairing operates within the supplied chunk road array.
 */

import {correctedCarriagewayWidth, pedestrianDeckWidth} from '../world/reconstructionCorrections.ts';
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
  info: DetectedRoundabout;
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
  ax: number;
  az: number;
  bx: number;
  bz: number;
  lat1: number;
  lon1: number;
  lat2: number;
  lon2: number;
  widthM: number;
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
  bankTopY: number;
  bankTopAsl: number;
  curveDrop: number;
  /** Normalized [t0, t1] intervals along segment where roads/bridges cross cleanly. */
  crossingBreaks: Array<[number, number]>;
  /** Normalized evidence profile; null is explicitly unresolved. */
  rail?:WaterwayRailProfile|null;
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
}

export interface ResolvedChunkCorridor {
  roads: ResolvedRoadCorridor[];
  junctions: Map<string, JunctionNodeInfo>;
  roundabouts: RoundaboutEnvelope[];
  waterwaySegments: ResolvedWaterwaySegment[];
  medians: MedianStripSpec[];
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

export function getEffectiveRoadWidth(road: NarcoRoad): number {
  const reconciled = correctedCarriagewayWidth(road);
  if (reconciled !== null) return reconciled;
  if (road.bridge && ['footway','pedestrian','steps','cycleway','path'].includes(road.highway)) return pedestrianDeckWidth(road);
  // Tagged width is not a class minimum. Lane-derived estimates also retain
  // their explicit provenance instead of being silently inflated a second time.
  if((road.widthEvidence?.source==='osm_width'||road.widthEvidence?.source==='osm_lanes_estimate')&&Number.isFinite(road.width)&&road.width>0)return road.width;
  const base = road.width || 6.0;
  if (road.highway === 'primary' || road.highway === 'trunk' || road.highway === 'motorway') {
    return Math.max(8.4, base);
  }
  if (road.highway === 'secondary') return Math.max(7.4, base);
  if (road.highway === 'tertiary') return Math.max(6.4, base);
  if (road.highway === 'footway' || road.highway === 'path' || road.highway === 'steps') {
    return Math.min(2.6, Math.max(1.8, base));
  }
  return Math.max(4.0, base);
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
  metersPerLon: number
): MedianStripSpec[] {
  const medians: MedianStripSpec[] = [];
  const majorRoads = resolvedRoads.filter((r) => r.isMajor && !r.roundabout);

  for (let ai = 0; ai < majorRoads.length; ai++) {
    const rA = majorRoads[ai];
    for (let si = 0; si < rA.pts.length - 1; si++) {
      if (rA.segInRoundaboutZone[si]) continue;
      const a0 = rA.pts[si];
      const a1 = rA.pts[si + 1];
      const adx = a1.e - a0.e;
      const adz = a1.s - a0.s;
      const aLen = Math.hypot(adx, adz);
      if (aLen < 2.2) continue;
      const aux = adx / aLen;
      const auz = adz / aLen;
      const anx = -auz;
      const anz = aux;
      const amx = (a0.e + a1.e) * 0.5;
      const amz = (a0.s + a1.s) * 0.5;

      for (let bi = 0; bi < majorRoads.length; bi++) {
        if (ai === bi) continue;
        const rB = majorRoads[bi];
        for (let sj = 0; sj < rB.pts.length - 1; sj++) {
          const b0 = rB.pts[sj];
          const b1 = rB.pts[sj + 1];
          const bdx = b1.e - b0.e;
          const bdz = b1.s - b0.s;
          const bLen = Math.hypot(bdx, bdz);
          if (bLen < 2.2) continue;
          if (Math.abs((aux * bdx + auz * bdz) / bLen) < 0.84) continue;

          const {dist, t} = pointToSegmentDist2D(amx, amz, b0.e, b0.s, b1.e, b1.s);
          if (dist < rA.halfW + rB.halfW - 1.0 || dist > rA.halfW + rB.halfW + 7.5) continue;
          if (t < 0.02 || t > 0.98) continue;

          const signedLat = (b0.e + bdx * t - amx) * anx + (b0.s + bdz * t - amz) * anz;
          const side: -1 | 1 = signedLat >= 0 ? 1 : -1;
          if (side < 0) rA.leftEdgeMode[si] = 'median';
          else rA.rightEdgeMode[si] = 'median';

          const gapW = dist - rA.halfW - rB.halfW;
          if (ai < bi && gapW >= 0.45 && gapW <= 6.2) {
            const medOffset = rA.halfW + gapW * 0.5;
            medians.push({
              roadId: rA.road.id,
              ax: a0.e + side * anx * medOffset,
              az: a0.s + side * anz * medOffset,
              bx: a1.e + side * anx * medOffset,
              bz: a1.s + side * anz * medOffset,
              lat1: a0.lat - (side * anz * medOffset) / metersPerLat,
              lon1: a0.lon + (side * anx * medOffset) / metersPerLon,
              lat2: a1.lat - (side * anz * medOffset) / metersPerLat,
              lon2: a1.lon + (side * anx * medOffset) / metersPerLon,
              widthM: Math.max(0.75, gapW + 0.18),
              yStart: a0.y + rA.layerY + 0.12,
              yEnd: a1.y + rA.layerY + 0.12,
              aslStart: a0.rawElev + rA.layerY + 0.12,
              aslEnd: a1.rawElev + rA.layerY + 0.12,
              roadName: `${rA.road.name || 'Boulevard'} Median`,
            });
          }
          break;
        }
      }
    }
  }
  return medians;
}
