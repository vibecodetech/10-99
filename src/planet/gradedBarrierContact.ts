/**
 * File: src/planet/gradedBarrierContact.ts — height-clipped finite contacts.
 * Purpose: admit only the portion of a linearly graded barrier intersecting
 * the player's vertical interval before performing horizontal capsule contact.
 * Responsibilities: affine height clipping, existing short-sill exception,
 * finite subsegment contact, original source station and height diagnostics.
 * Non-responsibilities: spatial indexing, world geometry, velocity integration,
 * vertical movement, general 3D CCD or multiple-obstacle sequencing.
 * L3 pure read-only contact math; no owned mutable state or IO.
 * Depends on finiteBarrierContact.ts, sweptBarrierContact.ts and
 * worldCollisionTypes.ts (type). Consumer horizontalCollisionResolution.ts.
 * Public gradedBarrierContact; EN metres relative to destination, ASL metres.
 * Invariants: no location exception, flat/full admitted segments retain prior
 * contact behavior; low and overhead sections cannot hide a later valid face.
 * Deterministic for fixed coordinates. Invalid heights throw explicitly.
 * Limits: constant avatar altitude, affine endpoint heights, existing one
 * micron source segment degeneracy and short-sill tolerance; no vertical CCD.
 * Exact singleton height contacts use circle math, not a fabricated segment.
 * Tests tests/graded-barrier-sweep.ts, building-openings.ts,
 * geodetic-bridge-traversal.ts, finite-barrier-sweep.ts.
 * Knowledge geodesy-physics.md, consolidated-repair-working.md; CHANGELOG.md.
 * R44: entry-only mode returns true capsule entry fractions over clipped spans;
 * no destination correction participates in first-contact arbitration.
 * Consumer firstBarrierEntry.ts; tests ordered-barrier-entry.ts.
 * Status: R44 candidate; full pinned/browser validation outstanding.
 */
import {finiteBarrierContact,type BarrierContact} from './finiteBarrierContact.ts';
import {sweepBarrierContact,sweepPointBarrierContact} from './sweptBarrierContact.ts';
import type {BarrierSegmentCollider} from './worldCollisionTypes.ts';

type HeightFace=Pick<BarrierSegmentCollider,'baseElevM'|'topElevM'|'endBaseElevM'|'endTopElevM'|'kind'>;
type Interval=readonly [number,number];
const FULL:readonly Interval[]=[[0,1]], EMPTY:readonly Interval[]=[];
const SILL_HEIGHT=.151,SILL_TOLERANCE=.005;
export type GradedContact=BarrierContact&{baseM:number;topM:number};

/** Clip the affine base/top against a fixed-height player. The legacy sill
 * exception is piecewise affine, so include its two transition roots as well. */
function admittedIntervals(bar:HeightFace,foot:number,head:number):readonly Interval[]{
 const base=bar.baseElevM,top=bar.topElevM,endBase=bar.endBaseElevM??base,endTop=bar.endTopElevM??top;
 if(![base,top,endBase,endTop,foot,head].every(Number.isFinite)||top<base||endTop<endBase||head<foot)
  throw new RangeError('Invalid graded barrier height interval');
 const db=endBase-base,dt=endTop-top;
 const masonry=bar.kind==='building_wall';
 // Keep the existing strict short-masonry tangent rule. It is not a
 // generalized step-height rule or an exception for other railing kinds.
 const active=(s:number)=>{
  const b=base+db*s,h=top+dt*s;
  return head>=b&&foot<=h&&!(masonry&&h-b<=SILL_HEIGHT&&foot>=h-SILL_TOLERANCE);
 };
 if(db===0&&dt===0)return active(0)?FULL:EMPTY;
 if(head<Math.min(base,endBase)||foot>Math.max(top,endTop))return EMPTY;
 const cuts=[0,1];
 // Every inequality is linear between these roots. Classifying each open
 // interval is exact for affine height data, unlike sparse contact probes.
 const addRoot=(value:number,delta:number,target:number)=>{
  if(delta===0)return;
  const s=(target-value)/delta;
  if(s>0&&s<1)cuts.push(s);
 };
 addRoot(base,db,head);addRoot(top,dt,foot);
 if(masonry){addRoot(top-base,dt-db,SILL_HEIGHT);addRoot(top,dt,foot+SILL_TOLERANCE);}
 cuts.sort((a,b)=>a-b);
 const intervals:Interval[]=[];
 for(let i=1;i<cuts.length;i++){
  const lo=cuts[i-1],hi=cuts[i];
  if(hi<=lo||!active((lo+hi)/2))continue;
  // A strict boundary of an admitted region is retained as its contact
  // infimum; it does not create a new wall outside the original segment.
  const previous=intervals[intervals.length-1];
  if(previous&&previous[1]===lo)intervals[intervals.length-1]=[previous[0],hi];
  else intervals.push([lo,hi]);
 }
 // Preserve the legacy inclusive height boundary for a real endpoint
 // with only an isolated admissible station. Strict sill equality remains
 // excluded by active(). No extra geometric length is fabricated.
 for(const t of cuts){
  if(active(t)&&!intervals.some(([lo,hi])=>t>=lo&&t<=hi))intervals.push([t,t]);
 }
 return intervals.sort((a,b)=>a[0]-b[0]);
}

/** Exact height-only tangency is a real point on a nondegenerate source
 * face. Preserve endpoint escape/overlap without making a line longer. */
function pointContact(x:number,y:number,fromX:number,fromY:number,clear:number,sweep:boolean):BarrierContact|null{
 const swept=sweep?sweepPointBarrierContact(x,y,fromX,fromY,clear):null;
 if(swept)return swept;
 const dist=Math.hypot(x,y);
 if(dist>=clear)return null;
 if(dist>1e-6)return {nx:-x/dist,ny:-y/dist,push:clear-dist+.015,t:0};
 // At the point centre prefer the incoming direction, with a deterministic
 // axis only for a completely stationary, coincident query.
 const length=Math.hypot(fromX-x,fromY-y);
 return {nx:length>1e-6?(fromX-x)/length:1,ny:length>1e-6?(fromY-y)/length:0,push:clear+.015,t:0};
}

/** Resolve the physically relevant subsegments, remapping their contact
 * stations to the original source so diagnostic heights remain truthful. */
export function gradedBarrierContact(bar:HeightFace,foot:number,head:number,
 ax:number,ay:number,bx:number,by:number,fromX:number,fromY:number,clear:number,sweep:boolean,entryOnly=false):GradedContact|null{
 // Reject malformed horizontal input and preserve R41's original source
 // degeneracy guard even when the height clip itself is empty.
 const lengthSq=(bx-ax)**2+(by-ay)**2;
 if(!Number.isFinite(lengthSq)||!Number.isFinite(fromX)||!Number.isFinite(fromY)||!Number.isFinite(clear)||clear<0)
  throw new RangeError('Invalid graded barrier geometry');
 if(lengthSq<=1e-12)return null;
 const intervals=admittedIntervals(bar,foot,head);
 if(!intervals.length)return null;
 const base=bar.baseElevM,top=bar.topElevM,db=(bar.endBaseElevM??base)-base,dt=(bar.endTopElevM??top)-top;
 const dx=bx-ax,dy=by-ay;
 let best:GradedContact|null=null,bestDistance=Infinity;
 for(const [lo,hi] of intervals){
  const x1=ax+dx*lo,y1=ay+dy*lo,x2=ax+dx*hi,y2=ay+dy*hi;
  // Preserve the old slide/penetration contract on fully admitted faces.
  // For clipped portions use the actual first cap/side entry when outside;
  // initial overlap and stationary queries still use finite depenetration.
  // Exact first-entry queries exclude legacy plane/destination pushouts.
  const contact=entryOnly?(lo===hi?sweepPointBarrierContact(x1,y1,fromX,fromY,clear):
    sweepBarrierContact(x1,y1,x2,y2,fromX,fromY,clear)):
    lo===hi?pointContact(x1,y1,fromX,fromY,clear,sweep):
    ((sweep&&(lo!==0||hi!==1)?sweepBarrierContact(x1,y1,x2,y2,fromX,fromY,clear):null)
    ??finiteBarrierContact(x1,y1,x2,y2,fromX,fromY,clear,sweep));
  if(!contact)continue;
  const t=lo+(hi-lo)*contact.t;
  const distance=entryOnly?contact.fraction??Infinity:sweep?Math.hypot((contact.correctionX??contact.nx*contact.push)-fromX,
    (contact.correctionY??contact.ny*contact.push)-fromY):-contact.push;
  // The piecewise sill rule can yield two disjoint spans. Prefer the
  // earliest corrected swept position, or deepest stationary overlap.
  if(distance>=bestDistance)continue;
  bestDistance=distance;best={...contact,t,baseM:base+db*t,topM:top+dt*t};
 }
 return best;
}
