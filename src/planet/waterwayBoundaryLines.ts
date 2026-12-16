/**
 * src/planet/waterwayBoundaryLines.ts — L3 diagnostic wet-edge extraction.
 * Reads channelRibbonJoins.ts and chunkCorridorTypes.ts. Consumer
 * chunkDebugOverlayBuilder.ts, tests/waterway-surface-seams.ts.
 * Owns transient line coordinates in local east/up/south metres; no geometry,
 * collision, stage inference, rendering state, IO or persistent assets.
 * Same sections as chunkChannelGeometry.ts; 0.015 m visual offset only.
 * Covered drain slabs do not own a visible water ribbon. Deterministic.
 * R247 candidate; artifacts/r247-surface-precision-audit.md, CHANGELOG.md.
 */
import {planChannelRibbonJoins,channelRibbonSection} from './channelRibbonJoins.ts';
import type {ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
export function waterwayBoundaryLines(segments:readonly ResolvedWaterwaySegment[],ownsWaterway:(id:string)=>boolean=()=>true):number[]{
 const joins=planChannelRibbonJoins(segments),lines:number[]=[];
 for(const s of segments){
  if(!ownsWaterway(s.waterwayId)||(s.kind==='drain'&&s.drainCover))continue;
  const a=channelRibbonSection(s,joins.get(s),false),b=channelRibbonSection(s,joins.get(s),true);
  // Both actual rendered longitudinal wet edges, no invented transverse cap.
  for(const side of [-1,1])lines.push(s.a.e+side*a.x,a.y+.015,s.a.s+side*a.z,
   s.b.e+side*b.x,b.y+.015,s.b.s+side*b.z);
 }
 if(!lines.every(Number.isFinite))throw RangeError('Invalid diagnostic wet edge');
 return lines;
}
