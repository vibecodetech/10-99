/**
 * File: src/planet/roadPathOwnership.ts — mapped path precedence over inferred sidewalks.
 * L3 pure local topology except explicit caller-owned interval mutations.
 * Depends on chunkCorridorTypes.ts, roadCrossingIntervals.ts, worldRegistryTypes.ts.
 * Consumer chunkCorridorTopology.ts; tests/path-curve-continuity.ts.
 * Public isNonVehiclePath, cutInferredSidewalkOverlaps. SI metres and normalized t.
 * Preserve explicit mapped paths and non-overlapping parallel routes; only
 * suppress inferred sidewalk intervals that intersect a nearby parallel path.
 * Explicit sidewalk tags retain precedence; no fabricated cycleway classification.
 * v0.1.57 index only physical path spans surviving vehicle/apron cuts.
 * Grid bounds limit work; no IO. Whole-width suppression may leave partial
 * uncovered sidewalk width; exact polygon union and shared grade remain open.
 * v0.1.82 require positive overlap rather than expanded proximity clearance.
 * v0.1.83 grade-separated paths cannot remove an inferred sidewalk.
 * v0.1.100 finiteBoundsIndex.ts bounds mapped path obstacle queries.
 * Widened median profiles use finite canonical sidewalk charts for path
 * overlap; nonconvex fallback uses the conservative swept lateral envelope.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.56-alpha. Candidate.
 */
import {FiniteBoundsIndex,type FiniteBounds} from './finiteBoundsIndex.ts';
import {surfaceGradesMayMeet} from './corridorGradeOverlap.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
import type {ResolvedRoadCorridor} from './chunkCorridorTypes.ts';
import {pedestrianOpenSpans,sidewalkVehicleCut} from './roadCrossingIntervals.ts';
import {createFiniteSidewalkCharts,finiteSidewalkIntersections} from './finiteSidewalkVehicleCut.ts';
import type {JunctionNodeInfo} from './chunkCorridorTypes.ts';
import type {LandingSections} from './northFrontLanding.ts';
export function isNonVehiclePath(road:NarcoRoad):boolean{
 return ['footway','path','steps','cycleway','pedestrian'].includes(road.highway);
}
type Segment={ax:number;az:number;bx:number;bz:number;len:number;halfW:number;ya:number;yb:number};
function segment(r:ResolvedRoadCorridor,i:number):Segment{
 const a=r.pts[i],b=r.pts[i+1];
 return {ax:a.e,az:a.s,bx:b.e,bz:b.s,len:Math.hypot(b.e-a.e,b.s-a.s),halfW:r.halfW,ya:a.y+r.layerY,yb:b.y+r.layerY};
}
const bounds=(s:Segment,pad:number):FiniteBounds=>({minX:Math.min(s.ax,s.bx)-pad,maxX:Math.max(s.ax,s.bx)+pad,minZ:Math.min(s.az,s.bz)-pad,maxZ:Math.max(s.az,s.bz)+pad});
export function cutInferredSidewalkOverlaps(roads:ResolvedRoadCorridor[],junctions:ReadonlyMap<string,JunctionNodeInfo>=new Map(),landings:LandingSections=new Map()):void{
 const entries:(Segment&FiniteBounds)[]=[];
 // Mapped ground paths own their own physical footprint, not vehicle pads.
 for(const r of roads){
  if(!r.isFootway||r.road.bridge||r.road.highway==='steps')continue;
  for(let i=0;i<r.pts.length-1;i++){
   const s=segment(r,i);if(s.len<.05)continue;
   // Only surviving physical path spans can displace inferred sidewalk.
   // A path clipped by a carriageway/apron must not leave a second hole.
   for(const [a,b] of pedestrianOpenSpans(r.footwayVehicleCuts?.[i]??[])){
    if((b-a)*s.len<.05)continue;
    const p={ax:s.ax+(s.bx-s.ax)*a,az:s.az+(s.bz-s.az)*a,bx:s.ax+(s.bx-s.ax)*b,bz:s.az+(s.bz-s.az)*b,len:(b-a)*s.len,halfW:s.halfW,ya:s.ya+(s.yb-s.ya)*a,yb:s.ya+(s.yb-s.ya)*b};
    entries.push({...p,...bounds(p,p.halfW)});
   }
  }
 }
 if(!entries.length)return;
 const index=new FiniteBoundsIndex(entries);
 const charts=createFiniteSidewalkCharts(roads.filter(r=>r.medianLaneProfile?.halfWidths.some(h=>Math.abs(h-r.halfW)>1e-7)),junctions,landings);
 for(const r of roads){
  if(r.isFootway||r.road.bridge||r.roundabout)continue;
  // An explicit sidewalk is independent evidence; don't silently remove it.
  if(r.road.sidewalk||r.road.sidewalkLeft||r.road.sidewalkRight)continue;
  const width=r.isMajor?1.55:1.15;
  for(let i=0;i<r.pts.length-1;i++){
   if(r.leftEdgeMode[i]!=='sidewalk'&&r.rightEdgeMode[i]!=='sidewalk')continue;
   const s=segment(r,i);if(s.len<.05)continue;
   const h0=r.medianLaneProfile?.halfWidths[i]??r.halfW,h1=r.medianLaneProfile?.halfWidths[i+1]??r.halfW;
   const widened=Math.abs(h0-r.halfW)>1e-7||Math.abs(h1-r.halfW)>1e-7;
   const chart=widened?charts.get(r.road.id)?.get(i):undefined;
   const low=Math.min(h0,h1),high=Math.max(h0,h1);
   for(const p of index.query(chart?.bounds??bounds(s,high+width+.2))){
    const dot=Math.abs(((s.bx-s.ax)*(p.bx-p.ax)+(s.bz-s.az)*(p.bz-p.az))/(s.len*p.len));
    if(dot<.85||!surfaceGradesMayMeet(s.ya,s.yb,p.ya,p.yb))continue;
    // A coincident adjacent path replaces just the inferred overlapping
    // longitudinal interval. A physically separated bike path remains intact.
    for(const side of [-1,1] as const){
     if((side<0?r.leftEdgeMode[i]:r.rightEdgeMode[i])!=='sidewalk')continue;
     // Adjacent but disjoint pedestrian surfaces must not erase one another.
     const output=side<0?r.leftSidewalkBreaks[i]:r.rightSidewalkBreaks[i];
     if(chart){
      // Existing mapped path rectangle, expressed as finite obstacle triangles
      // in the canonical sidewalk chart, with its original local grade.
      const nx=-(p.bz-p.az)/p.len*p.halfW,nz=(p.bx-p.ax)/p.len*p.halfW;
      const a={x:p.ax-nx,y:p.ya,z:p.az-nz},b={x:p.ax+nx,y:p.ya,z:p.az+nz},c={x:p.bx+nx,y:p.yb,z:p.bz+nz},d={x:p.bx-nx,y:p.yb,z:p.bz-nz};
      for(const cut of finiteSidewalkIntersections(chart,{vehicle:[[a,b,c],[a,c,d]]},side<0))output.push(cut.interval);
     }else{
      // A nonconvex chart cannot establish exact ownership. The swept lateral
      // envelope is conservative; legacy constant-width paths are unchanged.
      const cut=sidewalkVehicleCut(widened?{...s,halfW:low}:s,p,side,width+(widened?high-low:0),-.001);
      if(cut)output.push(cut);
     }
    }
   }
  }
 }
}
