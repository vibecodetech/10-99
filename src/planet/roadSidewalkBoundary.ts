/**
 * File: src/planet/roadSidewalkBoundary.ts — shared sidewalk cross-sections.
 * L3 pure construction chart; owns transient sidewalk offsets and geographic
 * strip metadata, not meshes, terrain, source records or collision state.
 * Depends on roadBoundaryPlan.ts, roadSurfaceTriangles.ts and
 * chunkCorridorTypes.ts (types). Consumers chunkRoadBuilder.ts and
 * finiteSidewalkVehicleCut.ts. Tests finite-sidewalk-vehicle-cuts.ts.
 * Public sidewalkWidth, SIDEWALK_STEP_M, sidewalkOuterPoint,
 * createRoadSidewalkBoundary. Local east/up/south metres; WGS84 degrees and ASL.
 * Deterministic, no IO. Ground-level outer edge is derived from the exact
 * inner miter; the emitted top adds the existing provisional curb step.
 * Strip center metadata uses the actual miter midpoint, while support
 * always comes from mesh triangles. No surveyed dimensions or new grade.
 * Knowledge consolidated-repair-working.md. Uncommitted candidate.
 */
import type {createRoadBoundaryPlan} from './roadBoundaryPlan.ts';
import {createRoadSurfaceVertexProjector,type RoadSurfacePoint as P} from './roadSurfaceTriangles.ts';
import type {ResolvedRoadCorridor} from './chunkCorridorTypes.ts';
type Section=ReturnType<typeof createRoadBoundaryPlan>['sections'][number];
export type SidewalkOuter=P&{lat:number;lon:number;asl:number};
export const SIDEWALK_STEP_M=.16;
export const sidewalkWidth=(r:ResolvedRoadCorridor)=>r.isMajor?1.55:1.15;
/** A road-facing inner edge and its mitered outer edge share one section. */
export function sidewalkOuterPoint(s:Section,left:boolean,width:number):P{
 const p=left?s.left:s.right,side=left?-1:1;
 return {x:p.x+side*s.nx*s.scale*width,y:p.y,z:p.z+side*s.nz*s.scale*width};
}
/** Construct both sides from exactly the same chart used by finite cuts. */
export function createRoadSidewalkBoundary(r:ResolvedRoadCorridor,b:ReturnType<typeof createRoadBoundaryPlan>,lat:number,lon:number,my:number,mx:number){
 const width=sidewalkWidth(r),step=SIDEWALK_STEP_M,project=createRoadSurfaceVertexProjector(lat,lon,my,mx);
 const at=(s:Section,left:boolean):SidewalkOuter=>{
  const inner=left?s.left:s.right,outer=sidewalkOuterPoint(s,left,width);
  // Geographic strip metadata describes the actual center of the walkable
  // cross-section, not an unscaled normal at the road centerline.
  const [la,lo,asl]=project({x:(inner.x+outer.x)/2,y:outer.y+step,z:(inner.z+outer.z)/2});
  return {...outer,y:outer.y+step,lat:la,lon:lo,asl};
 };
 return {width,step,left:b.sections.map(s=>at(s,true)),right:b.sections.map(s=>at(s,false))};
}
