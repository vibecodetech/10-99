/**
 * File: src/planet/medianWayContinuation.ts — source-way seam verification.
 * L3 pure topology, temporary continuation index. Depends on corridor types
 * and medianStationJoin.ts (type). Consumer medianEndCaps.ts.
 * Public medianContinuationVerifier, medianOwnerStationKey. Local east/south
 * metres, station fraction. Deterministic; no IO, mutation or new geometry.
 * A different opposing way may share the same owner station only when an
 * existing unambiguous vehicle continuation connects those two source IDs,
 * and its node lies on both endpoint cross-sections on the median side.
 * No extrapolation across cut openings or across owner IDs; no survey.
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
  if(medianOwnerStationKey(a,p)!==medianOwnerStationKey(b,q))return false;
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
