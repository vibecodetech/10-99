/**
 * File: src/planet/buildingStairPlan.ts — evidence-gated two-storey circulation.
 * L3 derived architecture; owns immutable candidate layout, not meshes, state,
 * source tags, terrain or permanent assets. Depends on buildingStoreyPlan.mjs
 * and its .d.mts, buildingInteriorShell.ts types, buildingDoorGeometry.ts types.
 * Consumers buildingMultiStoreyPlan.ts, chunkBuildingBuilder.ts (overlap), buildingTwoStoreys.ts, tests/building-two-storeys.ts.
 * Public planTwoStoreys, stairPoint, hasStoreyFootprintConflict, TwoStoreyPlan. Local east/up/south metres,
 * common chunk datum. Deterministic, no IO. One flight per call; caller supplies
 * explicit or provisional storey provenance and optional adjacent-flight reservation.
 * Consumer buildingMultiStoreyPlan.ts assembles complete multi-storey plans;
 * simple polygon clearance, dry grade and no known overlap required by caller.
 * v0.1.48 adds intermediate lateral candidates for narrow feasible floor plates;
 * buildingMultiStoreyPlan.ts retries alternate non-overlapping flights.
 * Tests: tests/storey-mask-repair.ts.
 * v0.1.29 buildingStairFootprint.ts allows bounded concave candidates with full
 * rectangle/edge clearance. Tests building-concave-stairs.ts.
 * Invariants: unchanged envelope, >=2.40 m clear height, >=1.45 m clear stair
 * width, <=.18 m riser, .32 m tread, 1.25 m landings, reserved entry swing.
 * No assertion of actual staircase location, fire code, surveyed dimensions
 * or room plan. Unsafe/unknown layouts return null and preserve old shell.
 * Tests building-two-storeys.ts; Issue #1 BUILD-02; knowledge world-reconstruction.md.
 * Status experimental, inferred layout, CI/owner acceptance pending.
 */
import {validateBuildingStoreyPlan,type ValidatedStorey} from './buildingStoreyPlan.mjs';
import {stairFootprint} from './buildingStairFootprint.ts';
import type {InteriorPoint,InteriorShell} from './buildingInteriorShell.ts';
import type {DoorDefinition} from './buildingDoorGeometry.ts';
const WIDTH=1.45,TREAD=.32,LANDING=1.25,SLAB=.18,MARGIN=.40;
export type TwoStoreyPlan={
 ground:InteriorShell;upper:InteriorShell;storeys:readonly ValidatedStorey[];
 start:InteriorPoint;ux:number;uz:number;count:number;rise:number;
 width:number;tread:number;run:number;slabThickness:number;
};
type Input={ring:readonly InteriorPoint[];shell:InteriorShell;door:DoorDefinition;
 wallTopY:number;sourceLevels:number;source:string;clear:(p:InteriorPoint)=>boolean;
 reserve?:(plan:TwoStoreyPlan)=>boolean};
const cross=(a:InteriorPoint,b:InteriorPoint,c:InteriorPoint)=>
 (b.e-a.e)*(c.s-a.s)-(b.s-a.s)*(c.e-a.e);

/** Positive along = uphill, lateral metres measured from the flight center. */
export function stairPoint(p:TwoStoreyPlan,along:number,lateral:number):InteriorPoint{
 return {e:p.start.e+p.ux*along-p.uz*lateral,s:p.start.s+p.uz*along+p.ux*lateral};
}

/** Fast convex predicate; nonconvex or ambiguous rings use the separately
 * validated simple-polygon planner rather than this half-plane shortcut. */
function convexSign(ring:readonly InteriorPoint[]):number{
 if(ring.length<4||ring.length>16)return 0;
 let sign=0;
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],c=ring[(i+2)%ring.length];
  const turn=cross(a,b,c);
  if(!Number.isFinite(turn)||Math.abs(turn)<1e-6)return 0;
  if(!sign)sign=Math.sign(turn);
  if(turn*sign<=0)return 0;
  for(const p of ring)if(cross(a,b,p)*sign< -1e-6)return 0;
 }
 return sign;
}

/** Find a centered straight flight aligned with an actual footprint edge.
 * Both direction choices and lateral positions are tested; no arbitrary
 * enlargement. Candidate corridor includes both landings and wall margin. */
export function planTwoStoreys(input:Input):TwoStoreyPlan|null{
 const {ring,shell,door,wallTopY,sourceLevels,source,clear}=input;
 if(sourceLevels!==2||!source.trim())return null;
 const sign=convexSign(ring);
 const polygon=sign?null:stairFootprint(ring);
 if(!sign&&!polygon)return null;
 const upperY=shell.ceilingY,lowerCeiling=upperY-SLAB;
 if(lowerCeiling-shell.floorY<Math.max(2.40,shell.doorHeight+.25)||
    wallTopY-upperY<2.40)return null;
 const riseTotal=upperY-shell.floorY,count=Math.ceil(riseTotal/.18),rise=riseTotal/count,run=count*TREAD;
 if(!Number.isFinite(rise)||count<2||count>24)return null;
 const storeys=validateBuildingStoreyPlan({baseM:shell.floorY,roofM:wallTopY,storeys:[
  {floorM:shell.floorY,ceilingM:lowerCeiling,source,confidence:'inferred'},
  {floorM:upperY,ceilingM:wallTopY,source,confidence:'inferred'}
 ]});
 const ground={...shell,ceilingY:lowerCeiling},upper={...shell,entryEdge:-1,floorY:upperY,ceilingY:wallTopY};
 const center={e:ring.reduce((n,p)=>n+p.e,0)/ring.length,s:ring.reduce((n,p)=>n+p.s,0)/ring.length};
 const inside=(p:InteriorPoint)=>ring.every((a,i)=>{
  const b=ring[(i+1)%ring.length];
  return cross(a,b,p)*sign>=MARGIN*Math.hypot(b.e-a.e,b.s-a.s);
 });
 const doorCenter={e:door.hinge.e+door.ux*door.width/2,s:door.hinge.s+door.uz*door.width/2};
 // Preserve the existing convex candidate order; concave outlines add
 // triangulation-centroid anchors, with bounded full-footprint fit checks.
 for(const anchor of polygon?.anchors??[center])for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],len=Math.hypot(b.e-a.e,b.s-a.s);
  for(const direction of [1,-1])for(const offset of [0,2,-2,4,-4,1.2,-1.2,1.6,-1.6,3,-3]){
   const ux=(b.e-a.e)/len*direction,uz=(b.s-a.s)/len*direction;
   const start={e:anchor.e-ux*run/2-uz*offset,s:anchor.s-uz*run/2+ux*offset};
   const plan:TwoStoreyPlan={ground,upper,storeys,start,ux,uz,count,rise,width:WIDTH,tread:TREAD,run,slabThickness:SLAB};
   const half=WIDTH/2+.10;
   const corners=[stairPoint(plan,-LANDING,-half),stairPoint(plan,-LANDING,half),
    stairPoint(plan,run+LANDING,-half),stairPoint(plan,run+LANDING,half)];
   const fits=polygon?polygon.fits([corners[0],corners[1],corners[3],corners[2]],MARGIN):corners.every(inside);
   if(!fits||input.reserve&&!input.reserve(plan))continue;
   // Reserve the complete door sweep plus a walking approach. Distance to
   // the candidate rectangle is conservative, not a point-only clearance.
   const de=doorCenter.e-start.e,ds=doorCenter.s-start.s;
   const along=de*ux+ds*uz,lateral=-de*uz+ds*ux;
   const dx=Math.max(-LANDING-along,0,along-run-LANDING);
   const dz=Math.max(Math.abs(lateral)-half,0);
   if(Math.hypot(dx,dz)<door.width+1.05)continue;
   // Check actual source occupancy along the entire reserved corridor. The
   // caller also rejects known grade and overlapping-building conflicts.
   let valid=true;
   for(let x=-LANDING;x<=run+LANDING+.001&&valid;x+=.35)
    for(const z of [-half,0,half])if(!clear(stairPoint(plan,x,z))){valid=false;break;}
   if(valid&&corners.every(clear))return plan;
  }
 }
 return null;
}

/** Reject any intersecting or touching source polygon in the same chunk. This
 * conservative test also catches a fully contained annex, not just stair points.
 * Cross-chunk ownership still requires a separate spatial reconciliation pass. */
export function hasStoreyFootprintConflict(ring:readonly InteriorPoint[],others:readonly (readonly InteriorPoint[])[]):boolean{
 const bounds=(r:readonly InteriorPoint[])=>({
  e0:Math.min(...r.map(p=>p.e)),e1:Math.max(...r.map(p=>p.e)),
  s0:Math.min(...r.map(p=>p.s)),s1:Math.max(...r.map(p=>p.s))});
 const a=bounds(ring);
 const inside=(p:InteriorPoint,r:readonly InteriorPoint[])=>{
  let hit=false;
  for(let i=0,j=r.length-1;i<r.length;j=i++){
   const u=r[i],v=r[j];
   if((u.s>p.s)!==(v.s>p.s)&&p.e<(v.e-u.e)*(p.s-u.s)/(v.s-u.s)+u.e)hit=!hit;
  }
  return hit;
 };
 const intersect=(a:InteriorPoint,b:InteriorPoint,c:InteriorPoint,d:InteriorPoint)=>{
  if(Math.max(a.e,b.e)<Math.min(c.e,d.e)||Math.max(c.e,d.e)<Math.min(a.e,b.e)||
     Math.max(a.s,b.s)<Math.min(c.s,d.s)||Math.max(c.s,d.s)<Math.min(a.s,b.s))return false;
  return cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0;
 };
 for(const other of others){
  if(other.length<3)continue;
  const b=bounds(other);
  if(a.e1<b.e0||b.e1<a.e0||a.s1<b.s0||b.s1<a.s0)continue;
  if(inside(ring[0],other)||inside(other[0],ring))return true;
  for(let i=0;i<ring.length;i++)for(let j=0;j<other.length;j++)
   if(intersect(ring[i],ring[(i+1)%ring.length],other[j],other[(j+1)%other.length]))return true;
 }
 return false;
}
