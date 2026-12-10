/**
 * File: src/planet/finiteBarrierContact.ts — Layer 3 horizontal collision math.
 * Purpose: resolve finite railing/capsule contacts without infinite-line walls.
 * Responsibilities: planar segment crossing, bounded capsule entry and
 * endpoint-aware depenetration.
 * Non-responsibilities: spatial indexing, altitude filtering, player velocity,
 * full continuous collision against building polygons.
 * State: pure; no side effects, deterministic.
 * Depends on: sweptBarrierContact.ts. Depended on by: gradedBarrierContact.ts,
 * tests/geodetic-bridge-traversal.ts.
 * Public surface: finiteBarrierContact; metres in local east/north coordinates.
 * Invariants: centerline crossing intersects both finite segments, side/cap
 * sweep intersects the finite capsule, no infinite-plane endpoint push.
 * Limitations: destination penetration, centerline crossing and finite capsule
 * entry; not full multi-obstacle or vertical CCD. Fixed-step motion expected.
 * R41: physical sub-20cm segments are valid barriers; only micron-scale
 * degenerate segments are excluded. Invalid finite geometry throws.
 * Tests/knowledge: tests/geodetic-bridge-traversal.ts,
 * tests/finite-short-barrier-contact.ts, tests/building-foundation-continuity.ts;
 * .aistudio/knowledge/project_engineering_reference/artifacts/geodesy-physics.md.
 * R42: retain radial normal and separate correction for missed capsule crossings.
 * R44: exact capsule entries also carry their normalized motion fraction; legacy
 * overlap/plane correction is not assigned a fictitious entry time.
 * Tests: tests/finite-barrier-sweep.ts, graded-barrier-sweep.ts. Local actual registry replay PASS;
 * pinned build/browser acceptance pending. Status: uncommitted candidate.
 */
import {sweepBarrierContact} from './sweptBarrierContact.ts';
export interface BarrierContact{nx:number;ny:number;push:number;t:number;correctionX?:number;correctionY?:number;fraction?:number}
export function finiteBarrierContact(ax:number,ay:number,bx:number,by:number,
  fromX:number,fromY:number,clear:number,allowCross:boolean):BarrierContact|null{
  // Destination is origin. All other values are relative to that destination.
  const dx=bx-ax,dy=by-ay,lenSq=dx*dx+dy*dy;
  if(!Number.isFinite(lenSq)||!Number.isFinite(fromX)||!Number.isFinite(fromY)||
     !Number.isFinite(clear)||clear<0)
    throw Error('Invalid finite barrier contact');
  // Real narrow masonry/rail faces can be much shorter than 20 cm. Retain
  // only a numerical degeneracy guard (one micron), not a gameplay-size cut.
  if(lenSq<=1e-12)return null;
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
  // A swept side/cap can intersect even with clear motion endpoints. Also
  // prevent endpoint overlap from ejecting a crossing body to the far side.
  // Retain ordinary side penetration/slide when no endpoint escape is possible.
  if(allowCross&&(dist>=clear||t===0||t===1)){
    const swept=sweepBarrierContact(ax,ay,bx,by,fromX,fromY,clear);
    if(swept)return swept;
  }
  if(dist>=clear)return null;
  // A rounded endpoint is a capsule, not an infinite wall. Push radially away.
  if(dist>1e-6)return {nx:-cx/dist,ny:-cy/dist,push:clear-dist+.015,t};
  const sign=before<0?-1:1;
  return {nx:-dy/len*sign,ny:dx/len*sign,push:clear+.015,t};
}
