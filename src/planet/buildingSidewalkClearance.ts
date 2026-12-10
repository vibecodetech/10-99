/**
 * File: src/planet/buildingSidewalkClearance.ts — inferred pedestrian source conflicts.
 * L3 topology; caller owns finite break arrays; returns diagnostic intervals.
 * Depends on roadBuildingWidthFit.ts (query), roadBoundaryPlan.ts,
 * roadCrossingIntervals.ts, chunkCorridorTypes.ts, northFrontLanding.ts,
 * albertStreetEvidence.ts. Consumer chunkCorridorTopology.ts.
 * Public cutBuildingSidewalkConflicts. East/south metres, normalized stations.
 * Uses the same actual mitered inner/outer sidewalk edges as the emitter;
 * remove only inferred intersecting intervals, not mapped/tagged paths or
 * measured/bridge/culvert landings. Bounded recursive subdivision, conservative
 * full-width cut at <=0.25m or depth 5; no new path, survey or source changes.
 * Mesh/collision and drain-cover policies consume the same break arrays.
 * Exact vehicle polygon candidates are checked before potential partial
 * restoration; unrelated building cuts retain independent interval identity.
 * Tests building-corridor-clearance.ts; knowledge recording-audit-register.md;
 * CHANGELOG v0.1.100-alpha candidate.
 */
import type {BuildingConflictQuery} from './roadBuildingWidthFit.ts';
import {createRoadBoundaryPlan} from './roadBoundaryPlan.ts';
import {pedestrianOpenSpans} from './roadCrossingIntervals.ts';
import type {ResolvedRoadCorridor,JunctionNodeInfo} from './chunkCorridorTypes.ts';
import {NORTH_FRONT_BEFORE,NORTH_FRONT_AFTER,type LandingSections} from './northFrontLanding.ts';
import {isAlbertContinuousApron} from '../world/albertStreetEvidence.ts';
export type BuildingSidewalkCut={roadId:string;segment:number;left:boolean;lo:number;hi:number};
type P={e:number;s:number};
const mix=(a:P,b:P,t:number):P=>({e:a.e+(b.e-a.e)*t,s:a.s+(b.s-a.s)*t});
export function cutBuildingSidewalkConflicts(roads:readonly ResolvedRoadCorridor[],
 junctions:ReadonlyMap<string,JunctionNodeInfo>,landings:LandingSections,conflicts:BuildingConflictQuery):BuildingSidewalkCut[]{
 const results:BuildingSidewalkCut[]=[];
 for(const r of roads){
  if(r.isFootway||r.roundabout||r.road.bridge||r.road.sidewalk||r.road.sidewalkLeft||r.road.sidewalkRight||
   isAlbertContinuousApron(r.road)||[NORTH_FRONT_BEFORE,NORTH_FRONT_AFTER].includes(r.road.id))continue;
  const sections=createRoadBoundaryPlan(r,junctions,landings).sections,width=r.isMajor?1.55:1.15;
  for(let i=0;i+1<r.pts.length;i++){
   if(r.segIsCulvert[i]||r.pts[i].overCanal||r.pts[i+1].overCanal||
    (r.segInRoundaboutZone[i]&&!r.roundaboutSidewalkIntervals?.[i]))continue;
   const len=Math.hypot(r.pts[i+1].e-r.pts[i].e,r.pts[i+1].s-r.pts[i].s);
   if(len<.05)continue;
   for(const left of [true,false]){
    if((left?r.leftEdgeMode[i]:r.rightEdgeMode[i])!=='sidewalk')continue;
    const side=left?-1:1,breaks=(left?r.leftSidewalkBreaks:r.rightSidewalkBreaks)[i];
    const edge=(j:number,offset:number):P=>{const s=sections[j],w=(s.halfW??r.halfW)+offset;return {e:r.pts[j].e+side*s.nx*s.scale*w,s:r.pts[j].s+side*s.nz*s.scale*w};};
    const a=edge(i,0),b=edge(i+1,0),c=edge(i,width),d=edge(i+1,width);
    // Only already open intervals need additional tests. Query the complete
    // finite quad, then bisect conflicts to bound unnecessary removed area.
    // Exact vehicle cuts may be partially restored by the polygon emitter.
    // Check their whole candidate station range too; a building veto stays
    // a separate full-width cut and cannot be reclaimed by that emitter.
    const exact=new Set((left?r.leftSidewalkPolygons:r.rightSidewalkPolygons)?.[i]?.map(c=>c.interval)??[]);
    const pending=pedestrianOpenSpans(breaks.filter(c=>!exact.has(c))).map(([lo,hi])=>({lo,hi,depth:0}));
    for(let n=0;n<pending.length;n++){
     const {lo,hi,depth}=pending[n];
     if(!conflicts([mix(a,b,lo),mix(a,b,hi),mix(c,d,hi),mix(c,d,lo)],''))continue;
     if(depth<5&&(hi-lo)*len>.25){const mid=(lo+hi)/2;pending.push({lo,hi:mid,depth:depth+1},{lo:mid,hi,depth:depth+1});continue;}
     breaks.push([lo,hi]);results.push({roadId:r.road.id,segment:i,left,lo,hi});
    }
   }
  }
 }
 return results;
}
