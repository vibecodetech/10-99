/**
 * File: src/planet/dividerFaceContact.ts — actual convex contact witnesses.
 * L3 pure local metre geometry. Depends on finitePolygonDifference.ts.
 * Consumers dividerAreaPlan.ts, dividerAreaComponents.ts, dividerCellContinuity.ts and dividerGradeWeld.ts.
 * Public pointInFiniteDividerFace, dividerContactPoints. Returns finite
 * common vertices/intersections including touching edges, not AABB corners.
 * Deterministic, no source mutation, rendering, survey or IO. Caller compares
 * grade only over these witnesses; convex affine extrema occur at vertices.
 * v0.1.115: finite centroid fan/edge membership, not expanded infinite half-planes.
 * Numerical tolerance is 1e-7m; no bridging physically separated polygons.
 * Tests divider-road-edge-reconstruction.ts; knowledge core-dependencies.md;
 * CHANGELOG v0.1.102 candidate.
 */
import {signedPolygonArea,type XZ} from './finitePolygonDifference.ts';
const EPS=1e-7;
const cross=(a:XZ,b:XZ,p:XZ)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
/** A contact must lie on the finite centroid fan or within the metric
 * tolerance of a finite edge. Expanded infinite half-planes can admit
 * points millimetres beyond an acute tip and are not contact evidence. */
export function pointInFiniteDividerFace(p:XZ,ring:readonly XZ[]):boolean{
 if(ring.length<3||signedPolygonArea(ring)===0)return false;
 const a=ring.reduce((s,v)=>({x:s.x+v.x/ring.length,z:s.z+v.z/ring.length}),{x:0,z:0});
 for(let i=0;i<ring.length;i++){
  const b=ring[i],c=ring[(i+1)%ring.length],det=cross(a,b,c);
  if(det!==0){
   const u=cross(a,p,c)/det,v=cross(a,b,p)/det;
   if(u>=0&&v>=0&&u+v<=1)return true;
  }
  // A bounded segment projection caps the tolerance at the actual tip.
  const dx=c.x-b.x,dz=c.z-b.z,ls=dx*dx+dz*dz;
  const t=ls>0?Math.max(0,Math.min(1,((p.x-b.x)*dx+(p.z-b.z)*dz)/ls)):0;
  if(Math.hypot(p.x-b.x-t*dx,p.z-b.z-t*dz)<=EPS)return true;
 }
 return false;
}
export function dividerContactPoints(a:readonly XZ[],b:readonly XZ[]):XZ[]{
 // Endpoints cover containment and collinear contact. Nonparallel edge
 // intersections complete the convex intersection's actual vertex set.
 const out:XZ[]=[...a.filter(p=>pointInFiniteDividerFace(p,b)),...b.filter(p=>pointInFiniteDividerFace(p,a))];
 for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
  const p=a[i],q=a[(i+1)%a.length],r=b[j],s=b[(j+1)%b.length];
  const dx=q.x-p.x,dz=q.z-p.z,ex=s.x-r.x,ez=s.z-r.z,den=dx*ez-dz*ex;
  if(Math.abs(den)<=1e-12)continue;
  const x=r.x-p.x,z=r.z-p.z,t=(x*ez-z*ex)/den,u=(x*dz-z*dx)/den;
  if(t>=0&&t<=1&&u>=0&&u<=1){
   // Validate both finite faces even for ill-conditioned intersections.
   const witness={x:p.x+t*dx,z:p.z+t*dz};
   if(pointInFiniteDividerFace(witness,a)&&pointInFiniteDividerFace(witness,b))out.push(witness);
  }
 }
 return out;
}
