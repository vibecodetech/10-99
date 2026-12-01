/**
 * File: src/planet/roundaboutApproachTop.ts — finite core pavement ownership.
 * L3 pure finite polygon difference and top emitter; caller owns buffers.
 * Depends on finitePolygonDifference.ts, chunkGeometryUtils.ts,
 * chunkCorridorTypes.ts and roadSurfaceTriangles.ts.
 * Consumers chunkRoadBuilder.ts and medianRoadFootprint.ts.
 * Public clipApproachTop, emitClippedApproachTop. Local east/up/south metres.
 * Same chord polygon as circular road; measured or explicit closed
 * same-grade core owns interior. v0.1.96 compact paved cores included.
 * Depends additionally on roundaboutCurvePlan.ts; compact-roundabout-ownership.ts.
 * Clip actual top triangles, preserve their plane and original ribbon UVs.
 * Null means unchanged; empty array means complete core ownership.
 * v0.1.96 clip the actual overlap to the 8cm compatible grade band;
 * a distant sloping endpoint does not invalidate the local overlap.
 * Finite bounds, no source relocation; grade-separated portions stay intact.
 * No surveyed approach flare, grade ramp or general road-road union.
 * Tests civil-ownership-repair.ts; recording-audit-register.md; v0.1.83.
 * Candidate. Deterministic, no IO.
 */
import {ownsRoundaboutCore} from './roundaboutCurvePlan.ts';
import {subtractConvexPolygon,signedPolygonArea,type XZ} from './finitePolygonDifference.ts';
import {pushQuadUV,type PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {RoundaboutEnvelope} from './chunkCorridorTypes.ts';
import type {RoadSurfacePoint as P,RoadSurfaceQuad} from './roadSurfaceTriangles.ts';
export type ApproachTriangle=readonly[P,P,P];
const EPS=1e-8;
const cross=(a:XZ,b:XZ,c:XZ)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
const interpolate=(p:XZ,a:P,b:P,c:P):P=>{
 const det=cross(a,b,c),u=cross(a,p,c)/det,v=cross(a,b,p)/det;
 return {...p,y:a.y+u*(b.y-a.y)+v*(c.y-a.y)};
};
/** Clip a convex obstacle to the affine road-plane grade band. A road
 * triangle can slope away outside the core; only the actual compatible
 * intersection may be removed. Retain genuinely separate levels. */
function clipGradeBand(poly:readonly XZ[],delta:(p:XZ)=>number):XZ[]{
 const clip=(ring:readonly XZ[],distance:(p:XZ)=>number)=>{
  const out:XZ[]=[];
  if(!ring.length)return out;
  let a=ring[ring.length-1],da=distance(a);
  for(const b of ring){
   const db=distance(b);
   if((da>=0)!==(db>=0)){const t=da/(da-db);out.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});}
   if(db>=0)out.push(b);
   a=b;da=db;
  }
  return out;
 };
 return clip(clip(poly,p=>.08-delta(p)),p=>.08+delta(p));
}
/** Only actual positive-area, grade-compatible intersections trigger replacement. */
export function clipApproachTop(q:RoadSurfaceQuad,rings:readonly RoundaboutEnvelope[]):ApproachTriangle[]|null{
 const [a,b,c,d]=q;
 const minX=Math.min(...q.map(p=>p.x)),maxX=Math.max(...q.map(p=>p.x));
 const minZ=Math.min(...q.map(p=>p.z)),maxZ=Math.max(...q.map(p=>p.z));
 const candidates=rings.filter(rb=>ownsRoundaboutCore(rb.curve)&&
  rb.info.cx+rb.outerRadiusM>=minX&&rb.info.cx-rb.outerRadiusM<=maxX&&
  rb.info.cz+rb.outerRadiusM>=minZ&&rb.info.cz-rb.outerRadiusM<=maxZ);
 if(!candidates.length)return null;
 const ringsXZ=candidates.map(rb=>({y:rb.ringLocalY,ring:Array.from({length:rb.curve!.segments},(_,i)=>{
  const t=i*2*Math.PI/rb.curve!.segments;
  return {x:rb.info.cx+rb.outerRadiusM*Math.cos(t),z:rb.info.cz+rb.outerRadiusM*Math.sin(t)};
 })}));
 const result:ApproachTriangle[]=[];let changed=false;
 // Preserve the exact original triangle diagonal, including nonplanar quads.
 for(const tri of [[a,b,c],[a,c,d]] as const){
  const area=Math.abs(signedPolygonArea(tri));if(area<=EPS)continue;
  let pieces:XZ[][]=[[...tri]];
  for(const core of ringsXZ){
   // Use the same road plane as the emitted mesh and support. Clipping a
   // convex ring by two affine half-planes preserves convexity.
   const ring=clipGradeBand(core.ring,p=>interpolate(p,...tri).y-core.y);
   if(Math.abs(signedPolygonArea(ring))<=EPS)continue;
   const old=pieces;
   const next=old.flatMap(p=>subtractConvexPolygon(p,ring));
   const total=(ps:XZ[][])=>ps.reduce((s,p)=>s+Math.abs(signedPolygonArea(p)),0);
   if(total(old)-total(next)>EPS){changed=true;pieces=next;}
  }
  for(const poly of pieces)for(let i=1;i+1<poly.length;i++){
   const t=[poly[0],poly[i],poly[i+1]] as const;
   if(Math.abs(signedPolygonArea(t))<=EPS)continue;
   const ordered=signedPolygonArea(t)<0?t:[t[0],t[2],t[1]] as const;
   result.push(ordered.map(p=>interpolate(p,...tri)) as unknown as ApproachTriangle);
  }
 }
 return changed?result:null;
}
/** Emit precisely the residual top, with skirts only along original shoulders. */
export function emitClippedApproachTop(buf:PosNormUvBuf,triangles:readonly ApproachTriangle[],q:RoadSurfaceQuad,v0:number,v1:number,drop:number):void{
 const [a,b,c,d]=q;
 const uv=(p:P):[number,number]=>{
  // Determine source triangle using the shared diagonal, then interpolate UV.
  const first=cross(a,c,p)*cross(a,c,b)>=-EPS;
  const e=first?b:c,f=first?c:d,det=cross(a,e,f);
  if(Math.abs(det)<=EPS)return [0,v0];
  const u=cross(a,p,f)/det,v=cross(a,e,p)/det;
  return first?[u+v,v0+(v1-v0)*v]:[u,v0+(v1-v0)*(u+v)];
 };
 const on=(p:P,u:P,v:P)=>{
  const len=Math.hypot(v.x-u.x,v.z-u.z);
  if(len<=EPS)return false;
  const t=((p.x-u.x)*(v.x-u.x)+(p.z-u.z)*(v.z-u.z))/(len*len);
  return Math.abs(cross(u,v,p))/len<1e-6&&t>=-1e-6&&t<=1+1e-6;
 };
 for(const tri of triangles){
  const [p,r,s]=tri;
  const ux=r.x-p.x,uy=r.y-p.y,uz=r.z-p.z,vx=s.x-p.x,vy=s.y-p.y,vz=s.z-p.z;
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,n=Math.hypot(nx,ny,nz);
  if(n<=EPS)continue;
  for(const t of tri){buf.pos.push(t.x,t.y,t.z);buf.norm.push(nx/n,ny/n,nz/n);buf.uv.push(...uv(t));}
  // Interior triangle edges and ring seams must never create vertical walls.
  for(const [u,v] of [[p,r],[r,s],[s,p]] as const){
   if(!((on(u,a,d)&&on(v,a,d))||(on(u,b,c)&&on(v,b,c))))continue;
   pushQuadUV(buf,v.x,v.y-drop,v.z,v.x,v.y,v.z,u.x,u.y,u.z,u.x,u.y-drop,u.z);
  }
 }
}
