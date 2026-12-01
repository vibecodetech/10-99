/**
 * File: src/planet/medianWayContinuation.ts — source-way seam verification.
 * L3 pure topology, temporary continuation index. Depends on corridor types
 * and medianStationJoin.ts (type). Consumer medianEndCaps.ts.
 * Public medianContinuationVerifier, medianOwnerStationKey. Local east/south
 * metres, station fraction. Deterministic; no IO, mutation or new geometry.
 * A different opposing way may share the same owner station only when an
 * existing unambiguous vehicle continuation connects those two source IDs,
 * and its node lies on both endpoint cross-sections on the median side.
 * v0.1.95 directed owner-way transitions also qualify at an exact verified
 * vehicle continuation node, with matching physical side and station normals.
 * No extrapolation across cut openings or reversal of source direction; no survey.
 * Tests median-way-continuation.ts; knowledge recording-audit-register.md;
 * v0.1.89 candidate.
 */
import type {JunctionNodeInfo,MedianStripSpec} from './chunkCorridorTypes.ts';
import type {MedianStation} from './medianStationJoin.ts';
const pair=(a:string,b:string)=>JSON.stringify([a,b].sort());
/** Owner station identity without the opposing source-way identifier. */
export function medianOwnerStationKey(m:MedianStripSpec,p:MedianStation):string{
 return JSON.stringify([m.roadId,m.roadName,p.side,Math.round(p.station*1e9)]);
}
/** Index only already verified vehicle continuations; no name-only guesses. */
export function medianContinuationVerifier(junctions:ReadonlyMap<string,JunctionNodeInfo>){
 const nodes=new Map<string,JunctionNodeInfo[]>();
 for(const node of junctions.values()){
  const c=node.continuation;
  if(!c||node.insideRoundabout||node.count!==1)continue;
  const key=pair(c.aId,c.bId),list=nodes.get(key)??[];
  list.push(node);nodes.set(key,list);
 }
 return (a:MedianStripSpec,p:MedianStation,b:MedianStripSpec,q:MedianStation):boolean=>{
  // Same owner retains its existing exact station identity. For an owner
  // change require the actual shared directed end/start vehicle node.
  if(a.roadId===b.roadId){
   if(medianOwnerStationKey(a,p)!==medianOwnerStationKey(b,q))return false;
  }else{
   if(a.roadName!==b.roadName||p.side!==q.side||Math.hypot(p.e-q.e,p.s-q.s)>.00001||
      Math.abs(p.station-Math.round(p.station))>1e-9||Math.abs(q.station)>1e-9)return false;
   const matches=(nodes.get(pair(a.roadId,b.roadId))??[]).filter(n=>{
    const c=n.continuation!;
    const directed=c.aId===a.roadId?c.aEnd&&!c.bEnd:c.bEnd&&!c.aEnd;
    return directed&&Math.hypot(n.e-p.e,n.s-p.s)<=.00001&&Math.hypot(n.e-q.e,n.s-q.s)<=.00001;
   });
   if(matches.length!==1)return false;
  }
  if(p.opponentId===q.opponentId)return true;
  // Both station normals must cross the actual mapped opposing seam.
  // A 2mm tolerance is numerical only, not permission to bridge a gap.
  const on=(node:JunctionNodeInfo,s:MedianStation)=>{
   const x=node.e-s.e,z=node.s-s.s;
   return Math.abs(x*s.nz-z*s.nx)<=.002&&(x*s.nx+z*s.nz)*s.side>0;
  };
  return (nodes.get(pair(p.opponentId,q.opponentId))??[]).filter(n=>on(n,p)&&on(n,q)).length===1;
 };
}
