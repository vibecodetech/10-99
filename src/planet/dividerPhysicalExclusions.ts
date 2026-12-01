/**
 * File: src/planet/dividerPhysicalExclusions.ts — finite physical exclusions.
 * L3 pure local metre polygon topology. Depends on three ShapeUtils,
 * chunkCorridorTypes.ts, measuredCorridorPavements.ts, medianPolygonBudget.ts,
 * finitePolygonDifference.ts. Consumer chunkRoadBuilder.ts/dividerAreaPlan.ts.
 * Public dividerPhysicalExclusions. Open water/banks and evidenced measured
 * pavement remove only their actual finite polygons, not an entire candidate.
 * Unknown/covered drains retain existing evidence policy. No new covers,
 * source mutation, IO or survey. Deterministic, degenerate geometry explicit.
 * Tests divider-road-edge-reconstruction.ts; knowledge core-dependencies.md;
 * CHANGELOG v0.1.102 candidate.
 */
import {ShapeUtils,Vector2} from 'three';
import type {ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
import type {MeasuredPavement} from './measuredCorridorPavements.ts';
import {polygonBounds,type BoundedPolygon} from './medianPolygonBudget.ts';
import {signedPolygonArea,type XZ} from './finitePolygonDifference.ts';
export function dividerPhysicalExclusions(water:readonly ResolvedWaterwaySegment[],measured:readonly MeasuredPavement[]):BoundedPolygon[]{
 const out:BoundedPolygon[]=[];
 const append=(ring:readonly XZ[])=>{
  if(Math.abs(signedPolygonArea(ring))>1e-9)out.push({ring,bounds:polygonBounds(ring)});
 };
 // Preserve the prior provisional 0.5m bank clearance, but subtract its
 // finite actual chord envelope rather than throwing away a whole strip.
 for(const w of water){
  if(w.kind==='drain'&&w.drainEnclosure!=='open')continue;
  const half=w.halfW+.5,nx=w.nx*half,nz=w.nz*half;
  append([{x:w.a.e-nx,z:w.a.s-nz},{x:w.a.e+nx,z:w.a.s+nz},
   {x:w.b.e+nx,z:w.b.s+nz},{x:w.b.e-nx,z:w.b.s-nz}]);
 }
 for(const p of measured){
  const indices=ShapeUtils.triangulateShape(p.ring.map(v=>new Vector2(v.x,v.z)),[]);
  if(!indices.length)throw Error('Untriangulable divider exclusion '+p.id);
  for(const [a,b,c] of indices)append([p.ring[a],p.ring[b],p.ring[c]]);
 }
 return out;
}
