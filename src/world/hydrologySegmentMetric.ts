/**
 * src/world/hydrologySegmentMetric.ts — Conservative metric helper for hydrologyCandidateWindow.ts and narcoHydrology.ts.
 * Implemented R211. See tests/hydrology-candidate-window.ts, r211-map.md, r211-release-audit.md and CHANGELOG.md.
 * File: src/world/hydrologySegmentMetric.ts — physical finite-segment query.
 * Purpose: evaluate source shoreline/channel chords in a WGS84 local frame.
 * Responsibilities: cache source ECEF endpoints; local east/north projection,
 * closest finite point and directed left/right side.
 * Non-responsibilities: survey, hydraulic simulation, global long geodesics,
 * elevation datum, source precedence, index coverage or rendering.
 * Layer/state: derived L2 sampling math; immutable endpoints, query-local basis.
 * Depends on: src/geodesy/wgs84.ts, src/types.ts.
 * Consumer: src/world/narcoHydrology.ts; tests/hydrology-metric-scale.ts.
 * Public: hydrologyMetricEndpoints, HydrologyMetricQuery.distance/vertexSide.
 * R213 candidate: exact vertex side for coastlineVertexIndex.ts; water unchanged.
 * Units: geodetic degrees, reference ellipsoid ECEF/ENU metres, squared metres.
 * Contract: local finite source chord, no artificial longitudinal clamp,
 * sub-0.1 m degenerate projected segments ignored (existing policy).
 * Determinism: no IO, fixed arithmetic; no source mutation.
 * Limits: tangent chord distances, not surveyed or full finite geodesic
 * distances; angular index and long/pole-spanning source topology remain open.
 * Tests: tests/hydrology-metric-scale.ts; geodesy-physics.md; CHANGELOG.md.
 * v0.1.39: finite chord parameter t supports shared endpoint river stages.
 * Optional caller-owned distance scratch prevents per-segment allocations in
 * terrain sampling. Result is overwritten on each successful distance call.
 * R192: optional search-radius rejection using projected finite-segment bounds;
 * admitted distance, sign, interpolation and degenerate/far-side rules unchanged.
 * Test: tests/hydrology-metric-bounds.ts; KB r192-hydrology-query-audit.md.
 * Status: staged candidate; full index/archived-world integration pending.
 */
import {geodeticToEcef,getEnuBasis} from '../geodesy/wgs84.ts';
import type {EcefVec3} from '../types.ts';
export interface HydrologyMetricEndpoints{readonly a:EcefVec3;readonly b:EcefVec3}
export function hydrologyMetricEndpoints(lat1:number,lon1:number,lat2:number,lon2:number):HydrologyMetricEndpoints{
 return {a:geodeticToEcef(lat1,lon1,0),b:geodeticToEcef(lat2,lon2,0)};
}
export class HydrologyMetricQuery{
 private readonly anchor;
 private readonly basis;
 constructor(lat:number,lon:number){
  // Exact-pole longitude selects a local frame; no division by cos(latitude).
  this.anchor=geodeticToEcef(lat,lon,0);this.basis=getEnuBasis(lat,lon);
 }
 /** Only reject separated projected endpoint intervals. A nearest-point
  * result could discard a chord whose apparent length changes with basis. */
 mayReach({a,b}:HydrologyMetricEndpoints,limit:number):boolean{
  const {east,north}=this.basis,o=this.anchor;
  const x=a.x-o.x,y=a.y-o.y,z=a.z-o.z,u=b.x-o.x,v=b.y-o.y,w=b.z-o.z;
  const ax=x*east.x+y*east.y+z*east.z,bx=u*east.x+v*east.y+w*east.z;
  if((ax>limit&&bx>limit)||(ax< -limit&&bx< -limit))return false;
  const ay=x*north.x+y*north.y+z*north.z,by=u*north.x+v*north.y+w*north.z;
  return !((ay>limit&&by>limit)||(ay< -limit&&by< -limit));
 }
 /** Signed side of a unique directed vertex, using the sum of unit left
  * normals. Length normalization prevents a long incident edge dominating
  * a short one. Exact endpoint incidence is the caller's responsibility. */
 vertexSide(incoming:HydrologyMetricEndpoints,outgoing:HydrologyMetricEndpoints):number|undefined{
  const {east,north}=this.basis,o=this.anchor;
  const vx=incoming.b.x-o.x,vy=incoming.b.y-o.y,vz=incoming.b.z-o.z;
  const x=vx*east.x+vy*east.y+vz*east.z,y=vx*north.x+vy*north.y+vz*north.z;
  const dir=(edge:HydrologyMetricEndpoints)=>{
   const a=edge.b.x-edge.a.x,b=edge.b.y-edge.a.y,c=edge.b.z-edge.a.z;
   const dx=a*east.x+b*east.y+c*east.z,dy=a*north.x+b*north.y+c*north.z;
   const len=Math.hypot(dx,dy);
   return len<.1?undefined:{x:dx/len,y:dy/len};
  };
  const a=dir(incoming),b=dir(outgoing);
  if(!a||!b)return undefined;
  const sx=a.x+b.x,sy=a.y+b.y;
  // A reversal/cusp has no unique side. Keep the caller's fallback.
  if(Math.hypot(sx,sy)<1e-8)return undefined;
  return sy*x-sx*y>=0?1:-1;
 }
 /** Optional radius in metres: reject only chords provably outside it.
  * This is not an exact radius filter; callers retain their original acceptance
  * tests. The extra metre absorbs roundoff in Earth-scale ECEF subtraction
  * and clamped interpolation (valid source endpoints lie on the ellipsoid). */
 distance(segment:HydrologyMetricEndpoints,out={distSq:0,sign:0,t:0},maxDistanceM=Infinity):{distSq:number;sign:number;t:number}|null{
  const {a,b}=segment,{east,north,up}=this.basis,o=this.anchor;
  const ax0=a.x-o.x,ay0=a.y-o.y,az0=a.z-o.z;
  const bx0=b.x-o.x,by0=b.y-o.y,bz0=b.z-o.z;
  // Infinity preserves the unbounded public query. Reject malformed limits.
  if(!(maxDistanceM>=0))throw new RangeError('Invalid hydrology metric radius');
  const limit=maxDistanceM+1;
  // A finite chord cannot enter the radius if both projected endpoints are
  // beyond the same side of its enclosing square. No angular approximation,
  // coordinate quantization or changed tie-breaking is involved.
  const ax=ax0*east.x+ay0*east.y+az0*east.z;
  const bx=bx0*east.x+by0*east.y+bz0*east.z;
  if((ax>limit&&bx>limit)||(ax< -limit&&bx< -limit))return null;
  const ay=ax0*north.x+ay0*north.y+az0*north.z;
  const by=bx0*north.x+by0*north.y+bz0*north.z;
  if((ay>limit&&by>limit)||(ay< -limit&&by< -limit))return null;
  // Preserve the original far-side and degenerate chord rejection for all
  // surviving candidates. Long arcs still require explicit segmentation.
  if(ax0*up.x+ay0*up.y+az0*up.z< -6000000||
     bx0*up.x+by0*up.y+bz0*up.z< -6000000)return null;
  const dx=bx-ax,dy=by-ay,lenSq=dx*dx+dy*dy;
  if(lenSq<.01)return null;
  // Clamp to the finite segment, not the infinite supporting line.
  const t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/lenSq));
  const px=ax+t*dx,py=ay+t*dy;
  out.distSq=px*px+py*py;out.sign=dy*ax-dx*ay>=0?1:-1;out.t=t;
  return out;
 }
}
