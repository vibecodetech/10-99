/**
 * File: src/planet/sidewalkCornerGeometry.ts — physical tangent sidewalk return.
 * L3 mesh/collider emitter, caller owns buffers and strips. Depends on
 * sidewalkCornerPlan.ts, chunkRoadMarkings.ts, roadSurfaceTriangles.ts,
 * chunkGeometryUtils.ts and worldCollisionSystem.ts. Consumer chunkRoadBuilder.ts.
 * Public emitSidewalkCorners. Local metres/WGS84, deterministic append only.
 * Contract: existing sidewalk skirt/top emitter supplies actual mesh triangles,
 * identical collision geometry, and no end walls at shared cross-sections.
 * No road clipping, obstacle discovery, curb ramps, persistence or IO.
 * Tests tests/sidewalk-corner-returns.ts; CHANGELOG v0.1.69; candidate.
 */
import {emitContinuousSidewalkRibbon} from './chunkRoadMarkings.ts';
import type {CornerPlan} from './sidewalkCornerPlan.ts';
import type {PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {SurfaceStripCollider} from './worldCollisionSystem.ts';
import type {createRoadSurfaceProjector,createRoadSurfaceVertexProjector} from './roadSurfaceTriangles.ts';
export function emitSidewalkCorners(corners:readonly CornerPlan[],buf:PosNormUvBuf,strips:SurfaceStripCollider[],
 project:ReturnType<typeof createRoadSurfaceProjector>,vertex:ReturnType<typeof createRoadSurfaceVertexProjector>):void{
 for(const corner of corners){
  let v=0;
  // Same physical curb/outer skirts and top projection as straight ribbons.
  for(let i=1;i<corner.sections.length;i++){
   const a=corner.sections[i-1],b=corner.sections[i],len=Math.hypot(b.inner.x-a.inner.x,b.inner.z-a.inner.z);
   const top=emitContinuousSidewalkRibbon(buf,a.inner,b.inner,a.outer,b.outer,.16,v,v+len,corner.left);
   const midpoint=(s:typeof a)=>vertex({x:(s.inner.x+s.outer.x)/2,y:s.outer.y,z:(s.inner.z+s.outer.z)/2});
   const [lat1,lon1,startElevM]=midpoint(a),[lat2,lon2,endElevM]=midpoint(b);
   strips.push({lat1,lon1,lat2,lon2,startElevM,endElevM,halfWidthM:corner.width/2,
    kind:'sidewalk',roadName:'Curved sidewalk return',roadWidthM:corner.width,triangles:project(...top)});
   v+=len;
  }
 }
}
