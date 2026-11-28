/**
 * File: src/planet/finiteBarrierContact.ts — Layer 3 horizontal collision math.
 * Purpose: resolve finite railing/capsule contacts without infinite-line walls.
 * Responsibilities: planar segment crossing and endpoint-aware depenetration.
 * Non-responsibilities: spatial indexing, altitude filtering, player velocity,
 * full continuous collision against building polygons.
 * State: pure; no side effects, deterministic.
 * Depends on: none. Depended on by: worldCollisionSystem.ts,
 * tests/geodetic-bridge-traversal.ts.
 * Public surface: finiteBarrierContact; metres in local east/north coordinates.
 * Invariants: crossing must intersect both finite segments; near-end push uses
 * radial direction, not an infinite plane; no contact beyond capsule radius.
 * Limitations: destination penetration + centerline crossing, not full swept
 * capsule time-of-impact at grazing corners; fixed-step movement is expected.
 * Tests/knowledge: tests/geodetic-bridge-traversal.ts;
 * .aistudio/knowledge/project_engineering_reference/artifacts/geodesy-physics.md.
 * Status: Implemented, validation pending.
 */
export interface BarrierContact{nx:number;ny:number;push:number;t:number}
export function finiteBarrierContact(ax:number,ay:number,bx:number,by:number,
  fromX:number,fromY:number,clear:number,allowCross:boolean):BarrierContact|null{
  // Destination is origin. All other values are relative to that destination.
  const dx=bx-ax,dy=by-ay,lenSq=dx*dx+dy*dy;
  if(lenSq<.04)return null;
  const len=Math.sqrt(lenSq),t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/lenSq));
  const cx=ax+t*dx,cy=ay+t*dy,dist=Math.hypot(cx,cy);
  const before=dx*(fromY-ay)-dy*(fromX-ax),after=dx*(-ay)-dy*(-ax);
  // Intersect the motion with the actual barrier extent, not its extended line.
  if(allowCross&&before*after<0){
    const f=before/(before-after),ix=fromX*(1-f),iy=fromY*(1-f);
    const hitT=((ix-ax)*dx+(iy-ay)*dy)/lenSq;
    if(hitT>=0&&hitT<=1){
      const sign=before<0?-1:1;
      return {nx:-dy/len*sign,ny:dx/len*sign,push:clear+Math.abs(after)/len+.015,t:hitT};
    }
  }
  if(dist>=clear)return null;
  // A rounded endpoint is a capsule, not an infinite wall. Push radially away.
  if(dist>1e-6)return {nx:-cx/dist,ny:-cy/dist,push:clear-dist+.015,t};
  const sign=before<0?-1:1;
  return {nx:-dy/len*sign,ny:dx/len*sign,push:clear+.015,t};
}
