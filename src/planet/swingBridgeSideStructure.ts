/**
 * File: src/planet/swingBridgeSideStructure.ts
 * Purpose: reconstruct the observed historic Swing Bridge's open-top side girders.
 * Responsibilities: sloped side plates, yellow outer walkway balustrades and matching barriers.
 * Non-responsibilities: bridge deck alignment, structural load rating, opening mechanism.
 * Layer: L2-derived runtime geometry; stateless; no external requests.
 * Depends on: chunkBridgeProfile.ts, chunkBridgeBuilder.ts (types), chunkSlopedBeam.ts,
 * chunkGeometryUtils.ts. Consumer: chunkBridgeBuilder.ts. Units: local metres, degrees.
 * Contract: no overhead member crosses carriageway; side barriers follow deck grade;
 * outer offset is the actual deck edge passed by chunkBridgeBuilder.ts.
 * Dimensions are provisional photo-informed estimates, not a measured survey.
 * Tests: tests/north-front-truck.ts (open-top fixture). Knowledge: artifacts/dump-truck.md.
 * Status: reconstructed approximation; visual/runtime verification pending.
 */
import type {SpanPoint} from './chunkBridgeProfile.ts';
import type {BridgeBuildContext} from './chunkBridgeBuilder.ts';
import {emitSlopedBeam} from './chunkSlopedBeam.ts';
import {pushBox} from './chunkGeometryUtils.ts';

export function emitSwingBridgeSides(a:SpanPoint,b:SpanPoint,halfW:number,ctx:BridgeBuildContext,outer:number):void {
  const dx=b.e-a.e,dz=b.s-a.s,len=Math.hypot(dx,dz);
  if(len<.25)return;
  const ux=dx/len,uz=dz/len,nx=-uz,nz=ux;
  // Use the existing yellow material buffer when available, otherwise steel.
  const rail=ctx.yellowGuardrail??ctx.steel;
  for(const side of [-1,1]){
    const point=(p:SpanPoint,off:number,h:number)=>({x:p.e+nx*off*side,y:p.deckY+h,z:p.s+nz*off*side});
    const barrier=(off:number,base:number,top:number,thicknessM:number)=>{
      const p=point(a,off,0),q=point(b,off,0);
      ctx.barriers.push({lat1:a.lat-(p.z-a.s)/ctx.metersPerLat,lon1:a.lon+(p.x-a.e)/ctx.metersPerLon,
        lat2:b.lat-(q.z-b.s)/ctx.metersPerLat,lon2:b.lon+(q.x-b.e)/ctx.metersPerLon,
        baseElevM:a.deckAsl+base,endBaseElevM:b.deckAsl+base,
        topElevM:a.deckAsl+top,endTopElevM:b.deckAsl+top,thicknessM,kind:'bridge_railing'});
    };
    // Riveted plate girder alongside the carriageway, outside the travel lane.
    const girder=halfW+.09;
    emitSlopedBeam(ctx.steel,point(a,girder,.53),point(b,girder,.53),.16,1.06);
    emitSlopedBeam(rail,point(a,girder,1.07),point(b,girder,1.07),.22,.08);
    barrier(girder,0,1.11,.22);
    // Outer pedestrian balustrade: rail and pickets, with sloped base/top.
    // Outer rail shares the actual walkway edge supplied by the deck builder.
    emitSlopedBeam(rail,point(a,outer,1.27),point(b,outer,1.27),.065,.065);
    emitSlopedBeam(rail,point(a,outer,.32),point(b,outer,.32),.055,.055);
    const count=Math.max(1,Math.ceil(len/.65));
    for(let i=0;i<=count;i++){
      const t=i/count,p=point(a,outer,.78),q=point(b,outer,.78);
      pushBox(rail,p.x+(q.x-p.x)*t,p.y+(q.y-p.y)*t,p.z+(q.z-p.z)*t,ux,uz,.045,.96,.045);
    }
    barrier(outer,.24,1.30,.07);
  }
}
