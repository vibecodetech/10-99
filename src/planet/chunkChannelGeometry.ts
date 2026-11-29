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
 * v0.1.29: roadCrossingIntervals.ts retains every positive opening interval;
 * physical-corridor-surfaces.ts includes parallel-road clearance regression.
 * v0.1.31: waterwayRailPolicy.ts selects evidence and side/material; shared
 * physicalMetalRailing.ts emits geometry and finite barrier. Tests waterway-rail-policy.ts.
 * v0.1.32 per-bank parallel cuts retain opposite protection; tests road-dimension-policy.ts.
 * v0.1.51 canalTerminalGeometry.ts emits exact observed endpoint with clearance guard,
 * retaining wall, coping and rail collision. Tests princess-margaret-terminal.ts.
 * v0.1.39: elevated natural river ribbons, no unverified concrete bank.
 * Tests inland-terrain-continuity.ts. Channel stages and bank geometry provisional.
 */
import {emitObservedCanalTerminal} from './canalTerminalGeometry.ts';
import {railForSegment} from '../world/waterwayRailPolicy.ts';
import {emitPhysicalMetalRailing} from './physicalMetalRailing.ts';
import {channelBedAsl} from '../world/channelTerrainProfile.ts';
import {bankWallWidth} from './channelRoadClearance.ts';
import {pedestrianOpenSpans} from './roadCrossingIntervals.ts';
import {createRoadSurfaceProjector} from './roadSurfaceTriangles.ts';
import type {ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
import {pushBox,pushQuadUV,type PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {BarrierSegmentCollider,SurfaceStripCollider} from './worldCollisionSystem.ts';
interface Context {
 waterBuf:PosNormUvBuf;bankBuf:PosNormUvBuf;coverBuf:PosNormUvBuf;railBuf:PosNormUvBuf;steelRailBuf?:PosNormUvBuf;
 promenadeStrips:SurfaceStripCollider[];barriers:BarrierSegmentCollider[];
 metersPerLat:number;metersPerLon:number;ownsWaterway:(id:string)=>boolean;
}
/**
 * Given crossing break intervals inside [0, 1], returns the remaining open
 * unobstructed sub-intervals where canal coping & safety railings belong.
 */
// Shared interval union retains short physical coping and rail spans.
export function emitChannelGeometry(waterSegs:readonly ResolvedWaterwaySegment[],ctx:Context):void {
 const {waterBuf,bankBuf,coverBuf,railBuf,promenadeStrips,barriers,metersPerLat,metersPerLon,ownsWaterway}=ctx;
  let arc = 0;
  for (const seg of waterSegs) {
    // Full corridor stays available for occupancy; only the owner emits geometry.
    if (!ownsWaterway(seg.waterwayId)) continue;
    const rail=railForSegment(seg);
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

    // Elevated river ribbons share source endpoint heights rather than sea level.
    const startY=seg.inlandRiver?.startWaterY??seg.waterY,endY=seg.inlandRiver?.endWaterY??seg.waterY;
    pushQuadUV(
      waterBuf,
      seg.a.e - seg.nx * seg.halfW, startY, seg.a.s - seg.nz * seg.halfW,
      seg.a.e + seg.nx * seg.halfW, startY, seg.a.s + seg.nz * seg.halfW,
      seg.b.e + seg.nx * seg.halfW, endY, seg.b.s + seg.nz * seg.halfW,
      seg.b.e - seg.nx * seg.halfW, endY, seg.b.s - seg.nz * seg.halfW,
      0, v0, 1, v1
    );

    // Natural inland banks are terrain, not an invented continuous concrete wall.
    if(seg.inlandRiver)continue;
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
    // Each bank combines real transverse openings with only its own
    // parallel-road conflicts. A missing optional field is legacy input.
    const fullWallH = Math.max(0.85, seg.bankTopY - wallBot);
    const mxFull = (seg.a.e + seg.b.e) * 0.5;
    const mzFull = (seg.a.s + seg.b.s) * 0.5;

    for (const side of [-1, 1]) {
      const bank=side===1?'right':'left';
      const subSpans=pedestrianOpenSpans([...seg.crossingBreaks,...(seg.bankBreaks?.[bank]??[])]);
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

        // In east/south coordinates the positive normal is geographic right.
        // Bank evidence is independent of waterway ID and material selection.
        if(rail&&subLen>=.35&&(rail.side==='both'||rail.side===(side===1?'right':'left'))){
          const target=rail.finish==='yellow'?railBuf:ctx.steelRailBuf;
          if(!target)throw Error('Missing material buffer for '+rail.finish+' bank railing');
          const point=(t:number)=>({
            x:seg.a.e+(seg.b.e-seg.a.e)*t+side*seg.nx*wallOff,
            z:seg.a.s+(seg.b.s-seg.a.s)*t+side*seg.nz*wallOff,
            y:seg.bankTopY+.12,
            lat:seg.a.lat+(seg.b.lat-seg.a.lat)*t-side*seg.nz*wallOff/metersPerLat,
            lon:seg.a.lon+(seg.b.lon-seg.a.lon)*t+side*seg.nx*wallOff/metersPerLon,
            asl:seg.bankTopAsl+.12
          });
          emitPhysicalMetalRailing(target,barriers,{a:point(t0),b:point(t1),heightM:rail.heightM,postSpacingM:rail.postSpacingM});
        }
      }
    }
    // Only the independently observed exact end receives transverse concrete
    // and railing; the helper rejects crossing/road clearance conflicts.
    emitObservedCanalTerminal(seg,ctx);
  }

}
