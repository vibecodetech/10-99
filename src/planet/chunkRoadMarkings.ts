/**
 * 10-99 System B — Continuous Sidewalk Ribbon & Post-Junction Road Marking Emitters
 *
 * Purpose:
 *   Emits mitered continuous outer sidewalk ribbons (top walk surface, roadway
 *   curb riser, and grounded outer skirt) and clean post-junction lane markings
 *   (dashed centerlines, solid edge lines, and zebra crosswalks) with verified
 *   `+Y` upward normals.
 * Responsibilities:
 *   - Emit continuous sidewalks synchronized with road miters, including variable endpoint curb heights.
 *   - Consumer roadSidewalkSpans.ts emits lowered bridge-landing aprons with exact support.
 *   - Emit lane markings strictly outside junction interiors and roundabouts.
 *   - Follow each segment's longitudinal grade instead of floating at midpoint height.
 *   - v0.1.45 roadDashIntervals.ts preserves whole-way paint phase across subdivisions.
 * Dependencies:
 *   - `./chunkCorridorTypes.ts`, `./chunkGeometryUtils.ts`, `./roadSurfaceTriangles.ts` (type).
 * Consumer: chunkRoadBuilder.ts; sidewalk emitter returns the actual top quad.
 * Tests: tests/road-surface-parity.ts.
 * Invariants:
 *   - All horizontal ribbons emit FrontSide CCW `+Y` normals.
 * Limitations:
 *   - Stateless pure geometry buffer helpers.
 */

import {roadDashIntervals} from './roadDashIntervals.ts';
import type {CorridorVertex} from './chunkCorridorTypes.ts';
import type {RoadSurfaceQuad} from './roadSurfaceTriangles.ts';
import {pushQuadUV, type PosNormUvBuf} from './chunkGeometryUtils.ts';

export function lerpPt(
  a: {x: number; y: number; z: number},
  b: {x: number; y: number; z: number},
  t: number
): {x: number; y: number; z: number} {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
  };
}

export function emitContinuousSidewalkRibbon(
  buf: PosNormUvBuf,
  inA: {x: number; y: number; z: number},
  inB: {x: number; y: number; z: number},
  outA: {x: number; y: number; z: number},
  outB: {x: number; y: number; z: number},
  stepH: number,
  v0: number,
  v1: number,
  isLeft: boolean,
  endStepH: number = stepH
): RoadSurfaceQuad {
  const drop = 0.34;
  // Return precisely the top vertices supplied to pushQuadUV; skirts do not support feet.
  const raisedA={...inA,y:inA.y+stepH},raisedB={...inB,y:inB.y+endStepH};
  const top:RoadSurfaceQuad=isLeft?[outA,raisedA,raisedB,outB]:[raisedA,outA,outB,raisedB];
  const [a,b,c,d]=top;
  pushQuadUV(buf,a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z,d.x,d.y,d.z,0,v0,1,v1);
  if (isLeft) {
    pushQuadUV(buf, inB.x, inB.y - 0.04, inB.z, inB.x, inB.y + endStepH, inB.z, inA.x, inA.y + stepH, inA.z, inA.x, inA.y - 0.04, inA.z, 0, v0, 0.2, v1);
    pushQuadUV(buf, outA.x, outA.y - drop, outA.z, outA.x, outA.y, outA.z, outB.x, outB.y, outB.z, outB.x, outB.y - drop, outB.z, 0, v0, 0.2, v1);
  } else {
    pushQuadUV(buf, inA.x, inA.y - 0.04, inA.z, inA.x, inA.y + stepH, inA.z, inB.x, inB.y + endStepH, inB.z, inB.x, inB.y - 0.04, inB.z, 0, v0, 0.2, v1);
    pushQuadUV(buf, outB.x, outB.y - drop, outB.z, outB.x, outB.y, outB.z, outA.x, outA.y, outA.z, outA.x, outA.y - drop, outA.z, 0, v0, 0.2, v1);
  }
  return top;
}

export function emitCrosswalk(
  buf: PosNormUvBuf, a: CorridorVertex, b: CorridorVertex, segLen: number,
  centerM: number, nx: number, nz: number, maxLateral: number, y: number
): void {
  const d0 = Math.max(0.1, centerM - 1.15);
  const d1 = Math.min(segLen - 0.1, centerM + 1.15);
  if (d1 - d0 < 1.0) return;
  const t0 = d0 / segLen;
  const t1 = d1 / segLen;
  // Input y is the pavement midpoint datum; follow the actual longitudinal grade.
  const y0=y+(b.y-a.y)*(t0-.5),y1=y+(b.y-a.y)*(t1-.5);
  const cx0 = a.e + (b.e - a.e) * t0;
  const cz0 = a.s + (b.s - a.s) * t0;
  const cx1 = a.e + (b.e - a.e) * t1;
  const cz1 = a.s + (b.s - a.s) * t1;
  const bw = 0.24;
  for (let lat = -maxLateral + 0.4; lat <= maxLateral - 0.4; lat += 0.95) {
    pushQuadUV(
      buf,
      cx0 + nx * (lat - bw), y0, cz0 + nz * (lat - bw),
      cx0 + nx * (lat + bw), y0, cz0 + nz * (lat + bw),
      cx1 + nx * (lat + bw), y1, cz1 + nz * (lat + bw),
      cx1 + nx * (lat - bw), y1, cz1 + nz * (lat - bw),
      0, 0, 1, 1
    );
  }
}

export function emitDashedLine(
  buf: PosNormUvBuf, a: CorridorVertex, b: CorridorVertex, segLen: number,
  startM: number, endM: number, nx: number, nz: number, y: number,
  halfLineW: number, dashLen: number, gapLen: number, arcStartM?:number
): void {
  // Preserve the legacy local origin for external callers; production road
  // meshes supply whole-way arc distance so densification cannot reset dashes.
  const phase=arcStartM??0;
  const intervals=roadDashIntervals(startM,endM,phase,dashLen,gapLen);
  for(const [d,d1] of intervals){
    const t0 = d / segLen;
    const t1 = d1 / segLen;
  // Input y is the pavement midpoint datum; follow the actual longitudinal grade.
  const y0=y+(b.y-a.y)*(t0-.5),y1=y+(b.y-a.y)*(t1-.5);
    const x0 = a.e + (b.e - a.e) * t0;
    const z0 = a.s + (b.s - a.s) * t0;
    const x1 = a.e + (b.e - a.e) * t1;
    const z1 = a.s + (b.s - a.s) * t1;
    pushQuadUV(
      buf,
      x0 - nx * halfLineW, y0, z0 - nz * halfLineW,
      x0 + nx * halfLineW, y0, z0 + nz * halfLineW,
      x1 + nx * halfLineW, y1, z1 + nz * halfLineW,
      x1 - nx * halfLineW, y1, z1 - nz * halfLineW,
      0, 0, 1, 1
    );
  }
}

export function emitEdgeLine(
  buf: PosNormUvBuf, a: CorridorVertex, b: CorridorVertex, segLen: number,
  startM: number, endM: number, nx: number, nz: number,
  lateralOffset: number, y: number, halfLineW: number
): void {
  const t0 = startM / segLen;
  const t1 = endM / segLen;
  // Input y is the pavement midpoint datum; follow the actual longitudinal grade.
  const y0=y+(b.y-a.y)*(t0-.5),y1=y+(b.y-a.y)*(t1-.5);
  const x0 = a.e + (b.e - a.e) * t0 + nx * lateralOffset;
  const z0 = a.s + (b.s - a.s) * t0 + nz * lateralOffset;
  const x1 = a.e + (b.e - a.e) * t1 + nx * lateralOffset;
  const z1 = a.s + (b.s - a.s) * t1 + nz * lateralOffset;
  pushQuadUV(
    buf,
    x0 - nx * halfLineW, y0, z0 - nz * halfLineW,
    x0 + nx * halfLineW, y0, z0 + nz * halfLineW,
    x1 + nx * halfLineW, y1, z1 + nz * halfLineW,
    x1 - nx * halfLineW, y1, z1 - nz * halfLineW,
    0, 0, 1, 1
  );
}
