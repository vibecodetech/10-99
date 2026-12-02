/**
 * File: src/planet/roundaboutApproachSidewalks.ts — retain finite approach sidewalks.
 * L3 topology; mutates only caller-owned resolved edge modes and interval cuts.
 * Depends on chunkCorridorTypes.ts, roadMiterSection.ts, northFrontLanding.ts,
 * including shared endpoint half-width overrides in the same finite chart;
 * roadSidewalkPolicy.ts, roadCrossingIntervals.ts,
 * albertStreetEvidence.ts, worldRegistryTypes.ts, corridorObstacleIndex.ts. Consumer chunkCorridorTopology.ts;
 * chunkRoadBuilder.ts reads roundaboutSidewalkIntervals. Local east/south metres,
 * normalized segment fractions and WGS84 input. Deterministic; no IO.
 * Contract: measured and v0.1.96 explicit closed circular cores,
 * via roundaboutCurvePlan.ts ownsRoundaboutCore;
 * preserve old exclusion for irregular cores/bridge/Albert landings.
 * Actual mitered side section midpoint plus max half-section radius bounds
 * every emitted ribbon point. Clip finite circle intersection independently
 * by side; preserve mapped path/vehicle cut precedence in subsequent pass.
 * v0.1.112 deletes the obsolete centerline median pairing pass. The caller
 * already applied canonical dividerSideOwnership.ts modes and finite cuts;
 * restoration may not overwrite them. Wet/building and actual ring cuts remain.
 * No new ring sidewalk, splitter island, source movement, survey, or
 * accessibility ramp. Tests roundabout-approach-sidewalks.ts; knowledge
 * world-reconstruction.md/core-dependencies.md; CHANGELOG v0.1.71 candidate.
 */
import {ownsRoundaboutCore} from './roundaboutCurvePlan.ts';
import {pointToSegmentDist2D,type ResolvedRoadCorridor,type RoundaboutEnvelope,type JunctionNodeInfo,type ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
import {roadMiterSection} from './roadMiterSection.ts';
import {northFrontLandingSections,NORTH_FRONT_BEFORE,NORTH_FRONT_AFTER} from './northFrontLanding.ts';
import {roadSidewalkSides} from './roadSidewalkPolicy.ts';
import {pedestrianOpenSpans} from './roadCrossingIntervals.ts';
import {isAlbertContinuousApron} from '../world/albertStreetEvidence.ts';
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';
type P={x:number;z:number};
import {CorridorObstacleIndex,type Bounds} from './corridorObstacleIndex.ts';
const bounds=(p:readonly P[],pad=0):Bounds=>({minX:Math.min(...p.map(q=>q.x))-pad,maxX:Math.max(...p.map(q=>q.x))+pad,minZ:Math.min(...p.map(q=>q.z))-pad,maxZ:Math.max(...p.map(q=>q.z))+pad});
/** Finite interval where a line enters a conservative expanded disk. An
 * entirely outside line yields no cut; endpoints are never extrapolated. */
export function roundaboutRibbonCut(a:P,b:P,c:P,radius:number):[number,number]|null{
 if(![a.x,a.z,b.x,b.z,c.x,c.z,radius].every(Number.isFinite)||radius<=0)throw RangeError('Invalid roundabout ribbon bounds');
 const dx=b.x-a.x,dz=b.z-a.z,x=a.x-c.x,z=a.z-c.z,A=dx*dx+dz*dz;
 if(A<1e-12)return x*x+z*z<=radius*radius?[0,1]:null;
 const mid=-(x*dx+z*dz)/A,px=x+dx*mid,pz=z+dz*mid,delta=(radius*radius-px*px-pz*pz)/A;
 if(delta<=0)return null;
 const span=Math.sqrt(delta),lo=Math.max(0,mid-span),hi=Math.min(1,mid+span);
 return hi>lo?[lo,hi]:null;
}
export function restoreRoundaboutApproachSidewalks(roads:ResolvedRoadCorridor[],roundabouts:readonly RoundaboutEnvelope[],
 junctions:ReadonlyMap<string,JunctionNodeInfo>,water:readonly ResolvedWaterwaySegment[],chunk:NarcoChunkData,lat:number,lon:number,my:number,mx:number):void{
 const owned=roundabouts.filter(r=>ownsRoundaboutCore(r.curve));
 if(!owned.length)return;
 const landing=northFrontLandingSections(chunk.roads,my,mx);
 // Conservative source obstacle bounds prevent a newly recovered sidewalk
 // from becoming an unsupported channel deck or entering an archived building.
 const obstacles:Bounds[]=water.map(w=>bounds([{x:w.a.e,z:w.a.s},{x:w.b.e,z:w.b.s}],w.halfW+.5));
 for(const b of chunk.buildings)if(b.footprint.length>=3)obstacles.push(bounds(b.footprint.map(([a,o])=>({x:(o-lon)*mx,z:(lat-a)*my})),.05));
 const obstacleIndex=new CorridorObstacleIndex(obstacles);
 for(const r of roads){
  if(r.isFootway||r.roundabout||r.road.bridge||isAlbertContinuousApron(r.road)||[NORTH_FRONT_BEFORE,NORTH_FRONT_AFTER].includes(r.road.id))continue;
  if(!r.segInRoundaboutZone.some(Boolean))continue;
  const sides=roadSidewalkSides(r.road,r.isMajor||r.isResidential);
  if(!sides.left&&!sides.right)continue;
  const width=r.isMajor?1.55:1.15;
  const sections=r.pts.map((_,i)=>roadMiterSection(r.pts,i,r.road.id,junctions,landing));
  const flags=new Array<boolean>(r.pts.length-1).fill(false);
  for(let i=0;i+1<r.pts.length;i++){
   if(!r.segInRoundaboutZone[i]||r.segIsCulvert[i])continue;
   const a=r.pts[i],b=r.pts[i+1],len=Math.hypot(b.e-a.e,b.s-a.s);
   if(len<.05||a.overCanal||b.overCanal)continue;
   const reach=Math.max(...[sections[i],sections[i+1]].map(s=>((s.halfW??r.halfW)+width)*s.scale));
   const near=roundabouts.filter(rb=>pointToSegmentDist2D(rb.info.cx,rb.info.cz,a.e,a.s,b.e,b.s).dist<=rb.exclusionRadiusM+reach);
   if(!near.some(rb=>owned.includes(rb))||near.some(rb=>!owned.includes(rb)))continue;
   // The same miter sections are used by the renderer. The midpoint tube
   // encloses every point of the two emitted top triangles, even at bends.
   for(const side of [-1,1] as const){
    if(side<0?!sides.left:!sides.right)continue;
    const mode=side<0?r.leftEdgeMode:r.rightEdgeMode,breaks=side<0?r.leftSidewalkBreaks:r.rightSidewalkBreaks;
    if(mode[i]!=='none')continue;
    // Offset from the actual pavement edge, not the nominal width at a seam.
    const at=(j:number,offset:number):P=>{const s=sections[j],w=(s.halfW??r.halfW)+offset;return {x:r.pts[j].e+side*s.nx*s.scale*w,z:r.pts[j].s+side*s.nz*s.scale*w};};
    const ia=at(i,0),ib=at(i+1,0),oa=at(i,width),ob=at(i+1,width);
    const box=bounds([ia,ib,oa,ob]);
    if(obstacleIndex.intersects(box))continue;
    const ma=at(i,width/2),mb=at(i+1,width/2);
    const pad=Math.max(Math.hypot(oa.x-ia.x,oa.z-ia.z),Math.hypot(ob.x-ib.x,ob.z-ib.z))/2;
    const cuts:[number,number][]=[];
    for(const rb of near){
     // The existing 1.5m centerline exclusion is not a physical curb.
     // A 15cm reserve outside the measured circulating road is provisional.
     const cut=roundaboutRibbonCut(ma,mb,{x:rb.info.cx,z:rb.info.cz},rb.outerRadiusM+.15+pad);
     if(cut)cuts.push(cut);
    }
    // Canonical divider side claims already exist in breaks[i]. Do not
    // recompute an incompatible centerline-based median approximation.
    if(!pedestrianOpenSpans([...breaks[i],...cuts]).some(([u,v])=>(v-u)*len>=.05))continue;
    mode[i]='sidewalk';breaks[i].push(...cuts);flags[i]=true;
   }
  }
  if(flags.some(Boolean))r.roundaboutSidewalkIntervals=flags;
 }
}
