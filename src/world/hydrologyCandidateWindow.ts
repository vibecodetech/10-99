/**
 * File: src/world/hydrologyCandidateWindow.ts — L3 finite chord broad phase.
 * Retains one immutable grid-envelope subset per owner. No distance caching,
 * source mutation, ranking, or IO. Depends on hydrologySegmentMetric.ts.
 * Consumer narcoHydrology.ts. Public HydrologyCandidateWindow.select.
 * WGS84 degrees, projected metres. Stable input order, no false pruning for
 * surface ECEF endpoints. Requires immutable source arrays and finite radii.
 * Tests tests/architecture-stream.ts, hydrology-metric-bounds.ts.
 * Implemented R210. See r211-release-audit.md and CHANGELOG.md.
 */
import type {HydrologyMetricEndpoints,HydrologyMetricQuery} from './hydrologySegmentMetric.ts';

export class HydrologyCandidateWindow<T extends HydrologyMetricEndpoints>{
 private source?:readonly T[];
 private subset:readonly T[]=[];
 private previous?:readonly T[];
 private lat=0;
 private lon=0;
 private radius=0;

 // For |Δlat|+|Δlon| <= .00008 degrees, the anchor moves <9 m on
 // WGS84. Each ENU axis changes by <=1.397e-6 in norm. Even a 12,800 km
 // endpoint vector changes its projection by <18 m more. A 32 m margin
 // therefore covers every chord point, including far and polar endpoints.
 select(source:readonly T[],lat:number,lon:number,radius:number,frame:HydrologyMetricQuery):readonly T[]{
  if(source.length<16)return source;
  // Grid insertion invalidates source identity. Never reuse across a different
  // radius, grid envelope or unwrapped seam. Small lists need no allocation.
  if(this.source===source&&radius===this.radius&&Math.abs(lat-this.lat)+Math.abs(lon-this.lon)<=.00008)
   return this.subset;
  // Scattered samples should not pay to build a subset they never reuse.
  if(this.previous!==source||Math.abs(lat-this.lat)+Math.abs(lon-this.lon)>.00008){
   this.previous=source;this.source=undefined;this.lat=lat;this.lon=lon;
   return source;
  }
  const subset=source.filter(segment=>frame.mayReach(segment,radius+32));
  this.source=source;this.lat=lat;this.lon=lon;this.radius=radius;
  this.subset=subset;
  return subset;
 }
}
