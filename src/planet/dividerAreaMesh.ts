/**
 * File: src/planet/dividerAreaMesh.ts — production divider polygon-area emitter.
 * L3 rendering/support, caller owns material buffers and support arrays.
 * Depends on dividerAreaPlan.ts, chunkGeometryUtils.ts, roadSurfaceTriangles.ts,
 * pedestrianDeckSupport.ts, worldCollisionSystem.ts and corridor types.
 * Consumer chunkRoadBuilder.ts. Public emitDividerAreas.
 * Local east/up/south metres, WGS84/ASL support. Deterministic append only.
 * Emit triangulated union faces once; exterior walls only; turf is an inset
 * of the full landscaped union. No per-strip cap, beam or legacy fallback.
 * Float32 mesh positions are the exact support-triangle source. Plan errors
 * propagate before buffer mutation; no silently omitted unsafe footprint.
 * v0.1.112 centroid fan preserves welded boundary subdivision vertices.
 * v0.1.109 plans full local union before filtering face/exterior ownership;
 * source ownership seams never become curb or turf borders.
 * v0.1.102 caller supplies finite water/measured pavement exclusions; no
 * surveyed outline, cross-chunk ownership or volumetric collision claim.
 * Tests divider-area-reconstruction.ts; knowledge core-dependencies.md and
 * recording-audit-register.md; CHANGELOG v0.1.101-alpha. Candidate.
 */
import {planDividerAreas,type DividerFace} from './dividerAreaPlan.ts';
import {faceCenter} from './dividerGradeWeld.ts';
import {FiniteBoundsIndex} from './finiteBoundsIndex.ts';
import type {MedianStripSpec,ResolvedRoadCorridor,RoundaboutEnvelope} from './chunkCorridorTypes.ts';
import type {FootprintContext} from './medianRoadFootprint.ts';
import {pushQuadUV,type PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {RoadSurfacePoint as P,createRoadSurfaceProjector} from './roadSurfaceTriangles.ts';
import type {SurfaceStripCollider} from './worldCollisionSystem.ts';
import type {DeckTriangle} from './pedestrianDeckSupport.ts';
import type {BoundedPolygon} from './medianPolygonBudget.ts';
type Project=ReturnType<typeof createRoadSurfaceProjector>;
const f32=(p:P):P=>({x:Math.fround(p.x),y:Math.fround(p.y),z:Math.fround(p.z)});
function top(f:DividerFace,buf:PosNormUvBuf,project:Project):DeckTriangle[]{
 const out:DeckTriangle[]=[];
 const center=faceCenter(f.ring);
 // Include every boundary edge, even after shared T-junction subdivision.
 for(let i=0;i<f.ring.length;i++){
  const [a,b,c]=[center,f.ring[i],f.ring[(i+1)%f.ring.length]].map(f32);
  const ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z;
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,n=Math.hypot(nx,ny,nz);
  if(n<=1e-9||ny<=0)continue;
  for(const p of [a,b,c]){buf.pos.push(p.x,p.y,p.z);buf.norm.push(nx/n,ny/n,nz/n);buf.uv.push(p.x/8,p.z/8);}
  out.push(project(a,b,c,c)[0]);
 }
 return out;
}
/** Exact top ownership and conservative source metadata. Collect faces
 * into one support record per source and layer, not one record per triangle. */
function emitLayer(faces:DividerFace[],edges:readonly (readonly[P,P])[],buffer:(m:MedianStripSpec)=>PosNormUvBuf,strips:SurfaceStripCollider[],project:Project,height:number,offset:number,owns:(m:MedianStripSpec)=>boolean):void{
 const bySource=new Map<MedianStripSpec,DeckTriangle[]>();
 for(const f of faces){
  if(!owns(f.source))continue;
  const triangles=top(f,buffer(f.source),project);
  if(!triangles.length)continue;
  const list=bySource.get(f.source)??[];list.push(...triangles);bySource.set(f.source,list);
 }
 for(const [m,triangles] of bySource)strips.push({lat1:m.lat1,lon1:m.lon1,lat2:m.lat2,lon2:m.lon2,halfWidthM:m.widthM/2,startElevM:m.aslStart+offset,endElevM:m.aslEnd+offset,kind:'median',roadName:m.roadName,roadWidthM:m.widthM,triangles});
 // Select actual adjacent face finish at exterior edges only. Use an
 // exact boundary point test against finite face edges, never another cap.
 const index=new FiniteBoundsIndex(faces);
 const match=(a:P,b:P,f:DividerFace)=>f.ring.some((p,i)=>{
  const q=f.ring[(i+1)%f.ring.length],dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz);
  if(len<1e-8)return false;
  return [a,b].every(v=>Math.abs((v.x-p.x)*dz-(v.z-p.z)*dx)/len<2e-6&&
   ((v.x-p.x)*dx+(v.z-p.z)*dz)/len>=-2e-6&&((v.x-q.x)*dx+(v.z-q.z)*dz)/len<=2e-6&&
   Math.abs(v.y-(p.y+(q.y-p.y)*((v.x-p.x)*dx+(v.z-p.z)*dz)/(len*len)))<.04);
 });
 for(const [a,b] of edges){
  const e=2e-6;
  const f=index.query({minX:Math.min(a.x,b.x)-e,maxX:Math.max(a.x,b.x)+e,minZ:Math.min(a.z,b.z)-e,maxZ:Math.max(a.z,b.z)+e}).find(f=>match(a,b,f));
  if(!f)throw Error('Unowned divider perimeter edge');
  // Filter the already computed exterior, never the physical union.
  if(!owns(f.source))continue;
  pushQuadUV(buffer(f.source),a.x,a.y-height,a.z,a.x,a.y,a.z,b.x,b.y,b.z,b.x,b.y-height,b.z);
 }
}
export function emitDividerAreas(candidates:readonly MedianStripSpec[],roads:readonly ResolvedRoadCorridor[],context:FootprintContext,roundabouts:readonly RoundaboutEnvelope[],curb:(m:MedianStripSpec)=>PosNormUvBuf,turf:PosNormUvBuf,strips:SurfaceStripCollider[],project:Project,exclusions:readonly BoundedPolygon[]=[],owns:(m:MedianStripSpec)=>boolean=()=>true):void{
 if(!candidates.length)return;
 const plan=planDividerAreas(candidates,roads,context,roundabouts,exclusions);
 // Both layers append atomically even if an exterior edge fails ownership.
 const buffers=[...new Set([...candidates.map(curb),turf])],snapshot=[...buffers.flatMap(b=>[b.pos,b.norm,b.uv]),strips].map(a=>({a,length:a.length}));
 try{
  emitLayer(plan.concrete,plan.concreteEdges,curb,strips,project,.24,.10,owns);
  emitLayer(plan.turf,plan.turfEdges,()=>turf,strips,project,.08,.15,owns);
 }catch(error){for(const {a,length} of snapshot)a.length=length;throw error;}
}
