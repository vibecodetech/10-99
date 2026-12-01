/**
 * File: src/planet/dividerFaceContact.ts — actual convex contact witnesses.
 * L3 pure local metre geometry. Depends on finitePolygonDifference.ts.
 * Consumers dividerAreaPlan.ts, dividerAreaComponents.ts and dividerCellContinuity.ts.
 * Public dividerContactPoints. Returns finite
 * common vertices/intersections including touching edges, not AABB corners.
 * Deterministic, no source mutation, rendering, survey or IO. Caller compares
 * grade only over these witnesses; convex affine extrema occur at vertices.
 * Numerical tolerance is 1e-7m; no bridging physically separated polygons.
 * Tests divider-road-edge-reconstruction.ts; knowledge core-dependencies.md;
 * CHANGELOG v0.1.102 candidate.
 */
import {signedPolygonArea,type XZ} from './finitePolygonDifference.ts';
const EPS=1e-7;
const cross=(a:XZ,b:XZ,p:XZ)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
function inside(p:XZ,ring:readonly XZ[]):boolean{
 const sign=Math.sign(signedPolygonArea(ring));
 return !!sign&&ring.every((a,i)=>{const b=ring[(i+1)%ring.length];return sign*cross(a,b,p)>=-EPS*Math.hypot(b.x-a.x,b.z-a.z);});
}
export function dividerContactPoints(a:readonly XZ[],b:readonly XZ[]):XZ[]{
 // Endpoints cover containment and collinear contact. Nonparallel edge
 // intersections complete the convex intersection's actual vertex set.
 const out:XZ[]=[...a.filter(p=>inside(p,b)),...b.filter(p=>inside(p,a))];
 for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
  const p=a[i],q=a[(i+1)%a.length],r=b[j],s=b[(j+1)%b.length];
  const dx=q.x-p.x,dz=q.z-p.z,ex=s.x-r.x,ez=s.z-r.z,den=dx*ez-dz*ex;
  if(Math.abs(den)<=1e-12)continue;
  const x=r.x-p.x,z=r.z-p.z,t=(x*ez-z*ex)/den,u=(x*dz-z*dx)/den;
  if(t>=0&&t<=1&&u>=0&&u<=1)out.push({x:p.x+t*dx,z:p.z+t*dz});
 }
 return out;
}
