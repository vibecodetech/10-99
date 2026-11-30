/**
 * File: src/planet/polygonResidualBoundary.ts — exposed boundary of disjoint faces.
 * L3 pure geometric helper. Depends on roadSurfaceTriangles.ts (point type).
 * Consumer medianPolygonMesh.ts. Public residualBoundaryEdges, edgeOnSegment.
 * Metres. Groups collinear directed edges and cancels their overlapping
 * intervals, including T-junction subdivisions. Does not join distant edges
 * or invent surface area. 1e-6m tolerance for numerical grouping only.
 * Deterministic, no source mutation/IO. Assumes consistently oriented,
 * non-overlapping top faces and a continuous grade at shared edges.
 * Tests complex-divider-polygons.ts; knowledge core-dependencies.md; v0.1.90.
 */
import type {RoadSurfacePoint as P} from './roadSurfaceTriangles.ts';
type Edge=readonly[P,P];
type Entry={a:P;b:P;lo:number;hi:number;sign:number;ta:number;tb:number};
const EPS=1e-6;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
/** Find exterior edges, cancelling internal collinear intervals even when
 * a convex difference creates more than one vertex on a neighboring edge. */
export function residualBoundaryEdges(faces:readonly (readonly P[])[]):Edge[]{
 const groups=new Map<string,Entry[]>();
 for(const face of faces)for(let i=0;i<face.length;i++){
  const a=face[i],b=face[(i+1)%face.length],len=Math.hypot(b.x-a.x,b.z-a.z);
  if(len<EPS)continue;
  let ux=(b.x-a.x)/len,uz=(b.z-a.z)/len;
  if(ux< -1e-9||(Math.abs(ux)<=1e-9&&uz<0)){ux=-ux;uz=-uz;}
  const ta=a.x*ux+a.z*uz,tb=b.x*ux+b.z*uz,offset=-uz*a.x+ux*a.z;
  const key=[Math.round(ux*1e7),Math.round(uz*1e7),Math.round(offset/EPS)].join(':');
  const list=groups.get(key)??[];list.push({a,b,lo:Math.min(ta,tb),hi:Math.max(ta,tb),sign:ta<tb?1:-1,ta,tb});groups.set(key,list);
 }
 const result:Edge[]=[];
 for(const list of groups.values()){
  const stations=list.flatMap(e=>[e.lo,e.hi]).sort((a,b)=>a-b).filter((v,i,a)=>i===0||v-a[i-1]>EPS);
  for(let i=0;i+1<stations.length;i++){
   const lo=stations[i],hi=stations[i+1],mid=(lo+hi)/2;
   if(hi-lo<EPS)continue;
   const active=list.filter(e=>mid>e.lo-EPS&&mid<e.hi+EPS);
   const count=active.reduce((sum,e)=>sum+e.sign,0);
   if(count===0)continue;
   const e=active.find(e=>e.sign===Math.sign(count))!;
   const at=(s:number):P=>{const t=Math.max(0,Math.min(1,(s-e.ta)/(e.tb-e.ta)));return {x:mix(e.a.x,e.b.x,t),y:mix(e.a.y,e.b.y,t),z:mix(e.a.z,e.b.z,t)};};
   result.push(count>0?[at(lo),at(hi)]:[at(hi),at(lo)]);
  }
 }
 return result;
}
/** Numerical contact with an already shared median cross-section. */
export function edgeOnSegment(edge:Edge,a:P,b:P):boolean{
 const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
 if(len<EPS)return false;
 return edge.every(p=>{
  const x=p.x-a.x,z=p.z-a.z,t=(x*dx+z*dz)/(len*len);
  return Math.abs(dx*z-dz*x)/len<=EPS&&t>=-EPS&&t<=1+EPS;
 });
}
