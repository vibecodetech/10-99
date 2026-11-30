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
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.56-alpha. Candidate.
 */
import {surfaceGradesMayMeet} from './corridorGradeOverlap.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
import type {ResolvedRoadCorridor} from './chunkCorridorTypes.ts';
import {pedestrianOpenSpans,sidewalkVehicleCut} from './roadCrossingIntervals.ts';
export function isNonVehiclePath(road:NarcoRoad):boolean{
 return ['footway','path','steps','cycleway','pedestrian'].includes(road.highway);
}
type Segment={ax:number;az:number;bx:number;bz:number;len:number;halfW:number;ya:number;yb:number};
function segment(r:ResolvedRoadCorridor,i:number):Segment{
 const a=r.pts[i],b=r.pts[i+1];
 return {ax:a.e,az:a.s,bx:b.e,bz:b.s,len:Math.hypot(b.e-a.e,b.s-a.s),halfW:r.halfW,ya:a.y+r.layerY,yb:b.y+r.layerY};
}
const CELL=24;
function cells(s:Segment,pad:number):string[]{
 const out:string[]=[];
 for(let x=Math.floor((Math.min(s.ax,s.bx)-pad)/CELL);x<=Math.floor((Math.max(s.ax,s.bx)+pad)/CELL);x++)
 for(let z=Math.floor((Math.min(s.az,s.bz)-pad)/CELL);z<=Math.floor((Math.max(s.az,s.bz)+pad)/CELL);z++)out.push(x+'_'+z);
 return out;
}
export function cutInferredSidewalkOverlaps(roads:ResolvedRoadCorridor[]):void{
 const grid=new Map<string,Segment[]>();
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
    for(const k of cells(p,p.halfW)){const bucket=grid.get(k)??[];bucket.push(p);grid.set(k,bucket);}
   }
  }
 }
 if(!grid.size)return;
 for(const r of roads){
  if(r.isFootway||r.road.bridge||r.roundabout)continue;
  // An explicit sidewalk is independent evidence; don't silently remove it.
  if(r.road.sidewalk||r.road.sidewalkLeft||r.road.sidewalkRight)continue;
  const width=r.isMajor?1.55:1.15;
  for(let i=0;i<r.pts.length-1;i++){
   if(r.leftEdgeMode[i]!=='sidewalk'&&r.rightEdgeMode[i]!=='sidewalk')continue;
   const s=segment(r,i);if(s.len<.05)continue;
   const seen=new Set<Segment>();
   for(const k of cells(s,s.halfW+width+.2))for(const p of grid.get(k)??[]){
    if(seen.has(p))continue;seen.add(p);
    const dot=Math.abs(((s.bx-s.ax)*(p.bx-p.ax)+(s.bz-s.az)*(p.bz-p.az))/(s.len*p.len));
    if(dot<.85||!surfaceGradesMayMeet(s.ya,s.yb,p.ya,p.yb))continue;
    // A coincident adjacent path replaces just the inferred overlapping
    // longitudinal interval. A physically separated bike path remains intact.
    for(const side of [-1,1] as const){
     if((side<0?r.leftEdgeMode[i]:r.rightEdgeMode[i])!=='sidewalk')continue;
     // Adjacent but disjoint pedestrian surfaces must not erase one another.
     const cut=sidewalkVehicleCut(s,p,side,width,-.001);
     if(cut)(side<0?r.leftSidewalkBreaks[i]:r.rightSidewalkBreaks[i]).push(cut);
    }
   }
  }
 }
}
