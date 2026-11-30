/**
 * File: src/planet/finitePolygonDifference.ts — convex horizontal difference.
 * L3 pure geometry, caller owns inputs and outputs; no rendering, IO, or
 * terrain/source mutation. Depends on no modules; consumer junctionGapGeometry.ts.
 * Public subtractConvexPolygon, signedPolygonArea. Local east/south metres.
 * Contract: subtract a convex clip ring from a convex subject, producing
 * disjoint convex pieces. Boundary-only contact retains subject area; reject
 * degenerate clips. Caller triangulates and supplies elevation.
 * Deterministic; near-zero numerical fragments discarded (1e-9 square metres).
 * No general polygon union, holes, self-intersecting rings or geographic projection.
 * Tests tests/junction-gap-surfaces.ts; world-reconstruction.md; v0.1.66-alpha.
 */
export type XZ={x:number;z:number};
const EPS=1e-9;
const cross=(a:XZ,b:XZ,p:XZ)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
export function signedPolygonArea(p:readonly XZ[]):number{
 if(p.length<3)return 0;
 // Relative origin avoids cancellation for distant chunk-local coordinates.
 return p.slice(1,-1).reduce((area,v,i)=>area+cross(p[0],v,p[i+2])/2,0);
}
function halfPlane(poly:readonly XZ[],a:XZ,b:XZ,sign:number):XZ[]{
 if(!poly.length)return [];
 const out:XZ[]=[];
 let prev=poly[poly.length-1],d=sign*cross(a,b,prev);
 for(const next of poly){
  const n=sign*cross(a,b,next);
  // Split at the exact line, not a broad overlap tolerance.
  if((d>=0)!==(n>=0)){const t=d/(d-n);out.push({x:prev.x+(next.x-prev.x)*t,z:prev.z+(next.z-prev.z)*t});}
  if(n>=0)out.push(next);
  prev=next;d=n;
 }
 return Math.abs(signedPolygonArea(out))>EPS?out:[];
}
export function subtractConvexPolygon(subject:readonly XZ[],clip:readonly XZ[]):XZ[][]{
 const area=signedPolygonArea(clip);
 if(Math.abs(area)<=EPS)throw Error('Degenerate convex difference clip');
 if(Math.abs(signedPolygonArea(subject))<=EPS)return [];
 let remainder=[...subject];const outside:XZ[][]=[],sign=Math.sign(area);
 // Every piece outside the next clip edge is final. Only the still-inside
 // remainder continues, so output pieces do not overlap in area.
 for(let i=0;i<clip.length&&remainder.length;i++){
  const a=clip[i],b=clip[(i+1)%clip.length],piece=halfPlane(remainder,a,b,-sign);
  if(piece.length)outside.push(piece);
  remainder=halfPlane(remainder,a,b,sign);
 }
 return outside;
}
