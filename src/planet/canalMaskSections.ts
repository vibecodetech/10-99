/**
 * src/planet/canalMaskSections.ts — L3 terrain cutout polygon generation.
 * canalMaskSections reads ./chunkCorridorTypes.ts and ./localTerrainFrame.ts,
 * ./channelRibbonJoins.ts, ./canalMaskFootprint.ts, ./channelRoadClearance.ts
 * and ./channelBankSections.ts. Consumed by ./localCanalMask.ts at rebuild.
 * Transient local east/south metres from WGS84. Pure, deterministic. No
 * width edits or island fill. Invalid dimensions throw. Tiny runs are skipped.
 * Approximate tangent rotation. No guarantee below raster resolution.
 * R233 implemented. tests/canal-bank-seams.ts, r233-audit.md, CHANGELOG.md.
 */
import type {ResolvedWaterwaySegment as Segment} from './chunkCorridorTypes.ts';
import type {LocalTerrainFrame} from './localTerrainFrame.ts';
import {planChannelRibbonJoins} from './channelRibbonJoins.ts';
import {bankSpans,planBankSections,bankSection} from './channelBankSections.ts';
import {bankWallWidth} from './channelRoadClearance.ts';
import {canalMaskFootprint} from './canalMaskFootprint.ts';

type Point=readonly [number,number];
export function* canalMaskSections(segments:readonly Segment[],frame:LocalTerrainFrame):Generator<readonly Point[]>{
 const joins=planChannelRibbonJoins(segments),banks=planBankSections(segments,joins);
 const a={x:0,y:0,z:0},b={x:0,y:0,z:0};
 for(const s of segments){
  // Project centres exactly. Rotate offset vectors from the segment chart
  // into the patch basis so a corner retains its longitudinal displacement.
  frame.point(s.a.lat,s.a.lon,0,a);
  frame.point(s.b.lat,s.b.lon,0,b);
  const base=canalMaskFootprint(a.x,a.z,b.x,b.z,s.halfW);
  if(!base)continue;
  const length=Math.hypot(b.x-a.x,b.z-a.z);
  const ux=(b.x-a.x)/length,uz=(b.z-a.z)/length;
  const cos=ux*s.ux+uz*s.uz,sin=uz*s.ux-ux*s.uz;
  const project=(t:number,x:number,z:number):Point=>[
   a.x+(b.x-a.x)*t+cos*x-sin*z,a.z+(b.z-a.z)*t+sin*x+cos*z];
  const join=joins.get(s);
  // At a cut use only the actual wet ribbon. Preserve square terminal ends.
  if(!join)yield base;
  else{
   const edge=(t:number,side:number):Point=>{
    const offset=t===0?join.start:join.end;
    return project(t,side*(offset?.x??s.nx*s.halfW),side*(offset?.z??s.nz*s.halfW));
   };
   yield [edge(0,-1),edge(0,1),edge(1,1),edge(1,-1)];
  }
  if(s.kind!=='canal')continue;
  // Centre the raster boundary inside solid concrete. A 48 cm wall hides
  // the 21.41 cm maximum centre-to-corner error of a 620 m / 2048 texel.
  // Overlap the wet quad to avoid antialiasing cracks at shared edges.
  const width=bankWallWidth(s);
  for(const side of [-1,1]){
   const point=(t:number,d:number)=>{
    const n=bankSection(s,banks.get(s),t).normal;
    return project(t,side*n.x*d,side*n.z*d);
   };
   for(const [l,r] of bankSpans(s,side)){
    const inner=s.halfW-width,outer=s.halfW+.45*width;
    yield [point(l,inner),point(l,outer),point(r,outer),point(r,inner)];
   }
  }
 }
}
