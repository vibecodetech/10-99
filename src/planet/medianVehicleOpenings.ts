/**
 * File: src/planet/medianVehicleOpenings.ts — finite median/vehicle crossing cuts.
 * L3 topology; no meshes, terrain alteration, fabricated roads or persistence.
 * Depends on chunkCorridorTypes.ts, roadCrossingIntervals.ts, medianRoadFootprint.ts,
 * medianTaperProfile.ts, medianSpanLengthPolicy.ts.
 * v0.1.82 complete measured circular core exclusion via roundaboutApproachSidewalks.ts.
 * v0.1.83 road footprint context carries measured core residual geometry.
 * v0.1.88 medianPairedEdgeFit.ts fits small defining-road side overlaps before
 * full-width cuts; all remaining road and ring conflicts retain precedence.
 * v0.1.89 broad-phase set contains only AABB-qualified footprints.
 * v0.1.90 medianPolygonPlan.ts preserves 2D residuals for corroborated
 * widening profiles with production context; legacy intervals otherwise.
 * v0.1.92 align polygon broad-phase with expanded obstacle query chart;
 * bounded plan overflow uses the existing conservative interval path.
 * v0.1.96 roundaboutCurvePlan.ts shares finite source-closed core cuts
 * with approach pavements and pedestrian intervals; grade guard for inferred cores.
 * v0.1.94 medianPolygonEligibility.ts admits unresolved ordinary paired
 * side conflicts after bounded fit; unrelated/center/transverse cuts retained.
 * v0.1.98 ordinary provenanced core approaches use exact residual polygons;
 * cut tiny source subdivisions cannot acquire fabricated join provenance.
 * Consumer chunkCorridorTopology.ts; tests civil-corridor-integration.ts.
 * Public cutMedianVehicleOpenings; local metres, WGS84 endpoints, ASL.
 * Preserve original median grade and width on remaining spans; remove sections
 * across finite grade-compatible vehicle top triangles, including parallel
 * and same-owner conflict. Maximum width is broad-phase only. Exact visual/physical
 * top follows downstream emitter. No guarantee of surveyed island geometry.
 * Deterministic spatial grid, no IO. Knowledge recording-audit-register.md;
 * v0.1.63 retain source station identity only at unchanged endpoints.
 * v0.1.67 medianSpanLengthPolicy.ts retains source-provenanced short candidates;
 * v0.1.68 medianTaperProfile.ts preserves clipped endpoint widths and original lateral frame.
 * v0.1.80 median-road-footprints.ts covers AUD-05/09/12. Tests short-median-continuity.ts,
 * narrow-median-taper.ts; CHANGELOG v0.1.80-alpha. Candidate.
 */
import {ownsRoundaboutCore} from './roundaboutCurvePlan.ts';
import {canQueryMedianPolygon,isWideningPolygonCandidate} from './medianPolygonEligibility.ts';
import {planMedianPolygonClips} from './medianPolygonPlan.ts';
import {fitPairedMedianEdges} from './medianPairedEdgeFit.ts';
import {roundaboutRibbonCut} from './roundaboutApproachSidewalks.ts';
import type {MedianStripSpec,ResolvedRoadCorridor,RoundaboutEnvelope} from './chunkCorridorTypes.ts';
import {sliceMedianTaper} from './medianTaperProfile.ts';
import {canRetainMedianCandidate} from './medianSpanLengthPolicy.ts';
import {pedestrianOpenSpans} from './roadCrossingIntervals.ts';
import {roadTopFootprints,medianRoadCut,type RoadTopFootprint,type FootprintContext} from './medianRoadFootprint.ts';
const CELL=24;
export function cutMedianVehicleOpenings(medians:readonly MedianStripSpec[],roads:readonly ResolvedRoadCorridor[],context?:FootprintContext,roundabouts:readonly RoundaboutEnvelope[]=[]):MedianStripSpec[]{
 if(!medians.length)return [];
 const grid=new Map<string,RoadTopFootprint[]>();
 // Index the finite rendered road triangles with transverse clearance bounds.
 // Owner identity and direction cannot exempt an overlapping vehicle surface.
 for(const r of roads)for(const s of roadTopFootprints(r,context)){
  const pad=.2;
  for(let x=Math.floor((s.minX-pad)/CELL);x<=Math.floor((s.maxX+pad)/CELL);x++)
  for(let z=Math.floor((s.minZ-pad)/CELL);z<=Math.floor((s.maxZ+pad)/CELL);z++){
   const key=x+'_'+z,list=grid.get(key)??[];list.push(s);grid.set(key,list);
  }
 }
 const result:MedianStripSpec[]=[];
 for(const original of medians){
  let m=original;
  const len=Math.hypot(m.bx-m.ax,m.bz-m.az);
  if(len<.05)continue;
  // The polygon query reaches beyond the original envelope to cover the
  // final rotated shared section. Include those road triangles in the index query.
  const widening=isWideningPolygonCandidate(m);
  const complex=Boolean(context?.metric&&canQueryMedianPolygon(m));
  // Bound both chart margins, including 0.2m transverse road reserve.
  const pad=complex?1.5*m.widthM+.7:m.widthM/2+.2,seen=new Set<RoadTopFootprint>(),cuts:[number,number][]=[];
  // Collect original broad-phase candidates once. The fitted shape is a
  // subset, so the same candidates remain sufficient for exact rechecking.
  for(let x=Math.floor((Math.min(m.ax,m.bx)-pad)/CELL);x<=Math.floor((Math.max(m.ax,m.bx)+pad)/CELL);x++)
  for(let z=Math.floor((Math.min(m.az,m.bz)-pad)/CELL);z<=Math.floor((Math.max(m.az,m.bz)+pad)/CELL);z++)
  for(const s of grid.get(x+'_'+z)??[]){
   if(seen.has(s))continue;
   if(s.maxX<Math.min(m.ax,m.bx)-pad||s.minX>Math.max(m.ax,m.bx)+pad||
      s.maxZ<Math.min(m.az,m.bz)-pad||s.minZ>Math.max(m.az,m.bz)+pad)continue;
   seen.add(s);
  }
  // Complex widening dividers retain actual polygon conflicts, not their
  // entire longitudinal projections. The final emitter subtracts the same
  // polygons from its visual and physical top, including real openings.
  const candidates=[...seen];
  // Preserve the inexpensive ordinary fit. Use 2D subtraction only for
  // unresolved, provenanced ordinary side conflicts or widening profiles.
  if(!widening)m=fitPairedMedianEdges(original,candidates,context?.metric);
  const polygonClips=complex?planMedianPolygonClips(m,candidates,roundabouts):null;
  if(polygonClips){result.push({...m,polygonClips});continue;}
  if(widening)m=fitPairedMedianEdges(original,candidates,context?.metric);
  // Preserve the ORIGINAL conservative measured core exclusion even if a
  // lateral edge was fitted; fitting must not introduce new core occupancy.
  for(const rb of roundabouts){
   if(!ownsRoundaboutCore(rb.curve))continue;
   if(!rb.curve.measured&&[original.yStart,original.yEnd].some(y=>Math.abs(y-.12-rb.ringLocalY)>.35))continue;
   const cut=roundaboutRibbonCut({x:original.ax,z:original.az},{x:original.bx,z:original.bz},{x:rb.info.cx,z:rb.info.cz},rb.outerRadiusM+original.widthM/2+.06);
   if(cut)cuts.push(cut);
  }
  for(const s of seen){const cut=medianRoadCut(m,s);if(cut)cuts.push(cut);}
  if(!cuts.length){result.push(m);continue;}
  // Both concrete and grass emitters consume these same cut spans; retain the
  // original longitudinal elevations, no unsupported phantom median collider.
  const at=(a:number,b:number,t:number)=>a+(b-a)*t;
  for(const [a,b] of pedestrianOpenSpans(cuts)){
   // Only surviving source endpoints qualify short remnants for the join pass.
   if(!canRetainMedianCandidate((b-a)*len,Boolean((a===0&&m.startStation)||(b===1&&m.endStation)),Boolean(m.tinyContinuity&&a===0&&b===1)))continue;
   result.push({...m,...sliceMedianTaper(m,a,b),startStation:a===0?m.startStation:undefined,endStation:b===1?m.endStation:undefined,ax:at(m.ax,m.bx,a),az:at(m.az,m.bz,a),bx:at(m.ax,m.bx,b),bz:at(m.az,m.bz,b),
    lat1:at(m.lat1,m.lat2,a),lon1:at(m.lon1,m.lon2,a),lat2:at(m.lat1,m.lat2,b),lon2:at(m.lon1,m.lon2,b),
    yStart:at(m.yStart,m.yEnd,a),yEnd:at(m.yStart,m.yEnd,b),aslStart:at(m.aslStart,m.aslEnd,a),aslEnd:at(m.aslStart,m.aslEnd,b)});
  }
 }
 return result;
}
