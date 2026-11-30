/**
 * File: src/planet/finitePolygonDifference.ts — convex horizontal difference.
 * L3 pure geometry, caller owns inputs and outputs; no rendering, IO, or
 * terrain/source mutation. Depends on no modules; consumers junctionGapGeometry.ts,
 * medianPolygonMesh.ts. v0.1.91 removes repeated vertices and preserves an
 * untouched subject when intersection has no positive area.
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
/** Consecutive and closing duplicates are numerical artifacts, not edges. */
export function cleanPolygonRing<P extends XZ>(poly:readonly P[]):P[]{
 const out:P[]=[];
 for(const p of poly){
  if(!Number.isFinite(p.x)||!Number.isFinite(p.z))throw RangeError('Nonfinite polygon vertex');
  const q=out.at(-1);
  if(!q||Math.hypot(p.x-q.x,p.z-q.z)>EPS)out.push(p);
 }
 if(out.length>1&&Math.hypot(out[0].x-out[out.length-1].x,out[0].z-out[out.length-1].z)<=EPS)out.pop();
 return out;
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
 const clean=cleanPolygonRing(out);
 return Math.abs(signedPolygonArea(clean))>EPS?clean:[];
}
export function subtractConvexPolygon(subject:readonly XZ[],clip:readonly XZ[]):XZ[][]{
 const subjectRing=cleanPolygonRing(subject),clipRing=cleanPolygonRing(clip);
 const area=signedPolygonArea(clipRing);
 if(Math.abs(area)<=EPS)throw Error('Degenerate convex difference clip');
 if(Math.abs(signedPolygonArea(subjectRing))<=EPS)return [];
 const sign=Math.sign(area);
 // A disjoint or boundary-only clip must not subdivide a safe face. This
 // avoids geometric growth from irrelevant neighboring road triangles.
 let overlap=[...subjectRing];
 for(let i=0;i<clipRing.length&&overlap.length;i++)overlap=halfPlane(overlap,clipRing[i],clipRing[(i+1)%clipRing.length],sign);
 if(!overlap.length)return [subjectRing];
 let remainder=[...subjectRing];const outside:XZ[][]=[];
 // Every piece outside the next clip edge is final. Only the still-inside
 // remainder continues, so output pieces do not overlap in area.
 for(let i=0;i<clipRing.length&&remainder.length;i++){
  const a=clipRing[i],b=clipRing[(i+1)%clipRing.length],piece=halfPlane(remainder,a,b,-sign);
  if(piece.length)outside.push(piece);
  remainder=halfPlane(remainder,a,b,sign);
 }
 return outside;
}
