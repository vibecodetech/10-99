/**
 * File: src/planet/junctionSurfacePolicy.ts — finite residual junction finish.
 * L3 pure material ownership; no geometry, collision or source mutation.
 * Depends on roadSurfaceAppearance.ts and chunkCorridorTypes.ts; consumer
 * chunkRoadBuilder.ts. Public resolveJunctionFinishes. Source tags/indices,
 * deterministic. A homogeneous junction keeps its source finish. A mixed
 * junction with exactly one through-road finish uses that actual source;
 * ambiguous crossings retain provisional asphalt. No surveyed boundary or
 * road-road union claim. Tests civil-finish-paint.ts; knowledge core-dependencies.md;
 * CHANGELOG v0.1.100-alpha candidate.
 */
import {roadSurfaceFinish} from './roadSurfaceAppearance.ts';
import type {ResolvedRoadCorridor,JunctionNodeInfo} from './chunkCorridorTypes.ts';
type Finish=ReturnType<typeof roadSurfaceFinish>;
export function resolveJunctionFinishes(roads:readonly ResolvedRoadCorridor[],nodes:ReadonlyMap<string,JunctionNodeInfo>):Map<string,Finish>{
 const evidence=new Map<string,{all:Set<Finish>;through:Set<Finish>}>();
 for(const r of roads){
  if(r.isFootway)continue;
  const finish=roadSurfaceFinish(r.road);
  for(const [i,p] of r.pts.entries()){
   if(!nodes.has(p.key))continue;
   const value=evidence.get(p.key)??{all:new Set<Finish>(),through:new Set<Finish>()};
   value.all.add(finish);
   // An internal source vertex has pavement on both sides. A terminating
   // side street must not repaint the through-road's residual as asphalt.
   if(i>0&&i<r.pts.length-1)value.through.add(finish);
   evidence.set(p.key,value);
  }
 }
 return new Map([...evidence].map(([key,v]):[string,Finish]=>[key,v.all.size===1?[...v.all][0]:v.through.size===1?[...v.through][0]:'asphalt']));
}
