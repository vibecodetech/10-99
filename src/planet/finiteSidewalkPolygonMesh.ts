/**
 * File: src/planet/finiteSidewalkPolygonMesh.ts — ordinary sidewalk residual tops.
 * L3 numeric geometry; owns returned temporary faces, caller owns buffers and
 * colliders. Depends on finiteSidewalkVehicleCut.ts, finitePolygonDifference.ts,
 * civilFootprintGeometry.ts, medianPolygonBudget.ts, polygonResidualBoundary.ts,
 * roadCrossingIntervals.ts, meshQuadBuffer.ts, curbEdgePaint.ts (lip constant),
 * roadSurfaceTriangles.ts and civilPavementClip.ts (types).
 * Consumer roadSidewalkSpans.ts; public planFiniteSidewalkMesh, emitFiniteSidewalkMesh.
 * Units local east/up/south metres, normalized station, ribbon UVs. Deterministic.
 * Retains original unsliced triangle planes and all non-vehicle station cuts.
 * Render and collision share returned top triangles. Original shoulder skirts
 * and actual vehicle-cut perimeter only; no walls along internal face seams,
 * trim boundaries or unmeasured grade transitions. Paint stays on surviving lip.
 * Stale charts decline vehicle recovery; independent ground blockers still
 * apply on eligible ordinary spans. Positive ground conflict with a folded
 * chart fails explicitly; protected spans remain caller-owned. Numerical
 * tolerance 1e-7m for chart matching, 1e-9m² for area.
 * No surveyed grades/ramps, connectivity or complete cross-road polygon union.
 * Tests finite-sidewalk-polygon-mesh.ts, sidewalk-ground-clearance.ts;
 * consolidated-repair-working.md and world-reconstruction.md.
 * Status: uncommitted candidate; full rendering and location acceptance pending.
 */
import {intersectCivilConvex,civilArea,type CivilXZ} from './civilFootprintGeometry.ts';
import {boundedResidualFaces,MedianPolygonBudget,polygonBounds} from './medianPolygonBudget.ts';
import {residualBoundaryEdges,edgeOnSegment} from './polygonResidualBoundary.ts';
import {pedestrianOpenSpans} from './roadCrossingIntervals.ts';
import {pushQuadUV,type PosNormUvBuf} from './meshQuadBuffer.ts';
import {CURB_LIP_M} from './curbEdgePaint.ts';
import type {FiniteSidewalkIntersection} from './finiteSidewalkVehicleCut.ts';
import type {RoadSurfacePoint as P,RoadSurfaceQuad} from './roadSurfaceTriangles.ts';
import type {PavementExclusionIndex} from './civilPavementClip.ts';
type Tri=readonly[P,P,P];
type UV=readonly[number,number];
type Face={ring:P[];uv:(p:CivilXZ)=>UV};
export type FiniteSidewalkMeshPlan={faces:Face[];triangles:Tri[];quad:RoadSurfaceQuad;vehicle:readonly FiniteSidewalkIntersection[]};
const EPS=1e-9;
const cross=(a:CivilXZ,b:CivilXZ,c:CivilXZ)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
const mix=(a:P,b:P,t:number):P=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t});
/** Barycentric chart interpolation retains the original nonplanar diagonal. */
function weights([a,b,c]:Tri,p:CivilXZ):readonly[number,number,number]{
 const d=cross(a,b,c);if(Math.abs(d)<=EPS)throw Error('Degenerate sidewalk mesh chart');
 const u=cross(a,p,c)/d,v=cross(a,b,p)/d;return [1-u-v,u,v];
}
function plane(t:Tri,p:CivilXZ):P{
 const w=weights(t,p);return {...p,y:t.reduce((sum,v,i)=>sum+w[i]*v.y,0)};
}
function triangulate(ring:readonly P[]):Tri[]{
 const out:Tri[]=[];
 for(let i=1;i+1<ring.length;i++){
  const t=[ring[0],ring[i],ring[i+1]] as const,area=civilArea(t);
  if(Math.abs(area)>EPS)out.push(area<0?t:[t[0],t[2],t[1]]);
 }
 return out;
}
/** Accept only exact records belonging to the final physical chart. Full
 * station cuts with any other owner remain in the conservative reservation.
 * Source/trim changes never silently apply obsolete overlap polygons. */
export function planFiniteSidewalkMesh(q:RoadSurfaceQuad,step:number,start:number,end:number,
 cuts:readonly (readonly[number,number])[],exact:readonly FiniteSidewalkIntersection[],v0:number,v1:number,
 groundExclusions?:PavementExclusionIndex):FiniteSidewalkMeshPlan|null{
 // The ground-occupancy channel is independent of vehicle intersections.
 // A stale chart retains all conservative cuts, but cannot veto a current
 // building exclusion. Preserve the fast ribbon path for genuinely clear spans.
 const matched=exact.filter(c=>cuts.includes(c.interval));
 const active=matched.some(c=>c.quad.some((p,i)=>Math.hypot(p.x-q[i].x,p.z-q[i].z,p.y+step-q[i].y)>1e-7))?[]:matched;
 const ground=groundExclusions?.(q)??[];
 const baseTriangles:readonly Tri[]=[[q[0],q[1],q[2]],[q[0],q[2],q[3]]];
 const admissionBudget=new MedianPolygonBudget();
 const groundCut=ground.some(o=>baseTriangles.some(t=>{
  // Conservative bounds alone do not justify switching mesh paths.
  admissionBudget.charge(t.length*o.ring.length);
  return Math.abs(civilArea(intersectCivilConvex(t,o.ring)))>EPS;
 }));
 if(!active.length&&!groundCut)return null;
 // Preserve the original two planes. Never fall back to an unchecked
 // ribbon when an actual ground conflict cannot be represented safely.
 if(q.some((p,i)=>cross(p,q[(i+1)%4],q[(i+2)%4])>=-EPS)){
  if(groundCut)throw Error('Invalid sidewalk ground-exclusion chart');
  return null;
 }
 const recovered=new Set<readonly[number,number]>(active.map(c=>c.interval));
 const hard=cuts.filter(c=>!recovered.has(c));
 const vehicle=active.filter(c=>Math.abs(civilArea(c.ring))>EPS);
 const obstacles=[...vehicle.map(c=>({ring:c.ring,bounds:polygonBounds(c.ring)})),...ground];
 const faces:Face[]=[],triangles:Tri[]=[],budget=new MedianPolygonBudget();
 const [a,b,c,d]=q;
 const sources=[{tri:[a,b,c] as Tri,uvs:[[0,v0],[1,v0],[1,v1]] as const},{tri:[a,c,d] as Tri,uvs:[[0,v0],[1,v1],[0,v1]] as const}];
 for(const [lo,hi] of pedestrianOpenSpans([...hard,[0,start],[end,1]])){
  // The station section is a finite convex quadrilateral, not an affine
  // station on one diagonal. Intersect each original plane independently.
  const domain=[mix(a,d,lo),mix(b,c,lo),mix(b,c,hi),mix(a,d,hi)];
  for(const {tri,uvs} of sources){
   const subject=intersectCivilConvex(tri,domain);
   if(Math.abs(civilArea(subject))<=EPS)continue;
   for(const piece of boundedResidualFaces(subject,obstacles,budget)){
    const ordered=civilArea(piece)<0?piece:[...piece].reverse();
    const ring=ordered.map(p=>plane(tri,p));
    const uv=(p:CivilXZ):UV=>{const w=weights(tri,p);return [w.reduce((n,t,i)=>n+t*uvs[i][0],0),w.reduce((n,t,i)=>n+t*uvs[i][1],0)];};
    faces.push({ring,uv});triangles.push(...triangulate(ring));
   }
  }
 }
 return {faces,triangles,quad:q,vehicle};
}
/** Append a real nondegenerate triangle; normal belongs to its actual plane. */
function emitTriangle(buf:PosNormUvBuf,t:Tri,uv:(p:CivilXZ)=>UV,lift=0){
 const [a,b,c]=t,ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z;
 const n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx],len=Math.hypot(...n);
 if(len<=EPS)throw Error('Degenerate sidewalk residual mesh');
 for(const p of t){buf.pos.push(p.x,p.y+lift,p.z);buf.norm.push(...n.map(x=>x/len));buf.uv.push(...uv(p));}
}
/** Exposed residual boundary only. Never manufacture walls at an artificial
 * station cut or across a triangulation diagonal. The provisional curb lip
 * retains its previous width, and only the road-facing original edge is painted. */
export function emitFiniteSidewalkMesh(plan:FiniteSidewalkMeshPlan,buf:PosNormUvBuf,step:number,left:boolean,paint?:PosNormUvBuf):void{
 const [a,b,c,d]=plan.quad,inner=left?[b,c] as const:[a,d] as const,outer=left?[a,d] as const:[b,c] as const;
 for(const f of plan.faces)for(const t of triangulate(f.ring))emitTriangle(buf,t,f.uv);
 // Existing riser geometry uses a 4cm below-road skirt and a 34cm outer drop.
 // New finite vehicle edges close to the actual adjacent road plane; a
 // grade-band boundary alone is not a physical curb edge.
 for(const edge of residualBoundaryEdges(plan.faces.map(f=>f.ring))){
  const [p,r]=edge,isInner=edgeOnSegment(edge,...inner),isOuter=edgeOnSegment(edge,...outer);
  if(isInner||isOuter){
   const drop=isOuter?.34:step+.04;
   pushQuadUV(buf,r.x,r.y-drop,r.z,r.x,r.y,r.z,p.x,p.y,p.z,p.x,p.y-drop,p.z);
  }else{
   // A true finite road edge, rather than a clip-plane or source triangle
   // seam, can own a new sidewalk riser. Use the adjacent road elevation.
   const adjacent=plan.vehicle.filter(o=>o.vehicle.some((v,i)=>edgeOnSegment(edge,v,o.vehicle[(i+1)%3])));
   if(!adjacent.length)continue;
   const bottom=(v:P)=>Math.max(...adjacent.map(o=>plane(o.vehicle,v).y))-.04;
   const y0=bottom(p),y1=bottom(r),h0=p.y-y0,h1=r.y-y1;
   if(h0<=0&&h1<=0)continue;
   // At a crossing grade split exactly where the positive riser vanishes.
   let u=p,v=r,lo=y0,hi=y1;
   if(h0*h1<0){const t=h0/(h0-h1),m=mix(p,r,t);if(h0<0){u=m;lo=m.y;}else{v=m;hi=m.y;}}
   // A taper ending at zero height is one triangle, not a degenerate
   // quad with a zero normal. Keep the actual outward winding and UVs.
   const a={...v,y:hi},b=v,c=u,d={...u,y:lo};
   const emitWall=(t:Tri,uvs:readonly UV[])=>{
    const [a,b,c]=t,ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z;
    const n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx],len=Math.hypot(...n);
    if(len<=EPS)return;
    for(const [i,p] of t.entries()){buf.pos.push(p.x,p.y,p.z);buf.norm.push(...n.map(x=>x/len));buf.uv.push(...uvs[i]);}
   };
   emitWall([a,b,c],[[0,0],[0,1],[1,1]]);emitWall([a,c,d],[[0,0],[1,1],[1,0]]);
  }
  if(paint&&isInner){
   // Paint the road-facing vertical riser only; offset towards the outside
   // of the clockwise residual surface, not across the physical cut.
   const dx=r.x-p.x,dz=r.z-p.z,l=Math.hypot(dx,dz),ox=-dz/l*.002,oz=dx/l*.002;
   pushQuadUV(paint,r.x+ox,r.y-step,r.z+oz,r.x+ox,r.y,r.z+oz,p.x+ox,p.y,p.z+oz,p.x+ox,p.y-step,p.z+oz);
  }
 }
 if(!paint||step<.01)return;
 const lip=(p:P,o:P)=>mix(p,o,Math.min(1,CURB_LIP_M/Math.hypot(o.x-p.x,o.z-p.z)));
 const band=left?[lip(b,a),b,c,lip(c,d)]:[a,lip(a,b),lip(d,c),d];
 // Top paint is clipped to actual residual triangles and shares their plane.
 for(const f of plan.faces)for(const tri of triangulate(f.ring)){
  const piece=intersectCivilConvex(tri,band);
  if(Math.abs(civilArea(piece))<=EPS)continue;
  for(const t of triangulate(piece.map(p=>plane(tri,p))))emitTriangle(paint,t,f.uv,.002);
 }
}
