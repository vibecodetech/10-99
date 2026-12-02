/**
 * File: src/planet/dividerSidewalkFootprints.ts — exact raised-top exclusions.
 * L3 numeric adapter; owns temporary triangle reservations, not source,
 * geometry buffers, colliders or persistent world. Depends on constants.ts,
 * medianRoadFootprint.ts, medianPolygonBudget.ts, finitePolygonDifference.ts,
 * dividerReservationBounds.ts (optional conservative broad phase),
 * worldCollisionSystem.ts (type). Consumers roadSidewalkConstruction.ts and
 * chunkRoadBuilder.ts. Tests native-divider-sidewalk-ownership.ts.
 * Public dividerSidewalkFootprints. WGS84/ASL → local east/up/south metres.
 * Inverse of roadSurfaceTriangles.ts projector; no extra horizontal reserve.
 * Explicit finite triangle tops only, never strip metadata or analytic disks.
 * Deterministic; rejects invalid values and ignores numerical zero area.
 * No survey, bridge policy, or complete resident-chunk ownership guarantee.
 * Knowledge consolidated-repair-working.md. Uncommitted candidate.
 */
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import type {SurfaceStripCollider} from './worldCollisionSystem.ts';
import type {RoadTopFootprint} from './medianRoadFootprint.ts';
import {polygonBounds} from './medianPolygonBudget.ts';
import {signedPolygonArea} from './finitePolygonDifference.ts';
import type {DividerReservationBounds} from './dividerReservationBounds.ts';
export function dividerSidewalkFootprints(strips:readonly SurfaceStripCollider[],chart:{lat:number;lon:number;my:number;mx:number},roadId?:string,reserve?:DividerReservationBounds):RoadTopFootprint[]{
 const {lat,lon,my,mx}=chart;
 if(![lat,lon,my,mx].every(Number.isFinite)||my<=0||mx<=0)throw Error('Invalid sidewalk footprint chart');
 const out:RoadTopFootprint[]=[];
 for(const s of strips){
  // Lowered commercial aprons use road-kind support; only callers supplying
  // actual sidewalk-pass output may admit those alongside raised tops.
  if(s.kind!=='sidewalk'&&s.kind!=='road')continue;
  for(const triangle of s.triangles??[]){
   const point=([la,lo,h]:typeof triangle[number])=>{const x=(lo-lon)*mx,z=(lat-la)*my;return {x,z,y:h-(x*x+z*z)/(2*WGS84_MEAN_RADIUS)};};
   const tri=[point(triangle[0]),point(triangle[1]),point(triangle[2])] as const;
   if(!tri.every(p=>[p.x,p.y,p.z].every(Number.isFinite)))throw Error('Nonfinite sidewalk reservation');
   if(Math.abs(signedPolygonArea(tri))<=1e-9)continue;
   // The divider planner only consumes intersecting raw candidate envelopes.
   if(reserve&&!reserve(tri))continue;
   // The divider consumer requests zero transverse padding, so direction
   // has no effect on the reservation. Keep a normalized actual edge.
   const dx=tri[1].x-tri[0].x,dz=tri[1].z-tri[0].z,len=Math.hypot(dx,dz);
   out.push({roadId,tri,ux:dx/len,uz:dz/len,...polygonBounds(tri)});
  }
 }
 return out;
}
