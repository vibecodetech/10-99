/**
 * File: src/planet/roadFootwaySpans.ts — global pedestrian crossing geometry.
 * Purpose: emit only pedestrian spans outside vehicle cuts, with matching support.
 * L3; caller owns buffers and collision. Deterministic, no IO.
 * Depends on roadCrossingIntervals.ts, roadSurfaceTriangles.ts, chunkGeometryUtils.ts,
 * worldCollisionSystem.ts. Consumer chunkRoadBuilder.ts. Public: emitOpenFootway.
 * Units: local metres, WGS84 degrees, normalized intervals.
 * Contract: crossing owned by underlying road; no duplicate sidewalk collider.
 * Non-responsibilities: surveyed paint, bridge/steps, source changes.
 * Limits: straight-segment cuts; actual miter bounds and grade need verification.
 * Tests: tests/reality-first.ts; knowledge world-reconstruction.md; CHANGELOG.md.
 * Status: implemented, validation pending.
 */
import {pedestrianOpenSpans} from './roadCrossingIntervals.ts';
import {pushQuadUV,type PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {RoadSurfacePoint as P,createRoadSurfaceProjector} from './roadSurfaceTriangles.ts';
import type {SurfaceStripCollider} from './worldCollisionSystem.ts';
type Inputs={buf:PosNormUvBuf;strips:SurfaceStripCollider[];support:ReturnType<typeof createRoadSurfaceProjector>;quad:readonly[P,P,P,P];cuts:readonly(readonly[number,number])[];v0:number;v1:number;strip:SurfaceStripCollider;drop:number};
const mix=(a:P,b:P,t:number):P=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t});
export function emitOpenFootway(c:Inputs):void{
 const [a,b,d,e]=c.quad;
 // Same emitted top vertices feed collision; no support in vehicle interval.
 for(const [t0,t1] of pedestrianOpenSpans(c.cuts)){
   const p=mix(a,e,t0),q=mix(b,d,t0),r=mix(b,d,t1),s=mix(a,e,t1);
   const u=c.v0+(c.v1-c.v0)*t0,v=c.v0+(c.v1-c.v0)*t1;
   pushQuadUV(c.buf,p.x,p.y,p.z,q.x,q.y,q.z,r.x,r.y,r.z,s.x,s.y,s.z,0,u,1,v);
   pushQuadUV(c.buf,p.x,p.y-c.drop,p.z,p.x,p.y,p.z,s.x,s.y,s.z,s.x,s.y-c.drop,s.z,0,u,.15,v);
   pushQuadUV(c.buf,r.x,r.y-c.drop,r.z,r.x,r.y,r.z,q.x,q.y,q.z,q.x,q.y-c.drop,q.z,0,u,.15,v);
   c.strips.push({...c.strip,triangles:c.support(p,q,r,s)});
 }
}
