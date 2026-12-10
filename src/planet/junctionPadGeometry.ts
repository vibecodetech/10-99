/**
 * File: src/planet/junctionPadGeometry.ts — exact junction mesh/support fan.
 * L3 construction; caller owns buffers and disk registry; no source changes.
 * Depends on chunkGeometryUtils.ts, roadSurfaceTriangles.ts,
 * pedestrianDeckSupport.ts and worldCollisionSystem.ts (types).
 * Consumer chunkRoadBuilder.ts; tests/road-paint-junction-parity.ts.
 * Public emitJunctionPad; local metres, WGS84 degrees and ASL metres.
 * v0.1.58 adaptive fan resolution shares roundaboutCurvePlan.ts; tests median-boundary-continuity.ts.
 * Contract: use the exact emitted fan triangles including visible height;
 * no ideal-circle support outside polygon edges. Legacy disk radius remains
 * indexing/diagnostic metadata. Does not reconstruct surveyed junction shape.
 * Deterministic, no IO; invalid dimensions fail explicitly.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.44; validation pending.
 */
import {circularSegments} from './roundaboutCurvePlan.ts';
import {pushDisk,type PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {JunctionNodeInfo} from './chunkCorridorTypes.ts';
import {createRoadSurfaceVertexProjector} from './roadSurfaceTriangles.ts';
import type {DeckTriangle} from './pedestrianDeckSupport.ts';
import type {SurfaceDiskCollider} from './worldCollisionSystem.ts';
export function emitJunctionPad(buf:PosNormUvBuf,node:JunctionNodeInfo,lat:number,lon:number,my:number,mx:number):SurfaceDiskCollider{
 const radius=node.maxHalfW*1.1,y=node.y+node.maxLayer-.004;
 if(!Number.isFinite(radius)||radius<=0||!Number.isFinite(y))throw Error('Invalid junction pad '+node.key);
 const start=buf.pos.length;
 // Same adaptive curve policy as roundabouts; support reads every actual face.
 pushDisk(buf,node.e,y,node.s,radius,circularSegments(radius),.16,0);
 const vertex=createRoadSurfaceVertexProjector(lat,lon,my,mx),triangles:DeckTriangle[]=[];
 // Read the same emitted fan vertices; never independently approximate a disk.
 for(let i=start;i<buf.pos.length;i+=9){
  const v=(k:number)=>vertex({x:buf.pos[i+k],y:buf.pos[i+k+1],z:buf.pos[i+k+2]});
  triangles.push([v(0),v(3),v(6)]);
 }
 return {centerLat:node.lat,centerLon:node.lon,outerRadiusM:radius,innerRadiusM:0,
  elevM:node.rawElev+node.maxLayer-.004,kind:'junction',name:'Road Intersection',triangles};
}
