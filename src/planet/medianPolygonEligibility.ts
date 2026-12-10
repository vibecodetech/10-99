/**
 * File: src/planet/medianPolygonEligibility.ts — finite polygon admission.
 * L3 pure topology; no state, buffers, IO or source mutation.
 * Depends on medianRoadFootprint.ts and chunkCorridorTypes.ts.
 * Consumers medianPolygonPlan.ts and medianVehicleOpenings.ts.
 * Public isWideningPolygonCandidate, canQueryMedianPolygon,
 * hasOnlyPairedSideConflicts. Local metres and source stations; deterministic.
 * Ordinary candidates require both source stations to identify the same
 * opposing road and side. Positive-area grade-compatible parallel side
 * overlap qualifies; unrelated, transverse or centerline conflicts do not.
 * Caller runs bounded edge fit first. No inferred footprint expansion.
 * Tests ordinary-divider-polygons.ts; core-dependencies.md and
 * recording-audit-register.md; CHANGELOG v0.1.94 candidate.
 */
import {medianRoadOverlap,type RoadTopFootprint} from './medianRoadFootprint.ts';
import type {MedianStripSpec} from './chunkCorridorTypes.ts';
/** Preserve the existing widening-profile contract. */
export function isWideningPolygonCandidate(m:MedianStripSpec):boolean{
 return Boolean(m.wideningDivider&&m.taper&&(m.startStation||m.endStation));
}
/** Only provenanced ordinary spans enter the expanded spatial query. */
export function canQueryMedianPolygon(m:MedianStripSpec):boolean{
 const a=m.startStation,b=m.endStation;
 return isWideningPolygonCandidate(m)||Boolean(a&&b&&a.opponentId===b.opponentId&&a.side===b.side);
}
/** Require actual side conflicts; a third-road or centerline conflict
 * retains the existing conservative opening semantics. */
export function hasOnlyPairedSideConflicts(m:MedianStripSpec,roads:readonly RoadTopFootprint[]):boolean{
 const a=m.startStation,b=m.endStation;
 if(!a||!b||a.opponentId!==b.opponentId||a.side!==b.side)return false;
 const dx=m.bx-m.ax,dz=m.bz-m.az,len=Math.hypot(dx,dz);
 if(len<.05)return false;
 let found=false;
 for(const road of roads){
  const overlap=medianRoadOverlap(m,road);
  if(!overlap)continue;
  // Reject actual crossings, not simply nearby unrelated geometry.
  if((road.roadId!==m.roadId&&road.roadId!==a.opponentId)||
     Math.abs((dx*road.ux+dz*road.uz)/len)<.92)return false;
  const lo=Math.min(...overlap.map(p=>p.l)),hi=Math.max(...overlap.map(p=>p.l));
  if(lo<.002&&hi>-.002)return false;
  found=true;
 }
 return found;
}
