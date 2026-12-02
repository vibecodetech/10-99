/**
 * File: src/planet/dividerAreaLayerMesh.ts — one divider surface layer emission.
 * L3 renderer-independent numeric top/perimeter construction. Caller owns
 * buffers and support records; dividerAreaMesh.ts owns planning and rollback.
 * Depends on dividerGradeWeld.ts, finiteBoundsIndex.ts, polygonResidualBoundary.ts,
 * meshQuadBuffer.ts, dividerAreaPlan.ts, chunkCorridorTypes.ts,
 * roadSurfaceTriangles.ts, pedestrianDeckSupport.ts and worldCollisionSystem.ts
 * (latter five are type contracts). Consumers dividerAreaMesh.ts and
 * tests/divider-grade-perimeter.ts.
 * Public emitDividerAreaLayer. Local east/up/south metres; injected projector
 * maps the exact Float32 top vertices to WGS84 degrees/ASL metres. Deterministic.
 * Owns only transient per-source support triangle grouping. Never changes
 * polygon ownership or emits an internal edge. Resident source predicate
 * controls both top and wall emission. No terrain sampling, survey, IO or GPU.
 * Unowned perimeter is an explicit error; caller rolls back partial output.
 * Degenerate Float32 top triangles retain existing rejection behavior.
 * Tests divider-grade-perimeter.ts, divider-area-reconstruction.ts;
 * knowledge core-dependencies.md, recording-audit-register.md; candidate.
 */
import {faceCenter} from './dividerGradeWeld.ts';
import {FiniteBoundsIndex} from './finiteBoundsIndex.ts';
import {edgeOnOrientedSurfaceSegment} from './polygonResidualBoundary.ts';
import {pushQuadUV,type PosNormUvBuf} from './meshQuadBuffer.ts';
import type {DividerFace} from './dividerAreaPlan.ts';
import type {MedianStripSpec} from './chunkCorridorTypes.ts';
import type {RoadSurfacePoint as P,createRoadSurfaceProjector} from './roadSurfaceTriangles.ts';
import type {SurfaceStripCollider} from './worldCollisionSystem.ts';
import type {DeckTriangle} from './pedestrianDeckSupport.ts';
type Project=ReturnType<typeof createRoadSurfaceProjector>;
const f32=(p:P):P=>({x:Math.fround(p.x),y:Math.fround(p.y),z:Math.fround(p.z)});
/** Emit a centroid fan with the same Float32 vertices used for support. */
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
export function emitDividerAreaLayer(faces:DividerFace[],edges:readonly (readonly[P,P])[],buffer:(m:MedianStripSpec)=>PosNormUvBuf,strips:SurfaceStripCollider[],project:Project,height:number,offset:number,owns:(m:MedianStripSpec)=>boolean):void{
 const bySource=new Map<MedianStripSpec,DeckTriangle[]>();
 for(const f of faces){
  if(!owns(f.source))continue;
  const triangles=top(f,buffer(f.source),project);
  if(!triangles.length)continue;
  const list=bySource.get(f.source)??[];list.push(...triangles);bySource.set(f.source,list);
 }
 for(const [m,triangles] of bySource)strips.push({lat1:m.lat1,lon1:m.lon1,lat2:m.lat2,lon2:m.lon2,halfWidthM:m.widthM/2,startElevM:m.aslStart+offset,endElevM:m.aslEnd+offset,kind:'median',roadName:m.roadName,roadWidthM:m.widthM,triangles});
 // Use the exact oriented 3D perimeter to select the emitting face. A
 // nearby, unwelded grade or opposing edge cannot claim its curb wall.
 const index=new FiniteBoundsIndex(faces);
 const match=(a:P,b:P,f:DividerFace)=>f.ring.some((p,i)=>edgeOnOrientedSurfaceSegment([a,b],p,f.ring[(i+1)%f.ring.length]));
 for(const [a,b] of edges){
  const e=2e-6;
  const f=index.query({minX:Math.min(a.x,b.x)-e,maxX:Math.max(a.x,b.x)+e,minZ:Math.min(a.z,b.z)-e,maxZ:Math.max(a.z,b.z)+e}).find(f=>match(a,b,f));
  if(!f)throw Error('Unowned divider perimeter edge');
  // Filter the already computed exterior, never the physical union.
  if(!owns(f.source))continue;
  pushQuadUV(buffer(f.source),a.x,a.y-height,a.z,a.x,a.y,a.z,b.x,b.y,b.z,b.x,b.y-height,b.z);
 }
}
