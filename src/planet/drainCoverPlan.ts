/**
 * File: src/planet/drainCoverPlan.ts — finite drainage cover topology.
 * Purpose: select evidence-backed or provisional pavement-overlap covers and
 * reconcile contiguous slab endpoints at bends without covering open waterways.
 * Layer L3, mutates caller-owned drainCover metadata only. No mesh, IO,
 * sanitary sewer inference, manhole placement, survey or hydraulic simulation.
 * Depends on chunkCorridorTypes.ts (types/math) and roadCrossingIntervals.ts.
 * Consumers channelCorridorConflicts.ts and chunkDrainCoverGeometry.ts.
 * Local metres, ASL metres, WGS84 degrees. Deterministic, finite source spans.
 * Contract: explicitly open drains remain open; explicitly covered drains
 * receive a provisional bank-grade cover when no pavement grade is available.
 * Unknown drains require full longitudinal coverage by finite pavement
 * corridors; partial overlap does not cover the rest of a segment.
 * Ambiguous or incompatible seams remain separate. No underground access.
 * Tests tests/drain-cover-continuity.ts; knowledge world-reconstruction.md,
 * core-dependencies.md; CHANGELOG v0.1.64-alpha. Candidate.
 */
import {pointToSegmentDist2D,type ResolvedRoadCorridor,type ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
import {footwayVehicleCut,pedestrianOpenSpans} from './roadCrossingIntervals.ts';

type Segment={ax:number;az:number;bx:number;bz:number;len:number;halfW:number};
type Candidate={span:[number,number];distance:number;level:(e:number,s:number)=>{y:number;asl:number}};

function candidates(w:ResolvedWaterwaySegment,roads:readonly ResolvedRoadCorridor[]):Candidate[]{
 const result:Candidate[]=[];
 const seg:Segment={ax:w.a.e,az:w.a.s,bx:w.b.e,bz:w.b.s,len:w.len,halfW:w.halfW};
 for(const road of roads){
  if(road.roundabout||road.road.bridge||road.road.highway==='steps')continue;
  for(let i=0;i<road.pts.length-1;i++){
   const a=road.pts[i],b=road.pts[i+1],len=Math.hypot(b.e-a.e,b.s-a.s);
   if(len<.2)continue;
   const x=(w.a.e+w.b.e)/2,z=(w.a.s+w.b.s)/2,sw=road.isMajor?1.55:1.15;
   const max=road.halfW+sw+w.halfW+.2+w.len/2;
   if(x<Math.min(a.e,b.e)-max||x>Math.max(a.e,b.e)+max||z<Math.min(a.s,b.s)-max||z>Math.max(a.s,b.s)+max)continue;
   const q=pointToSegmentDist2D(x,z,a.e,a.s,b.e,b.s);
   const side=(x-a.e)*(-(b.s-a.s)/len)+(z-a.s)*(b.e-a.e)/len;
   const edge=side<0?road.leftEdgeMode[i]:road.rightEdgeMode[i];
   const onRoad=q.dist<=road.halfW+w.halfW;
   if(!road.isFootway&&!onRoad&&edge!=='sidewalk')continue;
   // Use finite vehicle/path or eligible sidewalk envelope, never an infinite
   // extension. The same interval clip used for crossings bounds the overlap.
   const target={ax:a.e,az:a.s,bx:b.e,bz:b.s,len,halfW:road.halfW+(!onRoad&&!road.isFootway?sw:0)};
   const span=footwayVehicleCut(seg,target);
   if(!span)continue;
   const offset=road.layerY+(!onRoad&&!road.isFootway?.16:0)-.015;
   const level=(e:number,s:number)=>{
    const t=pointToSegmentDist2D(e,s,a.e,a.s,b.e,b.s).t;
    return {y:a.y+(b.y-a.y)*t+offset,asl:a.rawElev+(b.rawElev-a.rawElev)*t+offset};
   };
   result.push({span,distance:q.dist,level});
  }
 }
 return result;
}

export function resolveDrainCovers(water:readonly ResolvedWaterwaySegment[],roads:readonly ResolvedRoadCorridor[]):void{
 for(const w of water){
  if(w.kind!=='drain'||w.drainEnclosure==='open')continue;
  const options=candidates(w,roads);
  // A midpoint hit is insufficient: the entire finite source segment must
  // have pavement overlap. Keep any unresolved tails open, not fictitious.
  const uncovered=pedestrianOpenSpans(options.map(c=>c.span));
  if(options.length&&!uncovered.some(([a,b])=>(b-a)*w.len>.001)){
   const at=(t:0|1)=>{
    const c=options.filter(c=>c.span[0]<=t+1e-9&&c.span[1]>=t-1e-9).sort((a,b)=>a.distance-b.distance)[0];
    if(!c)return null;
    const p=t===0?w.a:w.b;return c.level(p.e,p.s);
   };
   const a=at(0),b=at(1);
   if(a&&b){w.drainCover={startY:a.y,endY:b.y,startAsl:a.asl,endAsl:b.asl};continue;}
  }
  // Explicit source enclosure is separate from estimated road overlap.
  // Without a surveyed slab datum use the retained bank grade provisionally.
  if(w.drainEnclosure==='covered')w.drainCover={startY:w.bankTopY,endY:w.bankTopY,startAsl:w.bankTopAsl,endAsl:w.bankTopAsl};
 }
}

/** Shared miter sections for exact contiguous same-way covered spans. */
export type DrainCoverJoin={nx:number;nz:number;scale:number;y:number;asl:number};
export function planDrainCoverJoins(water:readonly ResolvedWaterwaySegment[]):Map<ResolvedWaterwaySegment,{start?:DrainCoverJoin;end?:DrainCoverJoin}>{
 type Endpoint={w:ResolvedWaterwaySegment;end:boolean};
 const endpoints=new Map<string,Endpoint[]>(),result=new Map<ResolvedWaterwaySegment,{start?:DrainCoverJoin;end?:DrainCoverJoin}>();
 for(const w of water){
  if(w.kind!=='drain'||!w.drainCover)continue;
  result.set(w,{});
  for(const end of [false,true]){
   const p=end?w.b:w.a,key=JSON.stringify([w.waterwayId,p.lat,p.lon]),list=endpoints.get(key)??[];
   list.push({w,end});endpoints.set(key,list);
  }
 }
 for(const list of endpoints.values()){
  // A branch or noncontiguous segment must not be connected arbitrarily.
  if(list.length!==2||list[0].end===list[1].end)continue;
  const a=list.find(p=>p.end)!.w,b=list.find(p=>!p.end)!.w,ac=a.drainCover!,bc=b.drainCover!;
  if(a===b||Math.abs(a.halfW-b.halfW)>.001||Math.hypot(a.b.e-b.a.e,a.b.s-b.a.s)>.001||
     Math.abs(ac.endAsl-bc.startAsl)>.12||a.nx*b.nx+a.nz*b.nz<.5)continue;
  const x=a.nx+b.nx,z=a.nz+b.nz,n=Math.hypot(x,z),nx=x/n,nz=z/n,scale=1/(nx*b.nx+nz*b.nz);
  // Bound the miter relative to each segment length to avoid inverted quads.
  if((a.halfW+.24)*Math.sqrt(Math.max(0,scale*scale-1))>=Math.min(a.len,b.len)*.45)continue;
  const join={nx,nz,scale,y:(ac.endY+bc.startY)/2,asl:(ac.endAsl+bc.startAsl)/2};
  result.get(a)!.end=join;result.get(b)!.start=join;
 }
 return result;
}
