/**
 * R248 projects wet and retained corners through the original chunk metric at reference height; legacy synthetic no-metric fixtures retain their former chart.
 * R247 same-way identity accompanies finite grade rings to prevent adjacent-segment exterior excavation at retained contacts.
 * R246 retainedBankTerrain.ts derives a separate finite land-contact ring from actual surviving wall spans; ocean raster unchanged. See r246-bank-contact-audit.md.
 * R242 carries finite wet stage/depth separately from dry wall grade. Mask is for ocean ownership, not terrain deletion. See r242-terrain-integrity-audit.md.
 * R241 includes constructed tidal river wall coverage, not elevated natural rivers. Resident admission: chunkGpuCandidate.ts. See r241-waterway-junction-audit.md.
 * src/planet/canalMaskSections.ts — L3 terrain cutout polygon generation.
 * canalMaskSections reads ./chunkCorridorTypes.ts and ./localTerrainFrame.ts,
 * ./channelRibbonJoins.ts, ./canalMaskFootprint.ts, ./channelRoadClearance.ts
 * and ./channelBankSections.ts. Consumed by ./localCanalMask.ts at rebuild.
 * Transient local east/south metres from WGS84. Pure, deterministic. No
 * width edits or island fill. Invalid dimensions throw. Tiny runs are skipped.
 * Approximate tangent rotation. No guarantee below raster resolution.
 * R235 adds canalGradeSections for localCanalMask.ts; identical finite polygons
 * carry constructed bank elevations. R236 marks open wall sections for the
 * compact dry transition; wet ribbon/crossing openings remain distinct.
 * R233 geometry retained. See r235-audit.md, r236-audit.md,
 * tests/canal-bank-seams.ts and CHANGELOG.md. Implemented.
 * R237 integration and dependencies in artifacts/r237-audit.md and CHANGELOG.md.
 */
import type {CanalGradeSection} from './canalTerrainGrade.ts';
import type {ResolvedWaterwaySegment as Segment} from './chunkCorridorTypes.ts';
import type {LocalTerrainFrame} from './localTerrainFrame.ts';
import {planChannelRibbonJoins} from './channelRibbonJoins.ts';
import {bankSpans,planBankSections,bankSection} from './channelBankSections.ts';
import {bankWallWidth} from './channelRoadClearance.ts';
import {channelBedAsl,channelWaterAsl} from '../world/channelTerrainProfile.ts';
import {retainedBankReach} from './retainedBankTerrain.ts';
import {canalMaskFootprint} from './canalMaskFootprint.ts';

type Point=readonly [number,number];
/** The exact same finite polygons carry their source-relative wall grade. */
export function* canalGradeSections(segments:readonly Segment[],frame:LocalTerrainFrame):Generator<CanalGradeSection>{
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
  // Real segments carry the same inverse angular metric as the mesh writer.
  // Project the exact offset corner at reference height instead of rotating
  // an approximate metre vector. Older synthetic fixtures retain their chart.
  const metric=s.constructionMetric,corner={x:0,y:0,z:0};
  if(metric&&(![metric.metersPerLat,metric.metersPerLon].every(Number.isFinite)||metric.metersPerLat<=0||metric.metersPerLon<=0))throw RangeError('Invalid channel construction metric');
  const project=(t:number,x:number,z:number):Point=>{
   if(metric){
    frame.point(s.a.lat+(s.b.lat-s.a.lat)*t-z/metric.metersPerLat,
     s.a.lon+(s.b.lon-s.a.lon)*t+x/metric.metersPerLon,0,corner);
    return [corner.x,corner.z];
   }
   return [a.x+(b.x-a.x)*t+cos*x-sin*z,a.z+(b.z-a.z)*t+sin*x+cos*z];
  };
  // Copy coordinates: a/b are reused projection scratch, never retained references.
  const bed={startStage:s.inlandRiver?.startAsl??s.waterY+s.curveDrop,
   endStage:s.inlandRiver?.endAsl??s.waterY+s.curveDrop,depth:channelWaterAsl(s.kind)-channelBedAsl(s.kind)};
  const section=(ring:readonly Point[],bank?:true):CanalGradeSection=>({ring,ax:a.x,az:a.z,bx:b.x,bz:b.z,waterwayId:s.waterwayId,...(bank?{bank}:{bed}),
   startTopAsl:s.bankProfile?.startTopAsl??s.bankTopAsl,endTopAsl:s.bankProfile?.endTopAsl??s.bankTopAsl});
  const join=joins.get(s);
  // At a cut use only the actual wet ribbon. Preserve square terminal ends.
  if(!join&&!metric)yield section(base);
  else{
   const edge=(t:number,side:number):Point=>{
    const offset=t===0?join?.start:join?.end;
    return project(t,side*(offset?.x??s.nx*s.halfW),side*(offset?.z??s.nz*s.halfW));
   };
   yield section([edge(0,-1),edge(0,1),edge(1,1),edge(1,-1)]);
  }
  if(s.kind!=='canal'&&(s.kind!=='river'||s.inlandRiver))continue;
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
    // Only open-span wall polygons may constrain exterior dry land.
    // The ocean raster retains its historical ring. Terrain grade ownership
    // separately reaches the actual outer wall face and the existing fade.
    // Both rings use the renderer's finite open spans and miter plan.
    const contactOuter=s.halfW+retainedBankReach(width);
    yield {...section([point(l,inner),point(l,outer),point(r,outer),point(r,inner)],true),
      retained:{owner:bed,ring:[point(l,s.halfW),point(l,contactOuter),point(r,contactOuter),point(r,s.halfW)]}};
   }
  }
 }
}

/** Compatibility projection; mask and grade field share polygon generation. */
export function* canalMaskSections(segments:readonly Segment[],frame:LocalTerrainFrame):Generator<readonly Point[]>{
 for(const section of canalGradeSections(segments,frame))yield section.ring;
}
