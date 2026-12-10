/**
 * File: src/planet/roundaboutDetection.ts — pure closed-loop detection.
 * L3 numerical topology; owns no rendering, persistence or collision state.
 * Depends on roundaboutCurvePlan.ts and worldRegistryTypes.ts (type).
 * Consumers chunkCorridorTopology.ts, chunkRoundaboutBuilder.ts (compatibility
 * export), roundaboutCurvePlan.ts, roundaboutSourceAssembly.ts (types).
 * Public RoundaboutVertex, DetectedRoundabout, detectRoundabout; local metres
 * and WGS84 degrees. Deterministic existing centroid/radius admission, no IO.
 * Does not fit a surveyed island, alter source coordinates, infer approach
 * geometry or manufacture closure. Existing approximate centroid retained.
 * Tests native-civil-evidence.ts, roundabout-curves.ts; knowledge
 * consolidated-repair-working.md. Status uncommitted extraction.
 */
import {hasRoundaboutIdentity,isCompactPavedLoop} from './roundaboutCurvePlan.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
export interface RoundaboutVertex {
  e: number;
  s: number;
  y: number;
  lat: number;
  lon: number;
}

export interface DetectedRoundabout {
  cx: number;
  cz: number;
  lat: number;
  lon: number;
  avgR: number;
  elev: number;
}

export function detectRoundabout(
  road: NarcoRoad,
  pts: readonly RoundaboutVertex[],
  halfW: number
): DetectedRoundabout | null {
  if (road.bridge || pts.length < 8) return null;
  const first = pts[0];
  const last = pts[pts.length - 1];
  const closeDist = Math.hypot(first.e - last.e, first.s - last.s);
  const isClosed = closeDist < 6.0;
  const namedRoundabout = hasRoundaboutIdentity(road);
  // A name is not evidence of closure. Open named arcs are assembled by
  // roundaboutSourceAssembly.ts or remain ordinary source ribbons.
  if(namedRoundabout&&closeDist>=.15)return null;
  if (!isClosed && !namedRoundabout) return null;

  const count = isClosed ? pts.length - 1 : pts.length;
  let cx = 0;
  let cz = 0;
  let cLat = 0;
  let cLon = 0;
  let sumY = 0;
  for (let i = 0; i < count; i++) {
    cx += pts[i].e;
    cz += pts[i].s;
    cLat += pts[i].lat;
    cLon += pts[i].lon;
    sumY += pts[i].y;
  }
  cx /= count;
  cz /= count;
  cLat /= count;
  cLon /= count;
  const avgY = sumY / count;

  let minR = Infinity;
  let maxR = 0;
  let sumR = 0;
  for (let i = 0; i < count; i++) {
    const r = Math.hypot(pts[i].e - cx, pts[i].s - cz);
    sumR += r;
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
  }
  const avgR = sumR / count;
  // A small explicitly mapped closed loop is not an ordinary two-way
  // road. Retain its identity even when a raised island cannot be inferred.
  const detected={cx,cz,lat:cLat,lon:cLon,avgR,elev:avgY};
  if (avgR > 58.0 || (avgR < halfW + 3.0 && !isCompactPavedLoop(road,pts,detected,halfW))) return null;
  if (!namedRoundabout && (minR / Math.max(0.1, maxR) < 0.62 || avgR < 6.0)) {
    return null;
  }
  return detected;
}
