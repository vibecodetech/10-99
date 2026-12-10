/**
 * File: src/planet/dividerReservationBounds.ts — finite divider candidate broad phase.
 * L3 numeric construction; owns transient bounds, no mesh, source or collision state.
 * Depends on medianTaperProfile.ts, finitePolygonDifference.ts, medianPolygonBudget.ts,
 * finiteBoundsIndex.ts and chunkCorridorTypes.ts / roadSurfaceTriangles.ts (types).
 * Consumers dividerAreaPlan.ts, chunkRoadBuilder.ts, roadSidewalkConstruction.ts
 * (reservation callback), dividerSidewalkFootprints.ts (reservation callback).
 * Public dividerEnvelope, createDividerReservationBounds, DividerReservationBounds.
 * Local east/up/south metres; deterministic; no IO. Uses the very same tapered
 * outline as the final divider planner. Inclusive AABB query with 1mm numerical
 * margin for Float32/projector round trips. Never changes physical geometry.
 * No cross-chunk admission, grade filtering, survey or global performance claim.
 * Tests native-divider-sidewalk-ownership.ts; consolidated-repair-working.md.
 * Status: candidate, full renderer and runtime performance unverified.
 */
import type {MedianStripSpec} from './chunkCorridorTypes.ts';
import type {RoadSurfacePoint as P} from './roadSurfaceTriangles.ts';
import {medianWidthAt} from './medianTaperProfile.ts';
import {signedPolygonArea,type XZ} from './finitePolygonDifference.ts';
import {polygonBounds} from './medianPolygonBudget.ts';
import {FiniteBoundsIndex} from './finiteBoundsIndex.ts';

/** Uncapped physical envelope; shared rather than approximated by a centerline. */
export function dividerEnvelope(m:MedianStripSpec):P[]{
 const dx=m.bx-m.ax,dz=m.bz-m.az,len=Math.hypot(dx,dz);
 if(len<=1e-8)return [];
 const nx=m.taper?.nx??-dz/len,nz=m.taper?.nz??dx/len;
 // Both endpoints use their actual tapered widths and original grade.
 const p=(end:boolean,side:number):P=>{
  const t=end?1:0,w=medianWidthAt(m,t)/2;
  return {x:(end?m.bx:m.ax)+side*nx*w,z:(end?m.bz:m.az)+side*nz*w,y:(end?m.yEnd:m.yStart)+.10};
 };
 const ring=[p(false,-1),p(false,1),p(true,1),p(true,-1)];
 return signedPolygonArea(ring)<0?ring:ring.reverse();
}
export type DividerReservationBounds=(ring:readonly XZ[])=>boolean;
/** All final divider residuals are subsets of these original envelopes. An
 * inclusive hit retains the original construction path, including tangencies. */
export function createDividerReservationBounds(candidates:readonly MedianStripSpec[]):DividerReservationBounds{
 const bounds=candidates.map(dividerEnvelope).filter(r=>r.length>=3).map(polygonBounds);
 const index=new FiniteBoundsIndex(bounds);
 return ring=>{
  const b=polygonBounds(ring),margin=.001;
  return index.query({minX:b.minX-margin,maxX:b.maxX+margin,minZ:b.minZ-margin,maxZ:b.maxZ+margin}).length>0;
 };
}
