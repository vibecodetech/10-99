/**
 * File: src/planet/medianPolygonMesh.ts — constructive divider polygon mesh.
 * L3 mesh/support emitter; caller owns buffers and exact physical triangles.
 * Depends on Three.js ShapeUtils/Vector2, finitePolygonDifference.ts, polygonResidualBoundary.ts,
 * chunkGeometryUtils.ts, roadSurfaceTriangles.ts, pedestrianDeckSupport.ts.
 * Consumer medianEndCaps.ts. Public emitClippedMedianPolygon.
 * Local east/up/south metres; deterministic; no terrain, IO or source edits.
 * v0.1.91 triangulate the actual simple outline, including concavities,
 * before subtracting obstacle rings; preserve boundary vertex elevations.
 * Subtract convex obstacle rings from each grade-following top triangle. Preserve every residual convex face (including nonconvex
 * aggregate outlines/holes), triangulate it, cancel internal edges, and
 * emit walls only along exposed perimeter. Grass uses conservative 0.21m
 * square clearance around clip edges; concrete remains full residual fill.
 * No general union between unjoined candidates, survey or new land area.
 * Tests complex-divider-polygons.ts; knowledge recording-audit-register.md;
 * v0.1.92 bounded residual work via medianPolygonBudget.ts; caller rolls
 * back both layers before conservative fallback. v0.1.93 project the actual
 * Float32 top vertices, reject collapsed GPU triangles before emission.
 * Cloudflare pending.
 */
import {ShapeUtils,Vector2} from 'three';
import {boundedResidualFaces,MedianPolygonBudget,polygonBounds} from './medianPolygonBudget.ts';
import {signedPolygonArea,cleanPolygonRing,type XZ} from './finitePolygonDifference.ts';
import {residualBoundaryEdges,edgeOnSegment} from './polygonResidualBoundary.ts';
import {pushQuadUV,type PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {RoadSurfacePoint as P,createRoadSurfaceProjector} from './roadSurfaceTriangles.ts';
import type {DeckTriangle} from './pedestrianDeckSupport.ts';
import type {MedianPolygonClip} from './medianPolygonPlan.ts';
const cross=(a:XZ,b:XZ,c:XZ)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);

/** Convex hull of the clip's square Minkowski expansion. This is an
 * intentionally conservative curb inset, not a surveyed curb radius. */
function expandedClip(poly:MedianPolygonClip,inset:number):XZ[]{
 if(inset<=0)return [...poly];
 const ps=poly.flatMap(p=>[-inset,inset].flatMap(x=>[-inset,inset].map(z=>({x:p.x+x,z:p.z+z})))).sort((a,b)=>a.x-b.x||a.z-b.z);
 const chain=(points:XZ[])=>{const out:XZ[]=[];for(const p of points){while(out.length>=2&&cross(out[out.length-2],out[out.length-1],p)<=1e-10)out.pop();out.push(p);}return out;};
 const a=chain(ps),b=chain([...ps].reverse());return [...a.slice(0,-1),...b.slice(0,-1)];
}
/** Emit the residual of the existing finite top. Both material and
 * physical support derive from exactly the same upward triangles. */
export function emitClippedMedianPolygon(buf:PosNormUvBuf,ring:readonly P[],clips:readonly MedianPolygonClip[],inset:number,height:number,internal:readonly (readonly[P,P])[],project:ReturnType<typeof createRoadSurfaceProjector>):DeckTriangle[]{
 const obstacles=clips.map(p=>expandedClip(p,inset)).filter(p=>Math.abs(signedPolygonArea(p))>1e-9).map(ring=>({ring,bounds:polygonBounds(ring)}));
 const budget=new MedianPolygonBudget();
 const faces:P[][]=[],triangles:DeckTriangle[]=[];
 const outline=cleanPolygonRing(ring);
 if(Math.abs(signedPolygonArea(outline))<=1e-9)return triangles;
 // Earcut triangulates the full simple outline without assuming that an
 // arbitrary center sees every edge. Vertex grade is retained exactly.
 const indices=ShapeUtils.triangulateShape(outline.map(p=>new Vector2(p.x,p.z)),[]);
 for(const [i,j,k] of indices){
  const center=outline[i];let a=outline[j],b=outline[k];
  if(cross(center,a,b)>0)[a,b]=[b,a];
  const det=cross(center,a,b);if(Math.abs(det)<1e-9)continue;
  // Bound the total work across the whole layer, not merely one triangle.
  // Overflow is explicit and the caller rolls back mesh and support together.
  const pieces=boundedResidualFaces([center,a,b],obstacles,budget);
  const elevate=(v:XZ):P=>{const u=cross(center,v,b)/det,w=cross(center,a,v)/det;return {...v,y:center.y+u*(a.y-center.y)+w*(b.y-center.y)};};
  for(const piece of pieces){
   if(Math.abs(signedPolygonArea(piece))<=1e-9)continue;
   const face=(signedPolygonArea(piece)<0?piece:[...piece].reverse()).map(elevate);
   faces.push(face);
   // Each convex residual face is triangulated without crossing a notch.
   for(let j=1;j+1<face.length;j++){
    // The GPU buffer is Float32. Project exactly those representable
    // vertices, not an ideal double-precision triangle that may collapse.
    const [p,q,r]=[face[0],face[j],face[j+1]].map(v=>({x:Math.fround(v.x),y:Math.fround(v.y),z:Math.fround(v.z)}));
    const ux=q.x-p.x,uy=q.y-p.y,uz=q.z-p.z,vx=r.x-p.x,vy=r.y-p.y,vz=r.z-p.z;
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,n=Math.hypot(nx,ny,nz);
    if(n<=1e-9||ny<=0)continue;
    for(const v of [p,q,r]){buf.pos.push(v.x,v.y,v.z);buf.norm.push(nx/n,ny/n,nz/n);buf.uv.push(v.x/8,v.z/8);}
    triangles.push(project(p,q,r,r)[0]);
   }
  }
 }
 // Only true exterior boundaries get a riser. No new wall at an internal
 // triangulation seam or an already shared neighboring median station.
 for(const edge of residualBoundaryEdges(faces)){
  if(internal.some(([a,b])=>edgeOnSegment(edge,a,b)))continue;
  const [a,b]=edge;pushQuadUV(buf,a.x,a.y-height,a.z,a.x,a.y,a.z,b.x,b.y,b.z,b.x,b.y-height,b.z);
 }
 return triangles;
}
