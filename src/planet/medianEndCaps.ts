/**
 * File: src/planet/medianEndCaps.ts — exposed median ends and rounded solid mesh.
 * L3 geometry; owns no data/terrain, caller owns buffer and collider list.
 * Depends on chunkCorridorTypes.ts, chunkGeometryUtils.ts, roadSurfaceTriangles.ts,
 * pedestrianDeckSupport.ts. Consumers chunkCorridorTopology.ts/chunkMedianGeometry.ts.
 * Local metres; deterministic. Rounded caps remain inside original strip extent,
 * follow grade, and emit exact top triangles. Connected ends remain square.
 * No survey or full curved island union. Tests median-boundary-continuity.ts.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.58. Candidate.
 */
import {pushQuadUV,type PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {MedianStripSpec} from './chunkCorridorTypes.ts';
import type {RoadSurfacePoint,createRoadSurfaceProjector} from './roadSurfaceTriangles.ts';
import type {DeckTriangle} from './pedestrianDeckSupport.ts';
export function markExposedMedianEnds(medians:MedianStripSpec[]):MedianStripSpec[]{
 const grid=new Map<string,{m:MedianStripSpec;x:number;z:number;end:boolean}[]>();
 const key=(x:number,z:number)=>Math.floor(x/.5)+'_'+Math.floor(z/.5);
 for(const m of medians)for(const end of [false,true]){
  const x=end?m.bx:m.ax,z=end?m.bz:m.az,k=key(x,z),bucket=grid.get(k)??[];
  bucket.push({m,x,z,end});grid.set(k,bucket);
 }
 const connected=(m:MedianStripSpec,end:boolean)=>{
  const x=end?m.bx:m.ax,z=end?m.bz:m.az;
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const p of grid.get(key(x+dx*.5,z+dz*.5))??[]){
   if(p.m!==m&&p.m.roadName===m.roadName&&p.end!==end&&Math.hypot(p.x-x,p.z-z)<.35)return true;
  }return false;
 };
 return medians.map(m=>({...m,roundStart:!connected(m,false),roundEnd:!connected(m,true)}));
}
export function emitRoundedMedian(buf:PosNormUvBuf,m:MedianStripSpec,width:number,offset:number,height:number,project:ReturnType<typeof createRoadSurfaceProjector>):DeckTriangle[]{
 const len=Math.hypot(m.bx-m.ax,m.bz-m.az),ux=(m.bx-m.ax)/len,uz=(m.bz-m.az)/len,nx=-uz,nz=ux;
 const r=width/2,inset=(m.widthM-width)/2;
 const start=m.roundStart?inset:0,end=m.roundEnd?len-inset:len;
 const cap=Math.min(r,(end-start)/2);
 const p=(t:number,l:number):RoadSurfacePoint=>({x:m.ax+ux*t+nx*l,z:m.az+uz*t+nz*l,y:m.yStart+(m.yEnd-m.yStart)*t/len+offset+height/2});
 const ring:RoadSurfacePoint[]=[];
 // Inward half-ellipses; no end extends outside the original finite strip.
 if(m.roundStart){for(let i=0;i<=12;i++){const a=Math.PI*i/12;ring.push(p(start+cap-cap*Math.sin(a),r*Math.cos(a)));}}
 else ring.push(p(start,r),p(start,-r));
 if(m.roundEnd){for(let i=0;i<=12;i++){const a=Math.PI*i/12;ring.push(p(end-cap+cap*Math.sin(a),-r*Math.cos(a)));}}
 else ring.push(p(end,-r),p(end,r));
 const center=p((start+end)/2,0),triangles:DeckTriangle[]=[];
 for(let i=0;i<ring.length;i++){
  let a=ring[i],b=ring[(i+1)%ring.length];
  if(Math.hypot(a.x-b.x,a.z-b.z)<1e-8)continue;
  // Orient top triangles upward; normals follow actual longitudinal grade.
  if((a.z-center.z)*(b.x-center.x)-(a.x-center.x)*(b.z-center.z)<0)[a,b]=[b,a];
  const nx=(a.y-center.y)*(b.z-center.z)-(a.z-center.z)*(b.y-center.y);
  const ny=(a.z-center.z)*(b.x-center.x)-(a.x-center.x)*(b.z-center.z);
  const nz=(a.x-center.x)*(b.y-center.y)-(a.y-center.y)*(b.x-center.x),n=Math.hypot(nx,ny,nz);
  if(n<1e-9)continue;
  for(const q of [center,a,b]){buf.pos.push(q.x,q.y,q.z);buf.norm.push(nx/n,ny/n,nz/n);buf.uv.push(q.x/8,q.z/8);}
  triangles.push(project(center,a,b,b)[0]);
  pushQuadUV(buf,a.x,a.y-height,a.z,a.x,a.y,a.z,b.x,b.y,b.z,b.x,b.y-height,b.z);
 }
 return triangles;
}
