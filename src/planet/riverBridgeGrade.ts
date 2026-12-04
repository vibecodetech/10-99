/**
 * File: src/planet/riverBridgeGrade.ts — source-backed elevated river bridge grade.
 * Purpose: distinguish finite mapped inland river crossings from highway overpasses
 * and evaluate one provisional endpoint-constrained profile for both travel modes.
 * Responsibilities: classify a transverse, finite surface river crossing; compute
 * continuous deck datum for the existing bridge emitter. No mesh, supports, source
 * edits, surveyed deck height, structural type, or river-stage inference.
 * Layer: L3 derived construction; reads caller-owned topology/points; applies deck
 * heights only to caller-owned SpanPoints. Depends on chunkCorridorTypes.ts,
 * channelCrossingSpan.ts, chunkBridgeProfile.ts and chunkBridgeBuilder.ts (types),
 * worldRegistryTypes.ts. Consumer: chunkBridgeBuilder.ts; pedestrian emitter
 * consumes prepared points. Public: findElevatedRiverCrossing, applyRiverBridgeGrade.
 * Units: local east/south metres, geographic degrees, existing game vertical datum.
 * Determinism: finite immutable source geometry, exact endpoint constraints, no IO.
 * Contract: never classify a nearby/tangent channel as crossing; use resolved
 * elevated river stage as evidence of the crossing, NOT as surveyed elevation.
 * Limitations: coarse DEM/abutments, no independent flood-clearance guarantee;
 * the retained bounded generic crown is provisional, not a measured profile.
 * Existing coastal profiles remain untouched. Tests: tests/inland-bridge-grade.ts;
 * knowledge world-reconstruction.md, R45 Master Register, CHANGELOG.md.
 * R46: strict finite centerline intersection, no padded extrapolation.
 * Tests: tests/bridge-profile-range.ts. Status: local candidate; pinned build and gameplay not verified.
 */
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
import {quantizeCoordKey,type ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
import {clipRoadToChannel} from './channelCrossingSpan.ts';
import type {SpanPoint} from './chunkBridgeProfile.ts';
import type {BridgeBuildContext} from './chunkBridgeBuilder.ts';

export const RIVER_BRIDGE_GRADE_SPAN_M=6;
export type RiverCrossing=Readonly<{waterwayId:string;stageAsl:number}>;

/** The mapped centerline must genuinely cross a finite elevated river segment.
 * Require opposite-side source endpoints, preserving split road nodes while
 * rejecting a parallel bank road and a bridge terminating at the river axis. */
export function findElevatedRiverCrossing(road:NarcoRoad,ctx:Pick<BridgeBuildContext,'toLocal'|'waterwaySegments'>):RiverCrossing|null{
 if(!road.bridge||road.coords.length<2||!ctx.waterwaySegments?.length)return null;
 const rivers=ctx.waterwaySegments.filter(w=>w.kind==='river'&&w.inlandRiver!==undefined);
 if(!rivers.length)return null;
 const pts=road.coords.map(([la,lo])=>ctx.toLocal(la,lo));
 const first=pts[0],last=pts[pts.length-1];
 let result:RiverCrossing|null=null;
 for(const w of rivers){
  // Opposite sides of this actual finite channel chart, not sea-level height.
  const side=(p:{east:number;south:number})=>(p.east-w.a.e)*w.nx+(p.south-w.a.s)*w.nz;
  const aSide=side(first),bSide=side(last);
  if(!Number.isFinite(aSide)||!Number.isFinite(bSide)||aSide*bSide>=0)continue;
  for(let i=1;i<pts.length;i++){
   const a=pts[i-1],b=pts[i];
   if(!clipRoadToChannel(a.east,a.south,b.east,b.south,w))continue;
   // The shared junction intersection intentionally tolerates 5% extension.
   // That is not proof of a finite river-axis crossing. Solve the actual
   // two segment parameters here; permit only numerical endpoint tolerance.
   const rx=b.east-a.east,rz=b.south-a.south,sx=w.b.e-w.a.e,sz=w.b.s-w.a.s;
   const den=rx*sz-rz*sx;
   if(!Number.isFinite(den)||Math.abs(den)<=1e-12*Math.hypot(rx,rz)*Math.hypot(sx,sz))continue;
   const qx=w.a.e-a.east,qz=w.a.s-a.south,u=(qx*sz-qz*sx)/den,v=(qx*rz-qz*rx)/den;
   if(!Number.isFinite(u)||!Number.isFinite(v)||u< -1e-9||u>1+1e-9||v< -1e-9||v>1+1e-9)continue;
   const stage=w.inlandRiver!.startAsl+(w.inlandRiver!.endAsl-w.inlandRiver!.startAsl)*Math.max(0,Math.min(1,v));
   if(!Number.isFinite(stage))throw RangeError('Nonfinite mapped river stage: '+w.waterwayId);
   // Select a stable diagnostic record if more than one river segment crosses.
   // Stage is not used to impose deck height, so multiple intersections cannot
   // introduce a discontinuity or depend on source registration order.
   if(!result||w.waterwayId<result.waterwayId||w.waterwayId===result.waterwayId&&stage<result.stageAsl)
    result={waterwayId:w.waterwayId,stageAsl:stage};
  }
 }
 return result;
}

/** Use the original connected abutments, not terrain sampled under the span.
 * Retain the legacy non-coastal generic crown allowance (<=1m) as an explicit
 * provisional rise above the chord. In particular, do not add the highway
 * overpass clearance to a river footbridge. Exact surveyed profiles remain
 * separate evidence work, and the current DEM may not resolve river banks. */
export function applyRiverBridgeGrade(pts:SpanPoint[],totalLen:number,abutments:ReadonlyMap<string,number>|undefined):void{
 if(pts.length<2||!Number.isFinite(totalLen)||totalLen<=0)throw RangeError('Invalid river bridge span');
 const a=pts[0],b=pts[pts.length-1];
 const datum=(p:SpanPoint)=>abutments?.get(quantizeCoordKey(p.lat,p.lon))??p.rawGroundAsl+.18;
 const start=datum(a),end=datum(b),rise=Math.min(1,Math.max(.35,totalLen*.018));
 if(!Number.isFinite(start)||!Number.isFinite(end))throw RangeError('Invalid river bridge abutment datum');
 for(const p of pts){
  // Evaluate the same analytic chord/crown at every emitted station; endpoints
  // preserve connected elevation exactly rather than relying on sin(pi) rounding.
  const t=Math.max(0,Math.min(1,p.arcM/totalLen));
  p.deckAsl=t===0?start:t===1?end:start+(end-start)*t+rise*Math.sin(Math.PI*t);
  p.deckY=p.deckAsl-p.curveDrop;
 }
}
