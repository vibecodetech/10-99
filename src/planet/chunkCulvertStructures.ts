/**
 * Purpose: clipped canal crossing support and evidence-backed crossing rails.
 * Responsibility: support below pavement; no speculative roadside parapets.
 * Dependencies: resolved crossing spec, geometry primitives and collision types.
 * Invariant: soffit follows pavement grade and rail geometry shares physical endpoints.
 * File src/planet/chunkCulvertStructures.ts; L3, caller owns buffers.
 * v0.1.31 uses physicalMetalRailing.ts; consumers chunkRoadBuilder.ts,
 * tests/physical-corridor-surfaces.ts. No bank-to-crossing evidence inference.
 * Local metres and WGS84 ASL; deterministic, no IO. CI/live pending.
 */
import type {CulvertCrossingSpec} from './chunkCorridorTypes.ts';
import {type PosNormUvBuf} from './chunkGeometryUtils.ts';
import {emitSlopedBeam} from './chunkSlopedBeam.ts';
import {emitPhysicalMetalRailing} from './physicalMetalRailing.ts';
import type {BarrierSegmentCollider} from './worldCollisionSystem.ts';
interface Context{concrete:PosNormUvBuf;yellowGuardrail:PosNormUvBuf;barriers:BarrierSegmentCollider[];metersPerLat:number;metersPerLon:number;ownsRoad:(id:string)=>boolean}
export function emitCulvertStructures(culverts:readonly CulvertCrossingSpec[],ctx:Context):void{
 for(const c of culverts){
  if(!ctx.ownsRoad(c.roadId))continue;
  const dx=c.bx-c.ax,dz=c.bz-c.az,len=Math.hypot(dx,dz);if(len<0.15)continue;
  const nx=-dz/len,nz=dx/len;
  // The pavement remains the top; do not generate a raised concrete obstacle.
  emitSlopedBeam(ctx.concrete,{x:c.ax,y:c.deckStartY-0.23,z:c.az},{x:c.bx,y:c.deckEndY-0.23,z:c.bz},c.halfW*2,0.36);
  if(!c.pedestrian||!c.yellowRail)continue;
  for(const side of [-1,1]){
   const off=side*Math.max(0.05,c.halfW-0.05),a={x:c.ax+nx*off,y:c.deckStartY,z:c.az+nz*off},b={x:c.bx+nx*off,y:c.deckEndY,z:c.bz+nz*off};
   // Crossing evidence remains distinct from bank evidence. Use the same
   // geometry/collider emitter once the crossing has an admitted rail.
   emitPhysicalMetalRailing(ctx.yellowGuardrail,ctx.barriers,{
    a:{...a,lat:c.lat1-nz*off/ctx.metersPerLat,lon:c.lon1+nx*off/ctx.metersPerLon,asl:c.deckStartAsl},
    b:{...b,lat:c.lat2-nz*off/ctx.metersPerLat,lon:c.lon2+nx*off/ctx.metersPerLon,asl:c.deckEndAsl},
    heightM:1,postSpacingM:2.6});

  }
 }
}
