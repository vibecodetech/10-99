/**
 * File: src/planet/civilPolygonHoles.ts — native area with explicit interior holes.
 * L3 pure local geometry; owns convex residual faces only. Depends on
 * civilFootprintGeometry.ts and finitePolygonDifference.ts. Consumer pending
 * multipolygon relation reconstruction and native roundabout surface planning.
 * Public triangulateCivilPolygonWithHoles. Local east/south metres.
 * Deterministic; preserve explicit outer/inner source boundaries. Holes must
 * be strictly inside the outer ring and mutually disjoint. Reject touching,
 * overlapping or outside holes, malformed rings and work-budget overflow.
 * No invented circular shape, source relation assembly, grade or mesh/IO.
 * Tests civil-roundabout-holes.ts; knowledge notes/continuation.md. Staged.
 */
import {civilArea,intersectCivilConvex,triangulateCivilRing,type CivilTriangle,type CivilXZ} from './civilFootprintGeometry.ts';
import {subtractConvexPolygon} from './finitePolygonDifference.ts';
const EPS=1e-9;
const area=(r:readonly CivilXZ[])=>Math.abs(civilArea(r));
const cross=(a:CivilXZ,b:CivilXZ,p:CivilXZ)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
/** Exact finite edge contact: valid interior holes do not touch the outer
 * ring or each other. Drop only consecutive/closing duplicate vertices. */
function edges(r:readonly CivilXZ[]):[CivilXZ,CivilXZ][]{
 return r.map((a,i)=>[a,r[(i+1)%r.length]] as [CivilXZ,CivilXZ]).filter(([a,b])=>a.x!==b.x||a.z!==b.z);
}
function contact(a:CivilXZ,b:CivilXZ,c:CivilXZ,d:CivilXZ):boolean{
 const on=(u:CivilXZ,v:CivilXZ,p:CivilXZ)=>cross(u,v,p)===0&&p.x>=Math.min(u.x,v.x)&&p.x<=Math.max(u.x,v.x)&&p.z>=Math.min(u.z,v.z)&&p.z<=Math.max(u.z,v.z);
 const u=cross(a,b,c),v=cross(a,b,d),w=cross(c,d,a),x=cross(c,d,b);
 return (u<0&&v>0||u>0&&v<0)&&(w<0&&x>0||w>0&&x<0)||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
}
/** Subtract explicit hole triangles from already disjoint outer triangles.
 * Verify positive-area containment independently before subtraction; a hole
 * cannot be silently clipped to a rectangle or treated as another island. */
export function triangulateCivilPolygonWithHoles(outer:readonly CivilXZ[],holes:readonly (readonly CivilXZ[])[]):CivilTriangle[]{
 const outerTris=triangulateCivilRing(outer),inner=holes.map(r=>triangulateCivilRing(r));
 let work=0;const charge=(n:number)=>{work+=n;if(work>8_000_000)throw Error('Civil polygon holes work budget exceeded');};
 const intersects=(a:readonly CivilXZ[],b:readonly CivilXZ[])=>{charge(a.length*b.length);return area(intersectCivilConvex(a,b));};
 const touches=(a:readonly CivilXZ[],b:readonly CivilXZ[])=>{
  const ea=edges(a),eb=edges(b);for(const [u,v] of ea)for(const [w,x] of eb){charge(1);if(contact(u,v,w,x))return true;}return false;
 };
 let removed=0;
 for(const [i,ts] of inner.entries()){
  const expected=ts.reduce((s,t)=>s+area(t),0);
  let inside=0;for(const t of ts)for(const q of outerTris)inside+=intersects(t,q);
  if(touches(outer,holes[i])||Math.abs(inside-expected)>Math.max(EPS,expected*1e-10))throw Error('Civil hole outside or touches outer boundary');
  for(let j=0;j<i;j++){
   if(touches(holes[i],holes[j]))throw Error('Civil holes touch');
   for(const t of ts)for(const q of inner[j])if(intersects(t,q)>EPS)throw Error('Civil holes overlap');
  }
  removed+=expected;
 }
 let faces:CivilXZ[][]=outerTris.map(t=>[...t]);
 for(const hole of inner.flat()){
  const next:CivilXZ[][]=[];
  for(const face of faces){charge(face.length*hole.length);next.push(...subtractConvexPolygon(face,hole));}
  if(next.length>12000)throw Error('Civil polygon holes output budget exceeded');faces=next;
 }
 const out:CivilTriangle[]=[];
 for(const face of faces){
  if(civilArea(face)>0)face.reverse();
  for(let i=1;i+1<face.length;i++){
   const t=[face[0],face[i],face[i+1]] as const;if(civilArea(t)<-EPS)out.push(t);
  }
 }
 const expected=outerTris.reduce((s,t)=>s+area(t),0)-removed,actual=out.reduce((s,t)=>s+area(t),0);
 if(expected<=EPS||Math.abs(expected-actual)>Math.max(EPS,expected*1e-9))throw Error('Civil polygon with holes area conservation failure');
 return out;
}
