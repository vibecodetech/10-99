/**
 * 10-99 System B — Continuous Bridge & Elevated Pedestrian Overpass Builder
 *
 * Purpose:
 *   Reconstructs persistent Layer 2 bridges as single continuous structural
 *   spans rather than fragmented per-segment boxes, cleanly differentiating
 *   elevated pedestrian overpasses (e.g., Manuel Esquivel Overpass) from
 *   vehicular waterway/highway bridges (e.g., BelCan Bridge, Swing Bridge).
 * Responsibilities:
 *   - Compute cumulative polyline arc length for continuous smooth elevation
 *     profiles (grounded sidewalk ramp/stairs -> elevated main deck -> exit).
 *   - Build open steel post-and-rail balustrades, thin structural decks, and
 *     slender cylindrical shoulder columns for pedestrian overpasses at ~5.35 m
 *     vertical highway clearance so underlying roadways remain unobstructed.
 *   - Emit synchronized `SurfaceStripCollider` (bridge / overpass) and
 *     `BarrierSegmentCollider` (bridge_railing) records for 1:1 physics parity.
 * Dependencies:
 *   - `../types.ts`, `../world/worldRegistryTypes.ts`, `./chunkGeometryUtils.ts`,
 *     `./worldCollisionSystem.ts`.
 * Invariants:
 *   - Zero hardcoded locations; driven strictly by OSM highway/bridge metadata.
 *   - Collider ASL elevations match rendered deck top surfaces within < 1 cm.
 * Limitations:
 *   - Spiral switchback staircases are approximated as continuous ramp/stair
 *     approaches aligned with the OSM footway centerline.
 */

import {pedestrianDeckWidth} from '../world/reconstructionCorrections.ts';
import type {WalkableBridgeDeck} from '../types.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
import {
  pushBox,
  pushCylinderPillar,
  pushQuadUV,
  type PosNormUvBuf,
} from './chunkGeometryUtils.ts';
import {quantizeCoordKey} from './chunkCorridorTypes.ts';
import type {
  BarrierSegmentCollider,
  SurfaceStripCollider,
} from './worldCollisionSystem.ts';

export interface BridgeBuildContext {
  asphalt: PosNormUvBuf;
  bridgeWalkways: PosNormUvBuf;
  concrete: PosNormUvBuf;
  steel: PosNormUvBuf;
  laneWhite: PosNormUvBuf;
  walkableBridges: WalkableBridgeDeck[];
  strips: SurfaceStripCollider[];
  barriers: BarrierSegmentCollider[];
  metersPerLat: number;
  metersPerLon: number;
  bridgeAbutments?: Map<string, number>;
  toLocal: (lat: number, lon: number) => {
    east: number;
    south: number;
    elev: number;
    rawElev: number;
    curveDrop: number;
  };
}

export function isPedestrianOverpass(road: NarcoRoad): boolean {
  const hw = road.highway;
  if (
    hw === 'footway' ||
    hw === 'pedestrian' ||
    hw === 'steps' ||
    hw === 'cycleway' ||
    hw === 'path'
  ) {
    return true;
  }
  const lower = (road.name || '').toLowerCase();
  // A vehicular highway called an overpass is not a footbridge.
  return !['motorway','trunk','primary','secondary','tertiary','residential','unclassified','service'].includes(hw) && (lower.includes('footbridge') || lower.includes('pedestrian'));
}

interface SpanPoint {
  e: number;
  s: number;
  groundY: number;
  rawGroundAsl: number;
  curveDrop: number;
  deckY: number;
  deckAsl: number;
  arcM: number;
  lat: number;
  lon: number;
}

function buildPolylinePoints(
  road: NarcoRoad,
  toLocal: BridgeBuildContext['toLocal']
): {pts: SpanPoint[]; totalLen: number; maxGroundAsl: number; minGroundAsl: number} {
  const pts: SpanPoint[] = [];
  let totalLen = 0;
  let maxGroundAsl = -999;
  let minGroundAsl = 999;

  for (let i = 0; i < road.coords.length; i++) {
    const [lat, lon] = road.coords[i];
    const loc = toLocal(lat, lon);
    if (i > 0) {
      const prev = pts[pts.length - 1];
      const seg = Math.hypot(loc.east - prev.e, loc.south - prev.s);
      if (seg < 0.35) continue;
      totalLen += seg;
    }
    if (loc.rawElev > maxGroundAsl) maxGroundAsl = loc.rawElev;
    if (loc.rawElev < minGroundAsl) minGroundAsl = loc.rawElev;
    pts.push({
      e: loc.east,
      s: loc.south,
      groundY: loc.elev,
      rawGroundAsl: loc.rawElev,
      curveDrop: loc.curveDrop,
      deckY: loc.elev,
      deckAsl: loc.rawElev,
      arcM: totalLen,
      lat,
      lon,
    });
  }
  return {pts, totalLen, maxGroundAsl, minGroundAsl};
}

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export function buildContinuousBridge(
  road: NarcoRoad,
  ctx: BridgeBuildContext
): void {
  const {pts, totalLen, maxGroundAsl, minGroundAsl} = buildPolylinePoints(road, ctx.toLocal);
  if (pts.length < 2 || totalLen < 0.35) return;

  if (isPedestrianOverpass(road)) {
    buildPedestrianOverpass(road, pts, totalLen, maxGroundAsl, ctx);
  } else {
    buildVehicularBridge(road, pts, totalLen, maxGroundAsl, minGroundAsl, ctx);
  }
}

function computeBridgeEdges(
  pts: SpanPoint[],
  halfW: number
): {
  leftEdge: Array<{x: number; y: number; z: number}>;
  rightEdge: Array<{x: number; y: number; z: number}>;
} {
  const leftEdge: Array<{x: number; y: number; z: number}> = [];
  const rightEdge: Array<{x: number; y: number; z: number}> = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    let tx = 0;
    let tz = 0;
    if (i > 0) {
      const dx = p.e - pts[i - 1].e;
      const dz = p.s - pts[i - 1].s;
      const l = Math.hypot(dx, dz) || 1;
      tx += dx / l;
      tz += dz / l;
    }
    if (i < pts.length - 1) {
      const dx = pts[i + 1].e - p.e;
      const dz = pts[i + 1].s - p.s;
      const l = Math.hypot(dx, dz) || 1;
      tx += dx / l;
      tz += dz / l;
    }
    const tl = Math.hypot(tx, tz) || 1;
    const nx = -(tz / tl);
    const nz = tx / tl;
    leftEdge.push({x: p.e - nx * halfW, y: p.deckY, z: p.s - nz * halfW});
    rightEdge.push({x: p.e + nx * halfW, y: p.deckY, z: p.s + nz * halfW});
  }
  return {leftEdge, rightEdge};
}

function buildPedestrianOverpass(
  road: NarcoRoad,
  pts: SpanPoint[],
  totalLen: number,
  maxGroundAsl: number,
  ctx: BridgeBuildContext
): void {
  const deckW = pedestrianDeckWidth(road);
  const halfW = deckW * 0.5;
  const clearanceAsl = Math.max(1.4, maxGroundAsl) + 5.35;
  const rampLen = Math.min(18.0, totalLen * 0.28);

  for (const p of pts) {
    const distFromEnd = Math.min(p.arcM, totalLen - p.arcM);
    const t = rampLen > 0.5 ? smoothstep01(distFromEnd / rampLen) : 1.0;
    const baseGroundAsl = Math.max(1.38, p.rawGroundAsl) + 0.16;
    p.deckAsl = baseGroundAsl + (clearanceAsl - baseGroundAsl) * t;
    p.deckY = p.deckAsl - p.curveDrop;
  }

  let nextPostArc = 0;
  const {leftEdge, rightEdge} = computeBridgeEdges(pts, halfW);
  const name = road.name || 'Pedestrian Overpass';

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const segLen = Math.hypot(b.e - a.e, b.s - a.s);
    if (segLen < 0.2) continue;

    const lA = leftEdge[i];
    const rA = rightEdge[i];
    const lB = leftEdge[i + 1];
    const rB = rightEdge[i + 1];
    const slabH = 0.28;
    const v0 = a.arcM * 0.25;
    const v1 = b.arcM * 0.25;

    pushQuadUV(ctx.concrete, lA.x, lA.y, lA.z, rA.x, rA.y, rA.z, rB.x, rB.y, rB.z, lB.x, lB.y, lB.z, 0, v0, 1, v1);
    pushQuadUV(ctx.concrete, lB.x, lB.y - slabH, lB.z, rB.x, rB.y - slabH, rB.z, rA.x, rA.y - slabH, rA.z, lA.x, lA.y - slabH, lA.z, 0, v0, 1, v1);
    pushQuadUV(ctx.steel, lA.x, lA.y - slabH, lA.z, lA.x, lA.y, lA.z, lB.x, lB.y, lB.z, lB.x, lB.y - slabH, lB.z, 0, v0, 0.2, v1);
    pushQuadUV(ctx.steel, rB.x, rB.y - slabH, rB.z, rB.x, rB.y, rB.z, rA.x, rA.y, rA.z, rA.x, rA.y - slabH, rA.z, 0, v0, 0.2, v1);

    const dx = (b.e - a.e) / segLen;
    const dz = (b.s - a.s) / segLen;
    const nx = -dz;
    const nz = dx;
    for (const rh of [0.58, 1.12]) {
      for (const side of [-1, 1]) {
        const rxA = (side < 0 ? lA.x : rA.x) - side * nx * 0.06;
        const rzA = (side < 0 ? lA.z : rA.z) - side * nz * 0.06;
        const rxB = (side < 0 ? lB.x : rB.x) - side * nx * 0.06;
        const rzB = (side < 0 ? lB.z : rB.z) - side * nz * 0.06;
        pushBox(ctx.steel, (rxA + rxB) * 0.5, (a.deckY + b.deckY) * 0.5 + rh, (rzA + rzB) * 0.5, dx, dz, 0.055, 0.055, segLen + 0.04);
      }
    }

    while (nextPostArc <= b.arcM) {
      const f = segLen > 0.01 ? Math.max(0, Math.min(1, (nextPostArc - a.arcM) / segLen)) : 0;
      const py = a.deckY + (b.deckY - a.deckY) * f;
      for (const side of [-1, 1]) {
        const px = (side < 0 ? lA.x + (lB.x - lA.x) * f : rA.x + (rB.x - rA.x) * f) - side * nx * 0.06;
        const pz = (side < 0 ? lA.z + (lB.z - lA.z) * f : rA.z + (rB.z - rA.z) * f) - side * nz * 0.06;
        pushBox(ctx.steel, px, py + 0.56, pz, dx, dz, 0.05, 1.12, 0.05);
      }
      nextPostArc += 2.4;
    }

    // Physical walkable overpass deck + side railing barriers
    ctx.walkableBridges.push({
      lat1: a.lat, lon1: a.lon, lat2: b.lat, lon2: b.lon,
      halfWidthM: halfW, startElevM: a.deckAsl, midElevM: (a.deckAsl + b.deckAsl) * 0.5, endElevM: b.deckAsl, rampFraction: 0,
    });
    ctx.strips.push({
      lat1: a.lat, lon1: a.lon, lat2: b.lat, lon2: b.lon,
      halfWidthM: halfW,
      startElevM: a.deckAsl,
      endElevM: b.deckAsl,
      kind: 'overpass',
      roadName: name,
      roadWidthM: deckW,
      isElevated: true,
    });
    for (const side of [-1, 1]) {
      const offM = side * (halfW - 0.04);
      ctx.barriers.push({
        lat1: a.lat - (nz * offM) / ctx.metersPerLat,
        lon1: a.lon + (nx * offM) / ctx.metersPerLon,
        lat2: b.lat - (nz * offM) / ctx.metersPerLat,
        lon2: b.lon + (nx * offM) / ctx.metersPerLon,
        baseElevM: Math.min(a.deckAsl, b.deckAsl),
        topElevM: Math.max(a.deckAsl, b.deckAsl) + 1.15,
        thicknessM: 0.14,
        kind: 'bridge_railing',
      });
    }
  }

  // Grounded approach landing pads + support piers
  for (const endIdx of [0, pts.length - 1]) {
    const p = pts[endIdx];
    const dir = sampleSpanTangent(pts, p.arcM);
    pushBox(ctx.concrete, p.e, p.deckY - 0.14, p.s, dir.dx, dir.dz, deckW + 0.3, 0.36, 1.6);
  }
  for (const frac of totalLen > 45 ? [0.22, 0.78] : [0.25, 0.75]) {
    const p = sampleSpanPoint(pts, totalLen * frac);
    pushCylinderPillar(ctx.concrete, p.e, p.groundY - 0.8, p.s, 0.28, Math.max(1.2, p.deckY - 0.25 - (p.groundY - 0.8)), 10);
  }
}

function buildVehicularBridge(
  road: NarcoRoad,
  pts: SpanPoint[],
  totalLen: number,
  maxGroundAsl: number,
  minGroundAsl: number,
  ctx: BridgeBuildContext
): void {
  const width = Number.isFinite(road.width) && road.width > 0 ? road.width : 8.4;
  const halfW = width * 0.5;
  const lowerName = (road.name || '').toLowerCase();
  const isSwingBridge = lowerName.includes('swing');
  const spansWater = minGroundAsl < 0.35 || isSwingBridge;
  const isTrussBridge = isSwingBridge || (spansWater && totalLen > 24 && totalLen < 120);

  const startPt = pts[0];
  const endPt = pts[pts.length - 1];
  const startEndAsl =
    ctx.bridgeAbutments?.get(quantizeCoordKey(startPt.lat, startPt.lon)) ??
    Math.max(1.36, startPt.rawGroundAsl) + 0.18;
  const endEndAsl =
    ctx.bridgeAbutments?.get(quantizeCoordKey(endPt.lat, endPt.lon)) ??
    Math.max(1.36, endPt.rawGroundAsl) + 0.18;
  const bankAsl = Math.max(1.38, maxGroundAsl, startEndAsl, endEndAsl);
  const baseDeckAsl = spansWater ? Math.max(2.38, bankAsl + 0.72) : Math.max(1.88, bankAsl + 0.42);
  const crownRise = isSwingBridge
    ? 0.48
    : spansWater
      ? Math.min(1.85, Math.max(0.75, totalLen * 0.028))
      : Math.min(1.0, Math.max(0.35, totalLen * 0.018));

  for (const p of pts) {
    const u = totalLen > 0.1 ? p.arcM / totalLen : 0.5;
    const camber = Math.sin(u * Math.PI);
    const linearEndAsl = startEndAsl * (1 - u) + endEndAsl * u;
    const peakAsl = Math.max(linearEndAsl + 0.25, baseDeckAsl + crownRise);
    p.deckAsl = linearEndAsl * (1 - camber) + peakAsl * camber;
    p.deckY = p.deckAsl - p.curveDrop;
  }

  const {leftEdge, rightEdge} = computeBridgeEdges(pts, halfW);
  const name = road.name || 'Bridge';

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const segLen = Math.hypot(b.e - a.e, b.s - a.s);
    if (segLen < 0.25) continue;

    const lA = leftEdge[i];
    const rA = rightEdge[i];
    const lB = leftEdge[i + 1];
    const rB = rightEdge[i + 1];
    const deckThick = isTrussBridge ? 0.52 : 0.65;
    const v0 = a.arcM / 8.0;
    const v1 = b.arcM / 8.0;

    const girderBuf = isTrussBridge ? ctx.steel : ctx.concrete;
    pushQuadUV(ctx.asphalt, lA.x, lA.y, lA.z, rA.x, rA.y, rA.z, rB.x, rB.y, rB.z, lB.x, lB.y, lB.z, 0, v0, 1, v1);
    pushQuadUV(girderBuf, lB.x, lB.y - deckThick, lB.z, rB.x, rB.y - deckThick, rB.z, rA.x, rA.y - deckThick, rA.z, lA.x, lA.y - deckThick, lA.z, 0, v0, 1, v1);
    pushQuadUV(girderBuf, lA.x, lA.y - deckThick, lA.z, lA.x, lA.y + 0.16, lA.z, lB.x, lB.y + 0.16, lB.z, lB.x, lB.y - deckThick, lB.z, 0, v0, 0.3, v1);
    pushQuadUV(girderBuf, rB.x, rB.y - deckThick, rB.z, rB.x, rB.y + 0.16, rB.z, rA.x, rA.y + 0.16, rA.z, rA.x, rA.y - deckThick, rA.z, 0, v0, 0.3, v1);

    const dx = (b.e - a.e) / segLen;
    const dz = (b.s - a.s) / segLen;
    const nx = -dz;
    const nz = dx;
    const mx = (a.e + b.e) * 0.5;
    const mz = (a.s + b.s) * 0.5;
    const my = (a.deckY + b.deckY) * 0.5;
    const midAsl = (a.deckAsl + b.deckAsl) * 0.5;

    const railOff = spansWater ? halfW + 1.15 : halfW + 0.18;
    for (const side of [-1, 1]) {
      if (spansWater) {
        const offset = side * (halfW + 0.65);
        ctx.strips.push({
          lat1: a.lat - nz * offset / ctx.metersPerLat,
          lat2: b.lat - nz * offset / ctx.metersPerLat,
          lon1: a.lon + nx * offset / ctx.metersPerLon,
          lon2: b.lon + nx * offset / ctx.metersPerLon,
          halfWidthM: 1.15 / 2,
          startElevM: a.deckAsl + 0.24, endElevM: b.deckAsl + 0.24,
          kind: 'sidewalk', roadName: name, roadWidthM: 1.15, isElevated: true,
        });
        // Use the same endpoint height profile as collision, rather than a horizontal midpoint box.
        const lo = offset - 1.15 / 2, hi = offset + 1.15 / 2;
        // Left is the smaller signed offset; this gives the top face +Y winding.
        const l0 = {x:a.e + nx*lo,y:a.deckY + 0.24,z:a.s + nz*lo};
        const r0 = {x:a.e + nx*hi,y:a.deckY + 0.24,z:a.s + nz*hi};
        const l1 = {x:b.e + nx*lo,y:b.deckY + 0.24,z:b.s + nz*lo};
        const r1 = {x:b.e + nx*hi,y:b.deckY + 0.24,z:b.s + nz*hi};
        const slab = ctx.bridgeWalkways;
        pushQuadUV(slab,l0.x,l0.y,l0.z,r0.x,r0.y,r0.z,r1.x,r1.y,r1.z,l1.x,l1.y,l1.z);
        pushQuadUV(slab,r0.x,r0.y-0.24,r0.z,l0.x,l0.y-0.24,l0.z,l1.x,l1.y-0.24,l1.z,r1.x,r1.y-0.24,r1.z);
        pushQuadUV(slab,l0.x,l0.y-0.24,l0.z,l0.x,l0.y,l0.z,l1.x,l1.y,l1.z,l1.x,l1.y-0.24,l1.z);
        pushQuadUV(slab,r1.x,r1.y-0.24,r1.z,r1.x,r1.y,r1.z,r0.x,r0.y,r0.z,r0.x,r0.y-0.24,r0.z);
        if (i === 0) pushQuadUV(slab,r0.x,r0.y-0.24,r0.z,r0.x,r0.y,r0.z,l0.x,l0.y,l0.z,l0.x,l0.y-0.24,l0.z);
        if (i === pts.length-2) pushQuadUV(slab,l1.x,l1.y-0.24,l1.z,l1.x,l1.y,l1.z,r1.x,r1.y,r1.z,r1.x,r1.y-0.24,r1.z);
      }
      const px = mx + side * nx * railOff;
      const pz = mz + side * nz * railOff;
      pushBox(ctx.concrete, px, my + 0.28, pz, dx, dz, 0.24, 0.56, segLen + 0.12);
      pushBox(ctx.steel, px, my + 0.98, pz, dx, dz, 0.07, 0.08, segLen + 0.12);

      // Physical bridge parapet barrier
      const offM = side * railOff;
      ctx.barriers.push({
        lat1: a.lat - (nz * offM) / ctx.metersPerLat,
        lon1: a.lon + (nx * offM) / ctx.metersPerLon,
        lat2: b.lat - (nz * offM) / ctx.metersPerLat,
        lon2: b.lon + (nx * offM) / ctx.metersPerLon,
        baseElevM: Math.min(a.deckAsl, b.deckAsl),
        topElevM: Math.max(a.deckAsl, b.deckAsl) + 1.15,
        thicknessM: 0.28,
        kind: 'bridge_railing',
      });
    }

    const dashW = 0.13;
    pushQuadUV(
      ctx.laneWhite,
      a.e - nx * dashW, a.deckY + 0.02, a.s - nz * dashW,
      a.e + nx * dashW, a.deckY + 0.02, a.s + nz * dashW,
      b.e + nx * dashW, b.deckY + 0.02, b.s + nz * dashW,
      b.e - nx * dashW, b.deckY + 0.02, b.s - nz * dashW,
      0, 0, 1, 1
    );

    const deckHalf = halfW + (spansWater ? 1.15 : 0.25);
    ctx.walkableBridges.push({
      lat1: a.lat, lon1: a.lon, lat2: b.lat, lon2: b.lon,
      halfWidthM: deckHalf, startElevM: a.deckAsl, midElevM: midAsl, endElevM: b.deckAsl, rampFraction: 0,
    });
    ctx.strips.push({
      lat1: a.lat, lon1: a.lon, lat2: b.lat, lon2: b.lon,
      halfWidthM: halfW,
      startElevM: a.deckAsl,
      endElevM: b.deckAsl,
      kind: 'bridge',
      roadName: name,
      roadWidthM: deckHalf * 2,
      isElevated: true,
    });
  }

  // Steel-truss overhead superstructure (authentic Belize Swing Bridge / Pratt river truss)
  if (isTrussBridge) {
    const trussH = isSwingBridge ? 4.4 : 4.9;
    const bayCount = Math.max(4, Math.min(12, Math.round(totalLen / 5.5)));
    const trussHalfW = halfW + 0.18;
    for (let k = 0; k <= bayCount; k++) {
      const p = sampleSpanPoint(pts, (totalLen * k) / bayCount);
      const dir = sampleSpanTangent(pts, (totalLen * k) / bayCount);
      const nx = -dir.dz;
      const nz = dir.dx;
      const bayFrac = k / bayCount;
      const chordH = trussH * (0.62 + 0.38 * Math.sin(bayFrac * Math.PI));

      for (const side of [-1, 1]) {
        const px = p.e + side * nx * trussHalfW;
        const pz = p.s + side * nz * trussHalfW;
        pushBox(ctx.steel, px, p.deckY + chordH * 0.5, pz, dir.dx, dir.dz, 0.22, chordH, 0.22);
      }
      if (k > 0 && k < bayCount) {
        pushBox(ctx.steel, p.e, p.deckY + chordH, p.s, dir.dx, dir.dz, trussHalfW * 2 + 0.22, 0.22, 0.22);
      }
      if (k < bayCount) {
        const p2 = sampleSpanPoint(pts, (totalLen * (k + 1)) / bayCount);
        const nextH = trussH * (0.62 + 0.38 * Math.sin(((k + 1) / bayCount) * Math.PI));
        const bdx = p2.e - p.e, bdz = p2.s - p.s, bLen = Math.hypot(bdx, bdz) || 1;
        const udx = bdx / bLen, udz = bdz / bLen, unx = -udz, unz = udx;
        const topY = (p.deckY + chordH + p2.deckY + nextH) * 0.5;
        const midY = (p.deckY + p2.deckY) * 0.5 + (chordH + nextH) * 0.26;
        for (const side of [-1, 1]) {
          const cx = (p.e + p2.e) * 0.5 + side * unx * trussHalfW;
          const cz = (p.s + p2.s) * 0.5 + side * unz * trussHalfW;
          pushBox(ctx.steel, cx, topY, cz, udx, udz, 0.22, 0.24, bLen + 0.15);
          pushBox(ctx.steel, cx, midY, cz, udx, udz, 0.14, 0.14, bLen);
          pushBox(ctx.steel, cx, (p.deckY + topY) * 0.5, cz, udx, udz, 0.14, topY - p.deckY, 0.14);
        }
      }
    }
  }

  for (const endArc of [0.5, Math.max(0.5, totalLen - 0.5)]) {
    const p = sampleSpanPoint(pts, endArc), dir = sampleSpanTangent(pts, endArc);
    const abBase = Math.min(-2.8, p.groundY - 1.4), abH = Math.max(1.6, p.deckY - 0.45 - abBase);
    pushBox(ctx.concrete, p.e, abBase + abH * 0.5, p.s, dir.dx, dir.dz, width + 2.4, abH, 2.2);
  }

  if (isSwingBridge) {
    const mid = sampleSpanPoint(pts, totalLen * 0.5);
    pushCylinderPillar(ctx.concrete, mid.e, -4.2, mid.s, Math.min(3.2, halfW * 0.72), Math.max(2.0, mid.deckY - 0.45 + 4.2), 16);
  } else {
    const pierCount = totalLen > 40 ? 3 : totalLen > 18 ? 2 : 1;
    for (let k = 1; k <= pierCount; k++) {
      const p = sampleSpanPoint(pts, (totalLen * k) / (pierCount + 1));
      const dir = sampleSpanTangent(pts, (totalLen * k) / (pierCount + 1));
      const baseElev = Math.min(-3.8, p.groundY - 1.5), pierH = Math.max(1.5, p.deckY - 0.55 - baseElev);
      for (const side of [-0.62, 0.62]) {
        pushCylinderPillar(ctx.concrete, p.e - dir.dz * halfW * side, baseElev, p.s + dir.dx * halfW * side, 0.52, pierH, 10);
      }
    }
  }
}

function sampleSpanPoint(pts: SpanPoint[], arcM: number): SpanPoint {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (arcM >= a.arcM && arcM <= b.arcM) {
      const t = (arcM - a.arcM) / Math.max(0.001, b.arcM - a.arcM);
      return {
        e: a.e + (b.e - a.e) * t, s: a.s + (b.s - a.s) * t,
        groundY: a.groundY + (b.groundY - a.groundY) * t,
        rawGroundAsl: a.rawGroundAsl + (b.rawGroundAsl - a.rawGroundAsl) * t,
        curveDrop: a.curveDrop + (b.curveDrop - a.curveDrop) * t,
        deckY: a.deckY + (b.deckY - a.deckY) * t, deckAsl: a.deckAsl + (b.deckAsl - a.deckAsl) * t,
        arcM, lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t,
      };
    }
  }
  return pts[pts.length - 1];
}

function sampleSpanTangent(pts: SpanPoint[], arcM: number): {dx: number; dz: number} {
  for (let i = 0; i < pts.length - 1; i++) {
    if (arcM >= pts[i].arcM && arcM <= pts[i + 1].arcM) {
      const dx = pts[i + 1].e - pts[i].e, dz = pts[i + 1].s - pts[i].s, l = Math.hypot(dx, dz) || 1;
      return {dx: dx / l, dz: dz / l};
    }
  }
  return {dx: 1, dz: 0};
}
