/**
 * 10-99 System B — Data-Driven Roundabout Island & Monument Builder
 *
 * Purpose:
 *   Detects closed circular road loops in Layer 2 OSM chunks (e.g., Belcan
 *   Flag Roundabout, Rotary Roundabout, Eva Middleton Roundabout) and builds
 *   raised concrete curb rings, evidence-selected curb finishes, domed lush green
 *   landscaped central islands, and tiered ceremonial flagpole monuments when
 *   an OSM monument POI sits inside the island.
 * Responsibilities:
 *   - Classify circular roundabout loops from real OSM road geometry.
 *   - Emit curb rings, turf disks, and monument plinth/flagpole meshes.
 * File: src/planet/chunkRoundaboutBuilder.ts; L3 geometry; local metres.
 * v0.1.86 curbFinishPolicy.ts selects the outer 12cm lip; unknown is neutral.
 * No default red for generic roundabouts. Geometry/support unchanged;
 * tests curb-finish-policy.ts. Yellow batch included by chunkRoadBuilder.ts.
 * Tests: urban-detail-repair.ts; CHANGELOG.md (0.1.11-alpha).
 *   - Route the mapped National Flags Monument to its photo-informed asset.
 *   - Output `RoundaboutIslandSpec` metadata for urban palm/shrub/lamp placement.
 * Dependencies:
 *   - `../world/worldRegistryTypes.ts`, `./chunkGeometryUtils.ts`.
 * Invariants:
 *   - v0.1.55 shared measured/inferred core radii, adaptive curves; source-derived centers.
 *   - Consumers chunkRoadBuilder.ts, chunkCorridorTopology.ts; tests/roundabout-curves.ts.
 * Limitations:
 *   - Uses standard circular island approximation around the loop centroid.
 * v0.1.96 small explicitly identified closed loops may resolve as paved
 * cores; chunkRoadBuilder.ts skips raised island/monument emission for them.
 * Tests compact-roundabout-ownership.ts; recording-audit-register.md.
 * v0.1.97 named open arcs cannot independently manufacture islands;
 * roundaboutSourceAssembly.ts owns complete multi-way ring admission.
 */

import {resolveCurbFinish} from '../world/curbFinishPolicy.ts';
import {circularSegments,hasRoundaboutIdentity,isCompactPavedLoop,type RoundaboutCurvePlan} from './roundaboutCurvePlan.ts';
import {emitNationalFlagsMonument,NATIONAL_FLAGS_POI,NATIONAL_FLAGS_ROAD,type MonumentSolid} from './nationalFlagsMonument.ts';
import type {NarcoPoi, NarcoRoad} from '../world/worldRegistryTypes.ts';
import {
  pushCylinderPillar,
  pushDisk,
  pushRingBand,
  type PosNormUvBuf,
  type PosNormUvColBuf,
} from './chunkGeometryUtils.ts';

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

export interface RoundaboutIslandSpec {
  centerEast: number;
  centerSouth: number;
  centerLat: number;
  centerLon: number;
  elev: number;
  innerRadiusM: number;
  outerRadiusM: number;
  hasMonument: boolean;
  monumentSolids?: MonumentSolid[];
  name: string;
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

function pushFlagQuad(
  buf: PosNormUvColBuf,
  x0: number, y0: number, z0: number,
  x1: number, y1: number, z1: number,
  h: number,
  r: number, g: number, b: number
): void {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz) || 1;
  const nx = -dz / len;
  const nz = dx / len;
  buf.pos.push(
    x0, y0, z0, x1, y1, z1, x1, y1 + h, z1,
    x0, y0, z0, x1, y1 + h, z1, x0, y0 + h, z0
  );
  for (let i = 0; i < 6; i++) {
    buf.norm.push(nx, 0, nz);
    buf.col.push(r, g, b);
  }
  buf.uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
}

export function buildRoundaboutIsland(
  road: NarcoRoad,
  info: DetectedRoundabout,
  halfW: number,
  layerY: number,
  pois: readonly NarcoPoi[],
  toLocal: (lat: number, lon: number) => {east: number; south: number; elev: number},
  buffers: {
    curb: PosNormUvBuf;
    redCurb: PosNormUvBuf;
    yellowCurb?: PosNormUvBuf;
    turf: PosNormUvBuf;
    concrete: PosNormUvBuf;
    steel: PosNormUvBuf;
    flagCloth: PosNormUvColBuf;
  },
  curve?:RoundaboutCurvePlan
): RoundaboutIslandSpec {
  const innerR = curve?.innerRadiusM??Math.max(3.2, info.avgR - halfW - 0.35);
  const outerR = curve?.outerRadiusM??info.avgR + halfW;
  const segments=curve?.segments??circularSegments(outerR);
  // The outer lip lies inside the circular island envelope.
  const curbR=curve?.circular?innerR-.12:innerR;
  const baseY = info.elev + layerY;

  // Preserve the original island footprint and top elevation, but color only
  // its outer road-facing 12 cm lip. The inner 55 cm remains concrete.
  pushRingBand(buffers.curb, info.cx, baseY - 0.02, info.cz, curbR - 0.55, curbR, 0.24, segments);
  // Unknown paint stays neutral, rather than inventing red for every island.
  const finish=resolveCurbFinish(road,'roundaboutIsland').finish;
  const lip=finish==='red'?buffers.redCurb:finish==='yellow'?buffers.yellowCurb:buffers.curb;
  if(!lip)throw Error('Missing yellow roundabout curb buffer: '+road.id);
  pushRingBand(lip, info.cx, baseY - 0.02, info.cz, curbR, curbR + 0.12, 0.24, segments);
  pushRingBand(buffers.curb, info.cx, baseY - 0.02, info.cz, curbR - 1.05, curbR - 0.55, 0.3, segments);
  pushDisk(buffers.turf, info.cx, baseY + 0.24, info.cz, Math.max(2.0, curbR - 0.98), segments, 0.08, 0.52);

  const monumentPoi = pois.find((poi) => {
    if (poi.kind !== 'monument' && !/flag|monument|memorial/i.test(poi.name)) return false;
    const loc = toLocal(poi.lat, poi.lon);
    return Math.hypot(loc.east - info.cx, loc.south - info.cz) <= innerR + 6.0;
  });

  const hasMonument = Boolean(monumentPoi || /flag/i.test(road.name || ''));
  let monumentSolids: MonumentSolid[]|undefined;
  // Identity is specific to the mapped roundabout, never a generic flag-name match.
  const nationalPoi=pois.find(p=>p.id===NATIONAL_FLAGS_POI);
  const nationalLoc=nationalPoi?toLocal(nationalPoi.lat,nationalPoi.lon):undefined;
  if(road.id===NATIONAL_FLAGS_ROAD&&nationalLoc&&Math.hypot(nationalLoc.east-info.cx,nationalLoc.south-info.cz)+12<=innerR){
    // Use the mapped POI, not the circular island centroid.
    monumentSolids=emitNationalFlagsMonument(buffers.flagCloth,nationalLoc.east,baseY+.32,nationalLoc.south);
  } else if (hasMonument) {
    buildRoundaboutFlagMonument(
      buffers.concrete,
      buffers.steel,
      buffers.flagCloth,
      info.cx,
      baseY + 0.68,
      info.cz,
      Math.min(5.2, innerR * 0.42)
    );
  }

  return {
    centerEast: info.cx,
    centerSouth: info.cz,
    centerLat: info.lat,
    centerLon: info.lon,
    elev: baseY + 0.3,
    innerRadiusM: innerR,
    outerRadiusM: outerR,
    hasMonument,
    monumentSolids,
    name: road.name || 'Roundabout',
  };
}

function buildRoundaboutFlagMonument(
  concrete: PosNormUvBuf,
  steel: PosNormUvBuf,
  flagCloth: PosNormUvColBuf,
  cx: number,
  baseY: number,
  cz: number,
  plinthR: number
): void {
  pushCylinderPillar(concrete, cx, baseY - 0.45, cz, plinthR, 0.72, 18);
  pushCylinderPillar(concrete, cx, baseY + 0.27, cz, plinthR * 0.68, 0.42, 18);

  const poles: Array<{x: number; z: number; h: number; flagColor: [number, number, number]}> = [
    {x: cx, z: cz, h: 12.5, flagColor: [0.09, 0.22, 0.68]},
  ];
  const palette: Array<[number, number, number]> = [
    [0.72, 0.14, 0.16],
    [0.09, 0.25, 0.64],
    [0.12, 0.48, 0.28],
    [0.82, 0.64, 0.14],
    [0.14, 0.36, 0.68],
    [0.76, 0.16, 0.18],
  ];
  const ringR = plinthR * 0.78;
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    poles.push({
      x: cx + Math.cos(ang) * ringR,
      z: cz + Math.sin(ang) * ringR,
      h: 8.8,
      flagColor: palette[i % palette.length],
    });
  }

  for (let i = 0; i < poles.length; i++) {
    const p = poles[i];
    pushCylinderPillar(steel, p.x, baseY + 0.25, p.z, i === 0 ? 0.11 : 0.075, p.h, 8);
    const fw = i === 0 ? 2.6 : 1.75;
    const fh = i === 0 ? 1.45 : 1.0;
    const fy = baseY + 0.25 + p.h - fh - 0.2;
    const [r, g, b] = p.flagColor;
    pushFlagQuad(flagCloth, p.x, fy, p.z, p.x - fw * 0.92, fy + 0.06, p.z + fw * 0.38, fh, r, g, b);
    if (i === 0) {
      pushFlagQuad(flagCloth, p.x, fy + fh, p.z, p.x - fw * 0.92, fy + fh + 0.06, p.z + fw * 0.38, 0.22, 0.78, 0.12, 0.16);
      pushFlagQuad(flagCloth, p.x, fy - 0.22, p.z, p.x - fw * 0.92, fy - 0.16, p.z + fw * 0.38, 0.22, 0.78, 0.12, 0.16);
    }
  }
}
