/**
 * File: src/planet/civilGroundCoverage.ts — finite native replacement coverage.
 * L3 pure validation; owns temporary convex masks and bounded work counter.
 * Depends on civilFootprintGeometry.ts, finitePolygonDifference.ts.
 * Consumer civilGroundReplacement.ts; tests civil-ground-replacement.ts.
 * Public CivilGroundCoverage, rejectCivilOverlaps, rejectCivilObstacles.
 * East/south metres. Positive-area legacy geometry must be fully covered by
 * reviewed native tops or explicit removal polygons. Degenerate XZ projections
 * (vertical walls) are checked as finite segments, not silently discarded.
 * Deterministic; no area expansion or inferred terrain opening. Micrometre
 * segment tolerance is numerical only; reject budget overflow explicitly.
 * No survey, IO, collision registration or renderer ownership. Staged.
 */
import {civilArea,intersectCivilConvex,type CivilXZ} from './civilFootprintGeometry.ts';
import {subtractConvexPolygon} from './finitePolygonDifference.ts';
const EPS=1e-9,LINE_EPS=1e-6;
type Bounds={minX:number;maxX:number;minZ:number;maxZ:number};
type Entry={ring:readonly CivilXZ[];bounds:Bounds};
const bounds=(ring:readonly CivilXZ[]):Bounds=>({minX:Math.min(...ring.map(p=>p.x)),maxX:Math.max(...ring.map(p=>p.x)),minZ:Math.min(...ring.map(p=>p.z)),maxZ:Math.max(...ring.map(p=>p.z))});
const overlap=(a:Bounds,b:Bounds)=>a.minX<=b.maxX+LINE_EPS&&b.minX<=a.maxX+LINE_EPS&&a.minZ<=b.maxZ+LINE_EPS&&b.minZ<=a.maxZ+LINE_EPS;
const cross=(a:CivilXZ,b:CivilXZ,p:CivilXZ)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
const area=(p:readonly CivilXZ[])=>Math.abs(civilArea(p));
function entry(ring:readonly CivilXZ[]):Entry{
 if(ring.length<3||ring.length>2048||ring.some(p=>![p.x,p.z].every(Number.isFinite))||area(ring)<=EPS)throw Error('Invalid civil coverage polygon');
 const sign=Math.sign(civilArea(ring));
 for(let i=0;i<ring.length;i++)if(sign*cross(ring[i],ring[(i+1)%ring.length],ring[(i+2)%ring.length])< -EPS)throw Error('Nonconvex civil coverage polygon');
 return {ring,bounds:bounds(ring)};
}
/** Clip a finite edge to a convex polygon, retaining only actual interval
 * coverage. The tolerance is normal-distance, not an extended station. */
function segmentInside(a:CivilXZ,b:CivilXZ,ring:readonly CivilXZ[]):[number,number]|null{
 let lo=0,hi=1;const sign=Math.sign(civilArea(ring));
 for(let i=0;i<ring.length;i++){
  const u=ring[i],v=ring[(i+1)%ring.length],len=Math.hypot(v.x-u.x,v.z-u.z);
  if(len<=LINE_EPS)continue;
  const d=sign*cross(u,v,a)/len+LINE_EPS,e=sign*cross(u,v,b)/len+LINE_EPS;
  if(d<0&&e<0)return null;
  if(d<0||e<0){const t=d/(d-e);if(d<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);}
  if(hi<lo)return null;
 }
 return [lo,hi];
}
export class CivilGroundCoverage{
 private readonly entries:Entry[];
 private work=0;
 private readonly maxWork:number;
 constructor(rings:readonly (readonly CivilXZ[])[],maxWork=12_000_000){
  if(!Number.isInteger(maxWork)||maxWork<=0||rings.length>12000)throw Error('Invalid civil coverage budget');
  this.maxWork=maxWork;this.entries=rings.map(entry);
 }
 private charge(n:number):void{this.work+=n;if(this.work>this.maxWork)throw Error('Civil coverage budget exceeded');}
 /** Return exact coverage of a convex triangle or a vertical projected face. */
 covers(ring:readonly CivilXZ[]):boolean{
  if(ring.length!==3||ring.some(p=>![p.x,p.z].every(Number.isFinite)))throw Error('Invalid civil coverage query');
  const box=bounds(ring),near=this.entries.filter(e=>{this.charge(1);return overlap(e.bounds,box);});
  if(area(ring)>EPS){
   let pieces:CivilXZ[][]=[[...ring]];
   for(const e of near){
    pieces=pieces.flatMap(p=>{this.charge(p.length*e.ring.length);return subtractConvexPolygon(p,e.ring);});
    if(pieces.length>2048)throw Error('Civil coverage residual budget exceeded');
    if(!pieces.length)return true;
   }
   return pieces.reduce((n,p)=>n+area(p),0)<=EPS;
  }
  // Vertical faces project to a line. Use the longest of their three edges;
  // every point of that finite segment, not just its endpoints, must be owned.
  let a=ring[0],b=ring[0],length=0;
  for(const u of ring)for(const v of ring){const d=Math.hypot(u.x-v.x,u.z-v.z);if(d>length){length=d;a=u;b=v;}}
  const intervals=near.flatMap(e=>{this.charge(e.ring.length);const t=segmentInside(a,b,e.ring);return t?[t]:[];}).sort((x,y)=>x[0]-y[0]);
  if(!intervals.length)return false;
  let end=0;
  for(const [lo,hi] of intervals){if((lo-end)*length>LINE_EPS)return false;end=Math.max(end,hi);}
  return (1-end)*length<=LINE_EPS;
 }
}
/** All native top polygons have a single physical owner, including in
 * overlaps created by separate mapped areas. Reject positive-area overlap. */
export function rejectCivilOverlaps(rings:readonly (readonly CivilXZ[])[],label:string):void{
 const entries=rings.map(entry);let work=0;
 for(let i=0;i<entries.length;i++)for(let j=0;j<i;j++){
  if(++work>12_000_000)throw Error('Civil overlap budget exceeded');
  const a=entries[i],b=entries[j];
  if(overlap(a.bounds,b.bounds)&&area(intersectCivilConvex(a.ring,b.ring))>EPS)throw Error('Overlapping '+label);
 }
}
/** Obstacles are finite convex polygons supplied by authoritative building
 * and water clearance, not guessed bounding rectangles. */
export function rejectCivilObstacles(rings:readonly (readonly CivilXZ[])[],obstacles:readonly (readonly CivilXZ[])[],label:string):void{
 const a=rings.map(entry),b=obstacles.map(entry);let work=0;
 for(const u of a)for(const v of b){
  if(++work>12_000_000)throw Error('Civil obstacle budget exceeded');
  if(overlap(u.bounds,v.bounds)&&area(intersectCivilConvex(u.ring,v.ring))>EPS)throw Error('Civil ground overlaps '+label);
 }
}
