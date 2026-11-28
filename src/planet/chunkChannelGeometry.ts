/**
 * Purpose: emit open water, bank geometry, covered drains and evidence-backed rails.
 * Responsibilities: separate walkable tops from bank walls; honor crossing breaks.
 * Non-responsibilities: terrain sampling, acquisition and road ownership.
 * Dependencies: corridor types, reconstruction evidence and mesh primitives.
 * File: src/planet/chunkChannelGeometry.ts; consumer: chunkUrbanPropsBuilder.ts.
 * Depends additionally on channelRoadClearance.ts and ../world/channelTerrainProfile.ts.
 * Invariant: physical covers use exact rendered triangles, not rounded strip caps;
 * depends on roadSurfaceTriangles.ts for inverse chunk projection.
 * Rails use the same endpoints as their meshes;
 * bed ASL shared with hydrology; continuous lower wall remains submerged.
 * Tests: tests/physical-corridor-surfaces.ts, tests/channel-road-continuity.ts.
 * Limitations: channel dimensions and bank heights are provisional estimates.
 */
import {hasObservedYellowCanalRail} from '../world/reconstructionCorrections.ts';
import {channelBedAsl} from '../world/channelTerrainProfile.ts';
import {bankWallWidth} from './channelRoadClearance.ts';
import {createRoadSurfaceProjector} from './roadSurfaceTriangles.ts';
import type {ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
import {pushBox,pushQuadUV,type PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {BarrierSegmentCollider,SurfaceStripCollider} from './worldCollisionSystem.ts';
interface Context {
 waterBuf:PosNormUvBuf;bankBuf:PosNormUvBuf;coverBuf:PosNormUvBuf;railBuf:PosNormUvBuf;
 promenadeStrips:SurfaceStripCollider[];barriers:BarrierSegmentCollider[];
 metersPerLat:number;metersPerLon:number;ownsWaterway:(id:string)=>boolean;
}
/**
 * Given crossing break intervals inside [0, 1], returns the remaining open
 * unobstructed sub-intervals where canal coping & safety railings belong.
 */
function subtractBreakIntervals(breaks: ReadonlyArray<[number, number]>): Array<[number, number]> {
  if (breaks.length === 0) return [[0, 1]];
  const sorted = [...breaks].sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const [s, e] of sorted) {
    if (merged.length === 0 || s > merged[merged.length - 1][1]) {
      merged.push([s, e]);
    } else {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], e);
    }
  }
  const open: Array<[number, number]> = [];
  let cursor = 0;
  for (const [s, e] of merged) {
    if (s > cursor + 0.02) open.push([cursor, s]);
    cursor = Math.max(cursor, e);
  }
  if (1 - cursor > 0.02) open.push([cursor, 1]);
  return open;
}


export function emitChannelGeometry(waterSegs:readonly ResolvedWaterwaySegment[],ctx:Context):void {
 const {waterBuf,bankBuf,coverBuf,railBuf,promenadeStrips,barriers,metersPerLat,metersPerLon,ownsWaterway}=ctx;
  let arc = 0;
  for (const seg of waterSegs) {
    // Full corridor stays available for occupancy; only the owner emits geometry.
    if (!ownsWaterway(seg.waterwayId)) continue;
    const isCanalOrDrain = seg.kind === 'canal' || seg.kind === 'drain';
    // Covered roadside drainage: top slab and support share the same endpoints.
    // Do not render water, raised bank walls or rails across a walkable cover.
    if (seg.kind === 'drain' && seg.drainCover) {
      const cover=seg.drainCover, h=seg.halfW+0.24;
      // Exact finite cover footprint: preserve real open drainage beyond slab ends.
      const a={x:seg.a.e-seg.nx*h,y:cover.startY,z:seg.a.s-seg.nz*h};
      const b={x:seg.a.e+seg.nx*h,y:cover.startY,z:seg.a.s+seg.nz*h};
      const c={x:seg.b.e+seg.nx*h,y:cover.endY,z:seg.b.s+seg.nz*h};
      const d={x:seg.b.e-seg.nx*h,y:cover.endY,z:seg.b.s-seg.nz*h};
      pushQuadUV(coverBuf,a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z,d.x,d.y,d.z);
      const project=createRoadSurfaceProjector(seg.a.lat+seg.a.s/metersPerLat,seg.a.lon-seg.a.e/metersPerLon,metersPerLat,metersPerLon);
      promenadeStrips.push({lat1:seg.a.lat,lon1:seg.a.lon,lat2:seg.b.lat,lon2:seg.b.lon,
        halfWidthM:h,startElevM:cover.startAsl,endElevM:cover.endAsl,
        kind:'sidewalk',roadName:'Covered roadside drainage',roadWidthM:h*2,triangles:project(a,b,c,d)});
      continue;
    }
    const v0 = arc * 0.1;
    const v1 = (arc + seg.len) * 0.1;
    arc += seg.len;

    // Continuous +Y upward water surface ribbon (passes cleanly under culverts/bridges!)
    pushQuadUV(
      waterBuf,
      seg.a.e - seg.nx * seg.halfW, seg.waterY, seg.a.s - seg.nz * seg.halfW,
      seg.a.e + seg.nx * seg.halfW, seg.waterY, seg.a.s + seg.nz * seg.halfW,
      seg.b.e + seg.nx * seg.halfW, seg.waterY, seg.b.s + seg.nz * seg.halfW,
      seg.b.e - seg.nx * seg.halfW, seg.waterY, seg.b.s - seg.nz * seg.halfW,
      0, v0, 1, v1
    );

    // Concrete U-channel floor slab beneath shallow urban canals/drains
    if (isCanalOrDrain) {
      // Shared bed ASL, rather than a second shallower decorative channel floor.
      const bedY = channelBedAsl(seg.kind)-seg.curveDrop;
      pushQuadUV(
        bankBuf,
        seg.a.e - seg.nx * seg.halfW, bedY, seg.a.s - seg.nz * seg.halfW,
        seg.a.e + seg.nx * seg.halfW, bedY, seg.a.s + seg.nz * seg.halfW,
        seg.b.e + seg.nx * seg.halfW, bedY, seg.b.s + seg.nz * seg.halfW,
        seg.b.e - seg.nx * seg.halfW, bedY, seg.b.s - seg.nz * seg.halfW,
        0, v0, 1, v1
      );
    }

    // Lower retaining walls run continuously below road decks; upper coping & yellow railings
    // ONLY appear on open unobstructed spans (cleanly broken across every road/bridge crossing!).
    const wallBot = channelBedAsl(seg.kind)-seg.curveDrop-.05;
    const wallW = bankWallWidth(seg);
    const subSpans = subtractBreakIntervals(seg.crossingBreaks);
    const fullWallH = Math.max(0.85, seg.bankTopY - wallBot);
    const mxFull = (seg.a.e + seg.b.e) * 0.5;
    const mzFull = (seg.a.s + seg.b.s) * 0.5;

    for (const side of [-1, 1]) {
      const wallOff = seg.halfW + wallW * 0.45;
      // Submerged/lower retaining concrete bank wall (kept below culvert road soffit)
      // Crossing breaks must not leave a concrete lower wall above water across
      // a low approach. Only the submerged retaining foundation stays continuous.
      const lowerTop = Math.min(seg.bankTopY - 0.18, seg.waterY - .05);
      const lowerH = Math.max(.05, lowerTop - wallBot);
      pushBox(
        bankBuf,
        mxFull + side * seg.nx * wallOff,
        wallBot + lowerH * 0.5,
        mzFull + side * seg.nz * wallOff,
        seg.ux,
        seg.uz,
        wallW,
        lowerH,
        seg.len + 0.16
      );

      // Upper bank wall coping + anchored yellow canal safety railings on unobstructed spans ONLY
      for (const [t0, t1] of subSpans) {
        const subLen = (t1 - t0) * seg.len;
        if (subLen < 0.08) continue;
        const tMid = (t0 + t1) * 0.5;
        const sx = seg.a.e + (seg.b.e - seg.a.e) * tMid;
        const sz = seg.a.s + (seg.b.s - seg.a.s) * tMid;
        const wallX = sx + side * seg.nx * wallOff;
        const wallZ = sz + side * seg.nz * wallOff;

        // Upper retaining wall + coping cap flush with ground/sidewalk
        pushBox(bankBuf, wallX, wallBot + fullWallH * 0.5, wallZ, seg.ux, seg.uz, wallW, fullWallH, subLen + 0.08);
        pushBox(bankBuf, wallX, seg.bankTopY + 0.06, wallZ, seg.ux, seg.uz, wallW + 0.14, 0.12, subLen + 0.08);

        if (seg.kind === 'canal' && hasObservedYellowCanalRail(seg.waterwayId) && subLen >= 0.35) {
          const railOff = seg.halfW + wallW * 0.45;
          const rx = sx + side * seg.nx * railOff;
          const rz = sz + side * seg.nz * railOff;
          // Seat posts 6 cm directly into coping cap (top at seg.bankTopY + 0.12) so zero gap/floating
          emitSafetyYellowRailing(railBuf, rx, seg.bankTopY + 0.08, rz, seg.ux, seg.uz, subLen);

          // 1:1 synchronized horizontal physical railing barrier collider!
          const latA = seg.a.lat + (seg.b.lat - seg.a.lat) * t0 - (side * seg.nz * railOff) / metersPerLat;
          const lonA = seg.a.lon + (seg.b.lon - seg.a.lon) * t0 + (side * seg.nx * railOff) / metersPerLon;
          const latB = seg.a.lat + (seg.b.lat - seg.a.lat) * t1 - (side * seg.nz * railOff) / metersPerLat;
          const lonB = seg.a.lon + (seg.b.lon - seg.a.lon) * t1 + (side * seg.nx * railOff) / metersPerLon;
          barriers.push({
            lat1: latA,
            lon1: lonA,
            lat2: latB,
            lon2: lonB,
            baseElevM: seg.bankTopAsl,
            topElevM: seg.bankTopAsl + 1.055,
            thicknessM: 0.09,
            kind: 'canal_railing',
          });
        }
      }
    }
  }

}
function emitSafetyYellowRailing(
  railBuf: PosNormUvBuf, cx: number, baseY: number, cz: number,
  ux: number, uz: number, railLen: number
): void {
  pushBox(railBuf, cx, baseY + 0.92, cz, ux, uz, 0.08, 0.09, railLen);
  pushBox(railBuf, cx, baseY + 0.50, cz, ux, uz, 0.07, 0.07, railLen);
  const posts = Math.max(2, Math.min(18, Math.floor(railLen / 2.6) + 1));
  for (let p = 0; p < posts; p++) {
    const t = posts > 1 ? p / (posts - 1) - 0.5 : 0;
    // Extend post 0.06 m down into the concrete coping cap so it is physically anchored
    pushBox(railBuf, cx + ux * railLen * t, baseY + 0.45, cz + uz * railLen * t, ux, uz, 0.09, 1.02, 0.09);
  }
}

