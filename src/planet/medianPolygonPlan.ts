/**
 * File: src/planet/medianPolygonPlan.ts — finite complex divider obstacle polygons.
 * L3 topology; owns immutable convex exclusion rings in chunk-local metres.
 * Depends on medianRoadFootprint.ts, medianTaperProfile.ts,
 * roundaboutApproachSidewalks.ts, finitePolygonDifference.ts and corridor types.
 * Consumer medianVehicleOpenings.ts; downstream medianPolygonMesh.ts.
 * Public planMedianPolygonClips. Deterministic; no IO or source edits.
 * Applies to corroborated widening profiles and v0.1.94 ordinary paired
 * side-only conflicts surviving bounded edge fit, with metric context.
 * Admission: medianPolygonEligibility.ts; v0.1.98 provenanced ordinary
 * dividers may retain exact safe residuals beside an owned core, rather
 * than removing the complete longitudinal cross-section.
 * Use exact grade-compatible road overlap polygons, extended only for the
 * obstacle query (not the median footprint), and owned circular cores.
 * v0.1.96 roundaboutCurvePlan.ts shares explicit closed source-core ownership.
 * Inferred cores require compatible grade; measured policy unchanged.
 * Null: no polygon path needed; retain legacy bounded interval policy.
 * Empty residuals are omitted by the mesh emitter. Existing water/bridge
 * policies precede this plan. No arbitrary infill beyond admitted footprint,
 * no surveyed divider outline or general union of unrelated source ways.
 * v0.1.92 bound stored obstacle vertices and count; excessive complexity
 * returns null to the existing conservative vehicle-opening path.
 * Tests complex-divider-polygons.ts; recording-audit-register.md; v0.1.92.
 */
import {ownsRoundaboutCore} from './roundaboutCurvePlan.ts';
import {canQueryMedianPolygon,isWideningPolygonCandidate,hasOnlyPairedSideConflicts} from './medianPolygonEligibility.ts';
import {medianRoadOverlap,type RoadTopFootprint} from './medianRoadFootprint.ts';
import {roundaboutRibbonCut} from './roundaboutApproachSidewalks.ts';
import {signedPolygonArea,type XZ} from './finitePolygonDifference.ts';
import type {MedianStripSpec,RoundaboutEnvelope} from './chunkCorridorTypes.ts';

export type MedianPolygonClip=ReadonlyArray<XZ>;
/** Keep actual two-dimensional exclusion footprints instead of their
 * longitudinal projection. The latter discards otherwise usable land. */
export function planMedianPolygonClips(m:MedianStripSpec,roads:readonly RoadTopFootprint[],roundabouts:readonly RoundaboutEnvelope[]):MedianPolygonClip[]|null{
 // Use identical grade/core ownership for admission and the actual clip.
 const cores=roundabouts.filter(rb=>ownsRoundaboutCore(rb.curve)&&
  (rb.curve.measured||[m.yStart,m.yEnd].every(y=>Math.abs(y-.12-rb.ringLocalY)<=.35))&&
  !!roundaboutRibbonCut({x:m.ax,z:m.az},{x:m.bx,z:m.bz},{x:rb.info.cx,z:rb.info.cz},rb.outerRadiusM+.06+m.widthM/2));
 if(!isWideningPolygonCandidate(m)&&!hasOnlyPairedSideConflicts(m,roads)&&!(canQueryMedianPolygon(m)&&cores.length))return null;
 const len=Math.hypot(m.bx-m.ax,m.bz-m.az);
 if(len<.05)return null;
 // Untapered dividers use the same centerline normal as medianRoadOverlap.
 const dx=m.bx-m.ax,dz=m.bz-m.az,nx=m.taper?.nx??-dz/len,nz=m.taper?.nz??dx/len;
 const clips:MedianPolygonClip[]=[];let vertices=0;
 // Bound persisted topology and subsequent mesh preparation before work grows.
 const add=(polygon:MedianPolygonClip)=>{vertices+=polygon.length;clips.push(polygon);return clips.length<=96&&vertices<=2048;};
 for(const road of roads){
  // Expand only the query chart so the same actual road boundary can be
  // clipped against the final joined/rounded surface. No median expansion.
  const overlap=medianRoadOverlap(m,road,m.widthM/2+.25);
  if(!overlap)continue;
  const polygon=overlap.map(v=>({x:m.ax+dx*v.t+nx*v.l,z:m.az+dz*v.t+nz*v.l}));
  if(Math.abs(signedPolygonArea(polygon))>1e-8&&!add(polygon))return null;
 }
 for(const rb of cores){
  const radius=rb.outerRadiusM+.06;
  // Circumscribed regular polygon covers the complete measured core plus
  // the existing 6cm reserve; it cannot leave a sliver inside the ring.
  const n=Math.max(16,rb.curve!.segments),r=radius/Math.cos(Math.PI/n);
  if(n>2048-vertices)return null;
  if(!add(Array.from({length:n},(_,i)=>{const a=2*Math.PI*i/n;return {x:rb.info.cx+r*Math.cos(a),z:rb.info.cz+r*Math.sin(a)};})))return null;
 }
 return clips.length?clips:null;
}
