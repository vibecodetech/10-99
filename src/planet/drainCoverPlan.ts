/**
 * File: src/planet/drainCoverPlan.ts — finite drainage cover topology.
 * Purpose: select evidence-backed or provisional pavement-overlap covers and
 * reconcile contiguous slab endpoints at bends without covering open waterways.
 * Layer L3, mutates caller-owned drainCover metadata only. No mesh, IO,
 * sanitary sewer inference, manhole placement, survey or hydraulic simulation.
 * Depends on chunkCorridorTypes.ts, roadCrossingIntervals.ts, drainPavementCoverage.ts.
 * Consumers chunkCorridorTopology.ts, chunkChannelGeometry.ts, chunkDrainCoverGeometry.ts.
 * Local metres, ASL metres, WGS84 degrees. Deterministic, finite source spans.
 * Contract: explicitly open drains remain open; explicitly covered drains
 * receive a provisional bank-grade cover when no pavement grade is available.
 * v0.1.79 unknown drains require full slab-width containment, final path
 * cuts and compatible linear grade via drainPavementCoverage.ts. Recompute
 * clears stale cover metadata. Inferred bends cannot extend past proven width.
 * Ambiguous or incompatible seams remain separate. No underground access.
 * Tests tests/drain-cover-continuity.ts; knowledge world-reconstruction.md,
 * core-dependencies.md; CHANGELOG v0.1.79-alpha. Candidate.
 */
import type {ResolvedRoadCorridor,ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
import {pedestrianOpenSpans} from './roadCrossingIntervals.ts';
import {drainPavementCandidates,drainCoverHalfWidth,type DrainPavementContext} from './drainPavementCoverage.ts';

export function resolveDrainCovers(water:readonly ResolvedWaterwaySegment[],roads:readonly ResolvedRoadCorridor[],context?:DrainPavementContext):void{
 for(const w of water){
  // Recomputing after source/ownership changes must not retain stale covers.
  delete w.drainCover;
  if(w.kind!=='drain'||w.drainEnclosure==='open')continue;
  const options=drainPavementCandidates(w,roads,context);
  // All longitudinal stations need a contained full-width section. The
  // proposed linear cover grade must agree with those same candidate grades,
  // preventing unrelated vertically separated pavement from filling a gap.
  const at=(t:0|1)=>options.filter(c=>c.span[0]<=t+1e-9&&c.span[1]>=t-1e-9).sort((a,b)=>a.distance-b.distance)[0]?.level(t);
  const a=at(0),b=at(1);
  if(a&&b){
   const compatible=options.filter(c=>c.span.every(t=>{
    const v=c.level(t),y=a.y+(b.y-a.y)*t,asl=a.asl+(b.asl-a.asl)*t;
    // 1cm numerical/grade tolerance is provisional, smaller than the
    // 1.5cm setback beneath the pavement. Both affine endpoints suffice.
    return Math.abs(v.y-y)<=.01&&Math.abs(v.asl-asl)<=.01;
   }));
   if(compatible.length&&!pedestrianOpenSpans(compatible.map(c=>c.span)).some(([u,v])=>(v-u)*w.len>1e-6)){
    w.drainCover={startY:a.y,endY:b.y,startAsl:a.asl,endAsl:b.asl};continue;
   }
  }
  // Explicit enclosure evidence does not depend on an inferred pavement
  // footprint; retain the existing provisional bank-grade fallback.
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
  // An inferred straight footprint does not prove an expanded bend miter.
  // Only two explicit covered records retain the legacy curved seam.
  if((a.drainEnclosure!=='covered'||b.drainEnclosure!=='covered')&&
     (a.nx*b.nx+a.nz*b.nz<1-1e-10||Math.abs(ac.endY-bc.startY)>.002||Math.abs(ac.endAsl-bc.startAsl)>.002))continue;
  const x=a.nx+b.nx,z=a.nz+b.nz,n=Math.hypot(x,z),nx=x/n,nz=z/n,scale=1/(nx*b.nx+nz*b.nz);
  // Bound the miter relative to each segment length to avoid inverted quads.
  if(drainCoverHalfWidth(a.halfW)*Math.sqrt(Math.max(0,scale*scale-1))>=Math.min(a.len,b.len)*.45)continue;
  const join={nx,nz,scale,y:(ac.endY+bc.startY)/2,asl:(ac.endAsl+bc.startAsl)/2};
  result.get(a)!.end=join;result.get(b)!.start=join;
 }
 return result;
}
