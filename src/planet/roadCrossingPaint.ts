/**
 * File: src/planet/roadCrossingPaint.ts
 * Purpose: render road-level provisional pedestrian marking across a lowered Albert crossing.
 * Layer L3 presentation; caller owns buffers, no collision or source data mutation.
 * Depends on chunkGeometryUtils.ts, roadSurfaceTriangles.ts. Consumer roadSidewalkSpans.ts.
 * Public: emitCrossingPaint. Units local metres, normalized span parameters.
 * Contract: paint lies on existing asphalt apron, no extra support; 2 mm lift.
 * Limits: inferred crossing markings, not a survey; only selected vehicle cut spans.
 * Tests: tests/hotel-crossings.ts; knowledge world-reconstruction.md; CHANGELOG.md.
 * Status: implemented, validation pending.
 */
import {pushQuadUV,type PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {RoadSurfacePoint as P} from './roadSurfaceTriangles.ts';
const mix=(a:P,b:P,t:number):P=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t+.002,z:a.z+(b.z-a.z)*t});
/** Paint short zebra bands across the pedestrian direction on the asphalt itself. */
export function emitCrossingPaint(buf:PosNormUvBuf,a:P,b:P,c:P,d:P,isLeft:boolean):void{
 const len=Math.hypot(b.x-a.x,b.z-a.z);if(len<1.4)return;
 const bands=Math.max(1,Math.floor(len/.9));
 for(let i=0;i<bands;i++){
   const t0=(i+.2)/bands,t1=Math.min(1,t0+.38/len);
   const p=mix(a,b,t0),q=mix(a,b,t1),r=mix(d,c,t1),s=mix(d,c,t0);
   // Inset ends only along the path; winding matches the road top.
   const v=isLeft?[s,p,q,r]:[p,s,r,q];
   pushQuadUV(buf,v[0].x,v[0].y,v[0].z,v[1].x,v[1].y,v[1].z,v[2].x,v[2].y,v[2].z,v[3].x,v[3].y,v[3].z,0,0,1,1);
 }
}
