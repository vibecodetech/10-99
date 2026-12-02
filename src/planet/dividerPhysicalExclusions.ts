/**
 * File: src/planet/dividerPhysicalExclusions.ts — finite physical exclusions.
 * L3 pure local metre polygon topology. Depends on civilFootprintGeometry.ts,
 * chunkCorridorTypes.ts, measuredCorridorPavements.ts, medianPolygonBudget.ts,
 * finitePolygonDifference.ts. Consumer chunkRoadBuilder.ts/dividerAreaPlan.ts.
 * Measured exclusions use the same numeric triangulation as
 * measuredPavementGeometry.ts. Public dividerPhysicalExclusions. Open water/banks and evidenced measured
 * pavement remove only their actual finite polygons, not an entire candidate.
 * v0.1.109 building-only query shares the same finite corrected ground ring
 * polygons with ordinary pavement/paint/support and junction blockers.
 * v0.1.108 open or unknown drains without an actual resolved cover remain
 * excluded, matching chunkChannelGeometry.ts. Corrected source building rings
 * are finite exclusions, never broad bounding-box cuts. Depends also on
 * ../world/albertFrontageOverlay.ts, worldRegistryTypes.ts. No new covers,
 * source mutation, IO or survey. Deterministic, degenerate geometry explicit.
 * Tests divider-road-edge-reconstruction.ts; knowledge core-dependencies.md;
 * CHANGELOG v0.1.102 candidate.
 */
import {triangulateCivilRing} from './civilFootprintGeometry.ts';
import type {ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
import type {MeasuredPavement} from './measuredCorridorPavements.ts';
import {polygonBounds,type BoundedPolygon} from './medianPolygonBudget.ts';
import {cleanPolygonRing,signedPolygonArea,type XZ} from './finitePolygonDifference.ts';
import {resolveAlbertFrontage} from '../world/albertFrontageOverlay.ts';
import type {NarcoBuilding} from '../world/worldRegistryTypes.ts';
type Buildings={records:readonly NarcoBuilding[];lat:number;lon:number;my:number;mx:number};
export function dividerPhysicalExclusions(water:readonly ResolvedWaterwaySegment[],measured:readonly MeasuredPavement[],buildings?:Buildings):BoundedPolygon[]{
 const out:BoundedPolygon[]=[];
 const append=(ring:readonly XZ[])=>{
  if(Math.abs(signedPolygonArea(ring))>1e-9)out.push({ring,bounds:polygonBounds(ring)});
 };
 // Preserve the prior provisional 0.5m bank clearance, but subtract its
 // finite actual chord envelope rather than throwing away a whole strip.
 for(const w of water){
  // Unknown enclosure is not a built cover. Match the actual channel emitter.
  if(w.kind==='drain'&&w.drainCover&&w.drainEnclosure!=='open')continue;
  const half=w.halfW+.5,nx=w.nx*half,nz=w.nz*half;
  append([{x:w.a.e-nx,z:w.a.s-nz},{x:w.a.e+nx,z:w.a.s+nz},
   {x:w.b.e+nx,z:w.b.s+nz},{x:w.b.e-nx,z:w.b.s-nz}]);
 }
 for(const p of measured){
  // Use the exact same triangle partition as the measured pavement emitter.
  try{for(const tri of triangulateCivilRing(p.ring))append(tri);}
  catch(error){throw Error('Untriangulable divider exclusion '+p.id,{cause:error});}
 }
 // Protect actual source building footprints, including reviewed corrected
 // frontages. The building builder ignores sub-6m² rings; preserve that gate.
 // This is conservative ground occupancy, not surveyed architectural clearance.
 if(buildings){
  const {lat,lon,my,mx}=buildings;
  if(![lat,lon,my,mx].every(Number.isFinite)||my<=0||mx<=0)throw Error('Invalid divider building metric');
  for(const raw of buildings.records){
   const b=resolveAlbertFrontage(raw).building;
   const ring=cleanPolygonRing(b.footprint.map(([a,o])=>({x:(o-lon)*mx,z:(lat-a)*my})));
   if(Math.abs(signedPolygonArea(ring))<6)continue;
   // Fail with source identity for malformed physical exclusion boundaries.
   try{for(const tri of triangulateCivilRing(ring))append(tri);}
   catch(error){throw Error('Untriangulable divider building exclusion '+b.id,{cause:error});}
  }
 }
 return out;
}
