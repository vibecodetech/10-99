/**
 * File: src/planet/inferredSidewalkFragments.ts — finite inferred-sidewalk connectivity.
 * L3 topology; owns temporary component lists and path protection index. Mutates
 * only caller-owned normalized sidewalk breaks; returns removal diagnostics.
 * Depends on chunkCorridorTypes.ts, roadCrossingIntervals.ts, roadMiterSection.ts,
 * corridorObstacleIndex.ts, northFrontLanding.ts, albertStreetEvidence.ts.
 * Consumer chunkCorridorTopology.ts, tests/inferred-sidewalk-fragments.ts.
 * Public pruneIsolatedInferredSidewalks and InferredSidewalkRemoval. Local east/
 * south metres; normalized segment t. No source edits, new mesh, IO or terrain fill.
 * Contract: remove only short internally disconnected inferred components,
 * not numerical subdivisions, mapped paths, tagged sidewalks, potential
 * junction connections, bridge/landing/apron, culvert or closed-way geometry.
 * Shared break arrays suppress both rendered and support surfaces and inform
 * downstream drainage. 8m is a provisional review limit, not a survey or
 * universal definition of a pedestrian refuge. Path bounding boxes are a
 * deliberately conservative protection (including unknown vertical relation).
 * Deterministic linear same-way scan with spatial path queries; no global
 * network connectivity, no guarantee against every disconnected real sidewalk.
 * Knowledge core-dependencies.md/recording-audit-register.md; v0.1.85 candidate.
 */
import type {ResolvedRoadCorridor,JunctionNodeInfo} from './chunkCorridorTypes.ts';
import {pedestrianOpenSpans} from './roadCrossingIntervals.ts';
import {roadMiterSection} from './roadMiterSection.ts';
import {CorridorObstacleIndex,type Bounds} from './corridorObstacleIndex.ts';
import {NORTH_FRONT_BEFORE,NORTH_FRONT_AFTER,type LandingSections} from './northFrontLanding.ts';
import {isAlbertContinuousApron} from '../world/albertStreetEvidence.ts';

const LIMIT_M=8,EPS=1e-9;
type Piece={i:number;lo:number;hi:number;len:number};
export type InferredSidewalkRemoval={roadId:string;left:boolean;i:number;lo:number;hi:number;x:number;z:number;lengthM:number};
type XZ={x:number;z:number};
const box=(ps:readonly XZ[],pad:number):Bounds=>({minX:Math.min(...ps.map(p=>p.x))-pad,maxX:Math.max(...ps.map(p=>p.x))+pad,minZ:Math.min(...ps.map(p=>p.z))-pad,maxZ:Math.max(...ps.map(p=>p.z))+pad});
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const tagged=(r:ResolvedRoadCorridor)=>Boolean(r.road.sidewalk||r.road.sidewalkLeft||r.road.sidewalkRight);

/** Suppress finite disconnected components only after all ownership cuts. */
export function pruneIsolatedInferredSidewalks(roads:readonly ResolvedRoadCorridor[],
 junctions:ReadonlyMap<string,JunctionNodeInfo>,landings:LandingSections):InferredSidewalkRemoval[]{
 const pathBoxes:Bounds[]=[];
 // Preserve any potentially connected mapped pedestrian surface, including
 // paths whose precise grade or miter is unknown. Never remove the path itself.
 for(const r of roads)if(r.isFootway)for(let i=0;i+1<r.pts.length;i++){
  const a=r.pts[i],b=r.pts[i+1];
  pathBoxes.push(box([{x:a.e,z:a.s},{x:b.e,z:b.s}],r.halfW*1.75+.5));
 }
 const paths=new CorridorObstacleIndex(pathBoxes),removed:InferredSidewalkRemoval[]=[];
 for(const r of roads){
  if(r.isFootway||r.roundabout||r.road.bridge||tagged(r)||
   isAlbertContinuousApron(r.road)||[NORTH_FRONT_BEFORE,NORTH_FRONT_AFTER].includes(r.road.id))continue;
  const n=r.pts.length-1;if(n<1)continue;
  // Closed routes can connect across the index boundary; leave them intact.
  if(Math.hypot(r.pts[0].e-r.pts[n].e,r.pts[0].s-r.pts[n].s)<2.2)continue;
  const sections=r.pts.map((_,i)=>roadMiterSection(r.pts,i,r.road.id,junctions,landings));
  const width=r.isMajor?1.55:1.15;
  for(const left of [true,false]){
   const side=left?-1:1,modes=left?r.leftEdgeMode:r.rightEdgeMode,cuts=left?r.leftSidewalkBreaks:r.rightSidewalkBreaks;
   const at=(i:number,t:number,offset:number):XZ=>{
    const edge=(j:number)=>({x:r.pts[j].e+side*sections[j].nx*sections[j].scale*offset,
     z:r.pts[j].s+side*sections[j].nz*sections[j].scale*offset});
    const a=edge(i),b=edge(i+1);return {x:mix(a.x,b.x,t),z:mix(a.z,b.z,t)};
   };
   let component:Piece[]=[];
   const finish=()=>{
    if(!component.length)return;
    const pieces=component;component=[];
    const first=pieces[0],last=pieces[pieces.length-1];
    // Source endpoints may meet another chunk/way. Do not assume a missing
    // local neighbor establishes isolation at the boundary.
    if((first.i===0&&first.lo<=EPS)||(last.i===n-1&&last.hi>=1-EPS))return;
    if(pieces.reduce((s,q)=>s+(q.hi-q.lo)*q.len,0)>LIMIT_M)return;
    // Genuine junction/bridge/culvert connections can justify short pavement.
    // Protect any touched junction node, including interior subdivisions.
    if(pieces.some(q=>r.segIsCulvert[q.i]||r.pts[q.i].overCanal||r.pts[q.i+1].overCanal||
     (q.lo<=EPS&&(junctions.get(r.pts[q.i].key)?.count??1)>=2)||
     (q.hi>=1-EPS&&(junctions.get(r.pts[q.i+1].key)?.count??1)>=2)))return;
    // At least one actual interval cut or disabled adjacent side must bound
    // each end. A numerical omission by itself is not a physical break.
    const blockedBefore=first.lo>EPS||(first.i>0&&(modes[first.i-1]!=='sidewalk'||cuts[first.i-1].some(q=>q[1]>=1-EPS&&q[0]<1-EPS)));
    const blockedAfter=last.hi<1-EPS||(last.i+1<n&&(modes[last.i+1]!=='sidewalk'||cuts[last.i+1].some(q=>q[0]<=EPS&&q[1]>EPS)));
    if(!blockedBefore||!blockedAfter)return;
    // Use actual mitered strip bounds, not the centerline of the road.
    if(pieces.some(q=>paths.intersects(box([at(q.i,q.lo,r.halfW),at(q.i,q.hi,r.halfW),
     at(q.i,q.lo,r.halfW+width),at(q.i,q.hi,r.halfW+width)],.1))))return;
    for(const q of pieces){
     // Add the same finite exclusion used by both mesh and collider emission.
     cuts[q.i].push([q.lo,q.hi]);
     const center=at(q.i,(q.lo+q.hi)/2,r.halfW+width/2);
     removed.push({roadId:r.road.id,left,i:q.i,lo:q.lo,hi:q.hi,...center,lengthM:(q.hi-q.lo)*q.len});
    }
   };
   for(let i=0;i<n;i++){
    const len=Math.hypot(r.pts[i+1].e-r.pts[i].e,r.pts[i+1].s-r.pts[i].s);
    const spans=modes[i]==='sidewalk'&&(!r.segInRoundaboutZone[i]||r.roundaboutSidewalkIntervals?.[i])&&len>=.05?pedestrianOpenSpans(cuts[i]):[];
    if(!spans.length){finish();continue;}
    for(const [lo,hi] of spans){
     const last=component.at(-1);
     // A shared station is continuous even if it came from densification.
     if(last&&(last.i!==i-1||last.hi<1-EPS||lo>EPS))finish();
     component.push({i,lo,hi,len});
     if(hi<1-EPS)finish();
    }
   }
   finish();
  }
 }
 return removed;
}
