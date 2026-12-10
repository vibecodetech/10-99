/**
 * File: src/planet/firstBarrierEntry.ts — global finite-contact arbitration.
 * Purpose: choose the earliest physical entering contact on an unchanged
 * requested short movement, across all active chunk barrier owners.
 * Responsibilities: conservative cell candidate coverage, exact graded
 * capsule entry comparison, deterministic equal-time tie, safe path retreat.
 * Non-responsibilities: iterative overlap recovery, polygon/vertical collision,
 * long relocation, velocity integration, runtime index or persistent state.
 * L3 read-only query; depends on collisionCellCoverage.ts, gradedBarrierContact.ts,
 * worldCollisionIndex.ts and worldCollisionTypes.ts (types); consumer
 * horizontalCollisionResolution.ts. Public firstBarrierEntry. WGS84 degrees,
 * local EN metres, ASL. Deterministic for identical registered source geometry;
 * no IO. Invariant: all candidates evaluated against original destination,
 * first entry stops along original path instead of applying a normal offset.
 * Limits: outside-start finite capsule entry and inward initial-overlap gate,
 * fixed body altitude, <4.5m steps;
 * no residual within-step sliding or general continuous collision solver.
 * Existing post-entry polygon/overlap pushouts may still alter the result.
 * Failures: invalid geometry throws through graded contact; bounded index
 * fallback scans registered chunk barriers. Tests tests/ordered-barrier-entry.ts,
 * finite-barrier-sweep.ts, graded-barrier-sweep.ts; knowledge geodesy-physics.md,
 * consolidated-repair-working.md; CHANGELOG.md. Status: R44 local candidate.
 */
import {horizontalBarrierCellKeys} from './collisionCellCoverage.ts';
import {gradedBarrierContact,type GradedContact} from './gradedBarrierContact.ts';
import type {IndexedChunk} from './worldCollisionIndex.ts';
import type {BarrierSegmentCollider} from './worldCollisionTypes.ts';

type Entry={chunkId:string;bar:BarrierSegmentCollider;contact:GradedContact;fraction:number;lat:number;lon:number};
/** Use geometry and owner identity, not iteration order, for exact time ties. */
function tieKey(id:string,b:BarrierSegmentCollider):string{
 const endpoints=[[b.lat1,b.lon1,b.baseElevM,b.topElevM],
  [b.lat2,b.lon2,b.endBaseElevM??b.baseElevM,b.endTopElevM??b.topElevM]].map(x=>x.join(',')).sort();
 return [b.kind,b.thicknessM,...endpoints,id].join('|');
}

/** The caller owns the short-step policy and local metric. Candidate sampling
 * uses the original path bounds; corrections never mutate another candidate's
 * query. A pathwise safety margin keeps the body on the known approach route. */
export function firstBarrierEntry(indexed:ReadonlyMap<string,IndexedChunk>,active:ReadonlySet<string>,
 fromLat:number,fromLon:number,toLat:number,toLon:number,my:number,mx:number,
 foot:number,head:number,radius:number):Entry|null{
 const dx=(toLon-fromLon)*mx,dy=(toLat-fromLat)*my,step=Math.hypot(dx,dy);
 if(step<=1e-6)return null;
 const extra=Math.max(0,radius-1.2);
 const keys=horizontalBarrierCellKeys(fromLat,fromLon,toLat,toLon,extra/my,extra/mx);
 let best:Entry|null=null,overlap:Entry|null=null;
 // Search all active owners before applying any displacement. Deduplicate
 // spatial aliases within each owner; physical duplicate faces retain a tie.
 for(const id of active){
  const entry=indexed.get(id);if(!entry)continue;
  const bars=keys===null?entry.bundle.barriers:keys.length===1?
    entry.cells.get(keys[0])?.barriers??[]:[...new Set(keys.flatMap(key=>entry.cells.get(key)?.barriers??[]))];
  for(const bar of bars){
   if(head<Math.min(bar.baseElevM,bar.endBaseElevM??bar.baseElevM)||foot>Math.max(bar.topElevM,bar.endTopElevM??bar.topElevM))continue;
   const ax=(bar.lon1-toLon)*mx,ay=(bar.lat1-toLat)*my,bx=(bar.lon2-toLon)*mx,by=(bar.lat2-toLat)*my;
   const clear=radius+bar.thicknessM*.5;
   // Finite swept AABB is a conservative broad phase before the exact roots.
   // Non-finite geometry is deliberately sent to the exact helper to fail.
   if([ax,ay,bx,by,clear].every(Number.isFinite)&&clear>=0&&(
     Math.max(ax,bx)+clear<Math.min(-dx,0)||Math.min(ax,bx)-clear>Math.max(-dx,0)||
     Math.max(ay,by)+clear<Math.min(-dy,0)||Math.min(ay,by)-clear>Math.max(-dy,0)))continue;
   const contact=gradedBarrierContact(bar,foot,head,ax,ay,bx,by,-dx,-dy,clear,true,true);
   // Only analytic entering roots have a physical time. A later entry must
   // not conceal a blocking crossing from an already-overlapped face. Use the
   // start's finite penetration normal and existing crossing policy to gate
   // inward movement, while leaving clear retreat from overlap eligible.
   const f=contact?.fraction;
   // Even a source with a later entering root can also have a separate
   // initially overlapped admitted span (the graded sill split case).
   if(-dx>=Math.min(ax,bx)-clear&&-dx<=Math.max(ax,bx)+clear&&
      -dy>=Math.min(ay,by)-clear&&-dy<=Math.max(ay,by)+clear){
    const start=gradedBarrierContact(bar,foot,head,ax+dx,ay+dy,bx+dx,by+dy,0,0,clear,false);
    if(start&&dx*start.nx+dy*start.ny< -1e-6&&
      gradedBarrierContact(bar,foot,head,ax,ay,bx,by,-dx,-dy,clear,true)){
     if(!overlap||start.push>overlap.contact.push||start.push===overlap.contact.push&&tieKey(id,bar)<tieKey(overlap.chunkId,overlap.bar))
      overlap={chunkId:id,bar,contact:start,fraction:0,lat:fromLat,lon:fromLon};
    }
   }
   if(!contact||f===undefined)continue;
   if(best&&(f>best.fraction||f===best.fraction&&tieKey(id,bar)>=tieKey(best.chunkId,best.bar)))continue;
   const stop=Math.max(0,f-.015/step);
   best={chunkId:id,bar,contact,fraction:f,lat:fromLat+(toLat-fromLat)*stop,lon:fromLon+(toLon-fromLon)*stop};
  }
 }
 return overlap??best;
}
