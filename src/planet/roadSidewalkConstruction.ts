/**
 * File: src/planet/roadSidewalkConstruction.ts — shared ordinary sidewalk pass.
 * L3 numeric construction. Owns transient per-road scratch buffers and exact
 * sidewalk-top reservations; caller owns visible buffers and collider arrays.
 * Depends on roadBoundaryPlan.ts, roadSidewalkBoundary.ts, roadSidewalkSpans.ts,
 * throughSidewalkContinuity.ts, northFrontLanding.ts, albertStreetEvidence.ts,
 * roadSurfaceTriangles.ts, dividerSidewalkFootprints.ts, meshQuadBuffer.ts;
 * consumer chunkRoadBuilder.ts. Tests native-divider-sidewalk-ownership.ts.
 * Public constructRoadSidewalks. Local east/up/south metres, WGS84 and ASL.
 * Deterministic for fixed corridor and corner plan; no IO or source changes.
 * All locally relevant roads reserve their actual numeric tops before divider
 * construction, including roads assigned to another resident chunk. Optional
 * dividerReservationBounds.ts broad phase skips only disjoint foreign spans. Only the
 * current owner appends visible mesh/collision. Nonowner scratch is per span.
 * Existing bridge/roundabout and landing eligibility retained. No cross-chunk
 * topology certification, surveyed access or change to corner owner policy.
 * Knowledge consolidated-repair-working.md; uncommitted candidate.
 */
import type {ResolvedChunkCorridor} from './chunkCorridorTypes.ts';
import type {CornerPlans} from './sidewalkCornerPlan.ts';
import type {PavementExclusionIndex} from './civilPavementClip.ts';
import type {PosNormUvBuf} from './meshQuadBuffer.ts';
import type {SurfaceStripCollider} from './worldCollisionSystem.ts';
import type {RoadTopFootprint} from './medianRoadFootprint.ts';
import {createRoadBoundaryPlan} from './roadBoundaryPlan.ts';
import {createRoadSidewalkBoundary} from './roadSidewalkBoundary.ts';
import {emitRoadSidewalkSpans} from './roadSidewalkSpans.ts';
import {roadSidewalkTrims} from './throughSidewalkContinuity.ts';
import {isNorthFrontLandingSegment,type LandingSections} from './northFrontLanding.ts';
import {isAlbertContinuousApron} from '../world/albertStreetEvidence.ts';
import {resolveCurbFinish} from '../world/curbFinishPolicy.ts';
import {createRoadSurfaceProjector} from './roadSurfaceTriangles.ts';
import {dividerSidewalkFootprints} from './dividerSidewalkFootprints.ts';
import type {DividerReservationBounds} from './dividerReservationBounds.ts';
type Chart={lat:number;lon:number;my:number;mx:number};
type Buffers={curb:PosNormUvBuf;redCurb:PosNormUvBuf;yellowCurb:PosNormUvBuf;asphalt:PosNormUvBuf;laneWhite:PosNormUvBuf};
const scratch=():PosNormUvBuf=>({pos:[],norm:[],uv:[]});
export function constructRoadSidewalks(c:ResolvedChunkCorridor,chart:Chart,landings:LandingSections,corners:CornerPlans,
 groundExclusions:PavementExclusionIndex,buffers:Buffers,strips:SurfaceStripCollider[],ownsRoad:(id:string)=>boolean,reserve?:DividerReservationBounds):RoadTopFootprint[]{
 const {lat,lon,my,mx}=chart,project=createRoadSurfaceProjector(lat,lon,my,mx),roadById=new Map(c.roads.map(r=>[r.road.id,r]));
 const footprints:RoadTopFootprint[]=[];
 for(const rc of c.roads){
  // This pass emits exactly the ordinary vehicle-road sidewalk scope of the
  // old road loop, never bridge decks, standalone paths or circular cores.
  if(rc.isFootway||rc.road.bridge||rc.roundabout||rc.pts.length<2)continue;
  const {road,pts,halfW}=rc,owned=ownsRoad(road.id),albert=isAlbertContinuousApron(road);
  const boundary=createRoadBoundaryPlan(rc,c.junctions,landings),sides=createRoadSidewalkBoundary(rc,boundary,lat,lon,my,mx);
  let distance=0;
  for(let i=0;i+1<pts.length;i++){
   const a=pts[i],b=pts[i+1],v0=distance/8;distance+=Math.hypot(b.e-a.e,b.s-a.s);const v1=distance/8;
   const span=boundary.span(i);
   if(!span||(rc.segInRoundaboutZone[i]&&!rc.roundaboutSidewalkIntervals?.[i])||(rc.leftEdgeMode[i]!=='sidewalk'&&rc.rightEdgeMode[i]!=='sidewalk'))continue;
   const len=span.len,trim=(key:string)=>{const node=c.junctions.get(key);return (node?.count??1)>=2?Math.min(len*.42,(node?.maxHalfW??halfW)*.95):0;};
   const trimStart=trim(a.key),trimEnd=trim(b.key),p=boundary.sections[i],q=boundary.sections[i+1],local:SurfaceStripCollider[]=[];
   // Every ordinary top lies within the original inner/outer station quad,
   // including clipped polygons and lowered landing spans. Skip only foreign
   // spans provably outside every finite divider candidate. Owned emission
   // never depends on this broad phase.
   const relevant=!reserve||reserve([p.left,q.left,sides.left[i],sides.left[i+1]])||
    reserve([p.right,q.right,sides.right[i],sides.right[i+1]]);
   if(!owned&&!relevant)continue;
   // Nonowner uses the identical numeric emitter, but no persistent buffer
   // or collider receives its geometry. Reserve commercial lowered tops too.
   emitRoadSidewalkSpans({rc,i,segLen:len,trimStart,trimEnd,step:sides.step,width:sides.width,v0,v1,
    ...roadSidewalkTrims(rc,i,trimStart,trimEnd,c,roadById,corners,albert),
    left:[p.left,q.left,sides.left[i],sides.left[i+1]],right:[p.right,q.right,sides.right[i],sides.right[i+1]],
    landing:albert||isNorthFrontLandingSegment(road.id,i,pts.length-1,landings),groundExclusions,
    curb:owned?buffers.curb:scratch(),sidePaint:owned?(left)=>{const finish=resolveCurbFinish(road,left?'left':'right',[a,b]).finish;return finish==='red'?buffers.redCurb:finish==='yellow'?buffers.yellowCurb:undefined;}:undefined,
    crossingAsphalt:albert?(owned?buffers.asphalt:scratch()):undefined,crossingPaint:albert&&owned?buffers.laneWhite:undefined,
    strips:local,supportTriangles:project});
   if(relevant)footprints.push(...dividerSidewalkFootprints(local,chart,road.id,reserve));
   if(owned)strips.push(...local);
  }
 }
 return footprints;
}
