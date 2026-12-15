/**
 * src/planet/canalBridgeSupports.ts — provisional L3 straight canal abutments.
 * planCanalBridgeSupports consumes ./chunkCorridorTypes.ts, ./chunkBridgeProfile.ts
 * and ./shortBridgeSupportPlan.ts contracts. Called by ./chunkBridgeBuilder.ts.
 * Local east/south metres, stations along deck. No IO, mesh or collision writes.
 * Deterministic per build. Decline severe skew, curved, ambiguous or long crossings.
 * No structural survey. tests/canal-bank-seams.ts, r233-audit.md, CHANGELOG.md.
 * Implemented R233. Existing short-span and reviewed designs retain priority.
 */
import type {ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
import type {SpanPoint} from './chunkBridgeProfile.ts';
import type {ShortBridgeSupportPlan} from './shortBridgeSupportPlan.ts';

export function planCanalBridgeSupports(points:readonly Pick<SpanPoint,'e'|'s'>[],width:number,
 channels?:readonly ResolvedWaterwaySegment[]):ShortBridgeSupportPlan|null{
 if(points.length!==2||!channels)return null;
 const [a,b]=points,length=Math.hypot(b.e-a.e,b.s-a.s);
 if(!Number.isFinite(length)||!Number.isFinite(width)||width<=0)throw RangeError('Invalid canal bridge geometry');
 // The short-span planner owns up to six metres. Limit extension to one
 // short unreviewed crossing, with no assumptions about long bridge piers.
 if(length<=6||length>12)return null;
 const depthM=Math.min(.8,length*.1);
 let found=false;
 let seatWidth=width;
 for(const w of channels){
  const side=(p:typeof a)=>(p.e-w.a.e)*w.nx+(p.s-w.a.s)*w.nz;
  const u=side(a),v=side(b);
  if(u*v>=0)continue;
  const t=u/(u-v);
  const along=(a.e+(b.e-a.e)*t-w.a.e)*w.ux+(a.s+(b.s-a.s)*t-w.a.s)*w.uz;
  if(along<0||along>w.len)continue;
  // Match the offline transverse span criterion and require a centre in the middle
  // half of the span. Retain separate river/culvert designs.
  const normal=Math.abs(u-v)/length;
  if(found||w.kind!=='canal'||w.drainCover||t<.25||t>.75||normal<.7)return null;
  // Skewed full-width seats can intrude across the channel centre even
  // when their stations are correct. Project all four corners. Leave the
  // inner quarter of each bank offset free and reject impractical bearings.
  const tangent=Math.abs((b.e-a.e)*w.ux+(b.s-a.s)*w.uz)/length;
  const nearer=Math.min(Math.abs(u),Math.abs(v));
  const room=.75*nearer-depthM*normal;
  if(room<=0)return null;
  if(tangent>1e-8)seatWidth=Math.min(width,2*room/tangent);
  if(seatWidth<width/2)return null;
  found=true;
 }
 if(!found)return null;
 // Place provisional seats inside the ends of the deck. Leave at least
 // 80% of the run open and avoid invented centre columns in the channel.
 return {abutments:[depthM/2,length-depthM/2].map(stationM=>({stationM,depthM,widthM:seatWidth})),
  clearOpeningM:length-2*depthM};
}
