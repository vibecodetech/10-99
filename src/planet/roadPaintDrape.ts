/**
 * File: src/planet/roadPaintDrape.ts — clip provisional road paint to actual road top.
 * L3 geometry helper; caller owns buffers and lifetime. No collision, IO,
 * surveyed lane paint, source mutation or material ownership.
 * Depends on chunkGeometryUtils.ts and roadSurfaceTriangles.ts (types);
 * consumer chunkRoadBuilder.ts; tests/road-paint-junction-parity.ts.
 * Public drapeRoadPaintTail; local east/up/south metres, buffer indices.
 * Contract: intersect each newly appended paint triangle with the two emitted
 * pavement triangles in XZ, interpolate exact plane elevation, add 0.018 m lift.
 * Deterministic; empty/degenerate intersections emit nothing; invalid tail throws.
 * v0.1.109 accepts residual top triangles after ground exclusions.
 * Limits: per-segment top only, junction overlap/paint survey remain separate.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.44; validation pending.
 */
import type {PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {RoadSurfacePoint as P,RoadSurfaceQuad} from './roadSurfaceTriangles.ts';
type XZ={x:number;z:number};
const side=(a:XZ,b:XZ,p:XZ)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
const LIFT=.018,EPS=1e-9;
/** Clip a convex polygon to a single oriented triangle in the horizontal plane. */
function clip(poly:XZ[],a:P,b:P,c:P):XZ[]{
 const sign=Math.sign(side(a,b,c));
 if(!sign||Math.abs(side(a,b,c))<EPS)return [];
 const edges=[a,b,c];
 for(let i=0;i<3&&poly.length;i++){
  const u=edges[i],v=edges[(i+1)%3],out:XZ[]=[];
  let prev=poly[poly.length-1],prevD=sign*side(u,v,prev);
  for(const next of poly){
   const nextD=sign*side(u,v,next),inPrev=prevD>=0,inNext=nextD>=0;
   // Interpolate the crossing only when one endpoint lies outside.
   if(inPrev!==inNext){const t=prevD/(prevD-nextD);out.push({x:prev.x+(next.x-prev.x)*t,z:prev.z+(next.z-prev.z)*t});}
   if(inNext)out.push(next);
   prev=next;prevD=nextD;
  }
  poly=out;
 }
 return poly;
}
function emit(buf:PosNormUvBuf,poly:XZ[],a:P,b:P,c:P):void{
 const det=side(a,b,c);if(Math.abs(det)<EPS)return;
 // Barycentric heights use the actual triangular road plane, not an
 // interpolated centreline or a bilinear quad with a different diagonal.
 const point=(q:XZ):P=>{const u=side(a,q,c)/det,v=side(a,b,q)/det;return {...q,y:a.y+u*(b.y-a.y)+v*(c.y-a.y)+LIFT};};
 for(let i=1;i+1<poly.length;i++){
  const q=poly[0],r=poly[i],s=poly[i+1],area=side(q,r,s);
  if(Math.abs(area)<EPS)continue;
  const [p0,p1,p2]=(area<0?[q,r,s]:[q,s,r]).map(point);
  const ux=p1.x-p0.x,uy=p1.y-p0.y,uz=p1.z-p0.z,vx=p2.x-p0.x,vy=p2.y-p0.y,vz=p2.z-p0.z;
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,len=Math.hypot(nx,ny,nz);
  if(len<EPS)continue;
  buf.pos.push(p0.x,p0.y,p0.z,p1.x,p1.y,p1.z,p2.x,p2.y,p2.z);
  for(let k=0;k<3;k++)buf.norm.push(nx/len,ny/len,nz/len);
  // Paint uses a flat shared material; UVs are present for buffer parity.
  buf.uv.push(0,0,1,0,0,1);
 }
}
export function drapeRoadPaintTail(buf:PosNormUvBuf,start:number,quad:RoadSurfaceQuad,residual?:readonly (readonly[P,P,P])[]):void{
 if(!Number.isInteger(start)||start<0||start>buf.pos.length||start%9||buf.pos.length%9)throw Error('Invalid road paint triangle tail');
 if(start===buf.pos.length)return;
 const source=buf.pos.slice(start);buf.pos.length=start;buf.norm.length=start;buf.uv.length=start/3*2;
 const [a,b,c,d]=quad;
 for(let i=0;i<source.length;i+=9){
  const poly=[0,3,6].map(k=>({x:source[i+k],z:source[i+k+2]}));
  // Paint follows the actual surviving pavement instead of the original quad.
  for(const [u,v,w] of residual??[[a,b,c],[a,c,d]] as const)emit(buf,clip(poly,u,v,w),u,v,w);
 }
}
