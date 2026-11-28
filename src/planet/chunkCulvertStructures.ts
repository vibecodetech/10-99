/**
 * Purpose: clipped canal crossing support and evidence-backed crossing rails.
 * Responsibility: support below pavement; no speculative roadside parapets.
 * Dependencies: resolved crossing spec, geometry primitives and collision types.
 * Invariant: soffit follows pavement grade and rail geometry shares physical endpoints.
 */
import type {CulvertCrossingSpec} from './chunkCorridorTypes.ts';
import {pushBox,type PosNormUvBuf} from './chunkGeometryUtils.ts';
import {emitSlopedBeam} from './chunkSlopedBeam.ts';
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
   for(const h of [0.50,0.92])emitSlopedBeam(ctx.yellowGuardrail,{...a,y:a.y+h},{...b,y:b.y+h},0.08,0.08);
   const n=Math.max(2,Math.ceil(len/2.6)+1);
   for(let i=0;i<n;i++){const t=i/(n-1);pushBox(ctx.yellowGuardrail,a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t+0.5,a.z+(b.z-a.z)*t,dx,dz,0.09,1,0.09);}
   ctx.barriers.push({lat1:c.lat1-nz*off/ctx.metersPerLat,lon1:c.lon1+nx*off/ctx.metersPerLon,lat2:c.lat2-nz*off/ctx.metersPerLat,lon2:c.lon2+nx*off/ctx.metersPerLon,baseElevM:c.deckStartAsl,topElevM:c.deckStartAsl+1,endBaseElevM:c.deckEndAsl,endTopElevM:c.deckEndAsl+1,thicknessM:0.09,kind:'canal_railing'});
  }
 }
}
