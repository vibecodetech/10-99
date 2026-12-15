/**
 * src/planet/buildingConstructionPolicy.ts — Provides chunkBuildingBuilder.ts with explicit deferred detail status.
 * Implemented R211. See tests/architecture-stream.ts, r211-map.md, r211-release-audit.md and CHANGELOG.md.
 * File: src/planet/buildingConstructionPolicy.ts — shared occupied-building plan.
 * L3 architecture policy; owns immutable storey and room decisions, not mesh,
 * terrain, persistent records, or gameplay. Consumers chunkBuildingBuilder.ts,
 * raisedBuildingMass.ts (unresolved reporting), tests/building-construction-policy.ts.
 * Depends on buildingMultiStoreyPlan.ts, buildingRoomPartitions.ts,
 * buildingDoorGeometry.ts, buildingInteriorShell.ts and chunkBuildingDetails.ts types.
 * Public planBuildingConstruction, unresolvedBuildingConstruction, ConstructionOutcome.
 * Units local metres; deterministic callbacks; no IO. Same eligibility for ordinary
 * and corrected frontage buildings. Explicit compound constraints retain solid
 * unresolved volumes; never infer a disconnected occupied floor.
 * Non-responsibilities: compound connectivity, surveys, entry/grade sampling,
 * furniture, elevator operation, geometry emission or runtime ownership.
 * Tests building-construction-policy.ts; knowledge unified-construction.md;
 * CHANGELOG v0.1.30-alpha. Status partial, CI/live acceptance pending.
 */
import {planBuildingMultiStoreys,type MultiStoreyPlan} from './buildingMultiStoreyPlan.ts';
import {planRoomPartition,type RoomPartition} from './buildingRoomPartitions.ts';
import {createEntryDoor} from './buildingDoorGeometry.ts';
import type {InteriorPoint,InteriorShell} from './buildingInteriorShell.ts';
import type {SemanticBuildingClass} from './chunkBuildingDetails.ts';

export type ConstructionOutcome={
 status:'unresolved'|'partial'|'levels-constructed';
 reason:'detail-deferred'|'entry-unresolved'|'compound-unresolved'|'grade-unresolved'|'level-evidence-conflict'|'footprint-conflict'|'stairs-unresolved'|'levels-constructed';
 representedLevels:number;constructedLevels:number;partitionedLevels:number;
};
type Input={id:string;ring:readonly InteriorPoint[];candidate:InteriorShell|null;wallTopY:number;
 levels:number;reportedLevels:number|null;semantic:SemanticBuildingClass;gradeClear:boolean;
 compoundUnresolved:boolean;footprintConflict:()=>boolean;clear:(p:InteriorPoint)=>boolean};
type Plan={interior:InteriorShell|null;stack:MultiStoreyPlan|null;partitions:RoomPartition[];outcome:ConstructionOutcome};

/** No unconstructed part is represented as a successful occupied level. */
export function unresolvedBuildingConstruction(levels:number):ConstructionOutcome{
 return {status:'unresolved',reason:'compound-unresolved',representedLevels:levels,constructedLevels:0,partitionedLevels:0};
}
/** Central gate for all ordinary occupied building forms, including corrected
 * frontage. A source overlay supplies constraints, not an older builder.
 * Retain a grade-approved ground shell when only the full stack fails.
 * Unsafe/unknown grade retains a solid unresolved envelope; no doors or support. */
export function planBuildingConstruction(c:Input):Plan{
 let stack:MultiStoreyPlan|null=null;
 let reason:ConstructionOutcome['reason']='levels-constructed';
 const shell=c.candidate;
 if(!shell)reason='entry-unresolved';
 else if(!c.gradeClear)reason='grade-unresolved';
 else if(c.compoundUnresolved)reason='compound-unresolved';
 else if(c.levels>=2){
  if(c.reportedLevels!==null&&c.reportedLevels!==c.levels)reason='level-evidence-conflict';
  else if(c.footprintConflict())reason='footprint-conflict';
  else{
   stack=planBuildingMultiStoreys({ring:c.ring,shell,door:createEntryDoor(c.id,c.ring,shell),
    wallTopY:c.wallTopY,levels:c.levels,source:c.reportedLevels===null?
     'Inferred from provisional exterior envelope; real storey count unknown':'OSM reported levels; inferred elevations and stairs, not surveyed',clear:c.clear});
   if(!stack)reason='stairs-unresolved';
  }
 }
 // A failed grade assessment is not permission to remove solid collision.
 const interior=c.gradeClear?(stack?.ground??shell):null,partitions:RoomPartition[]=[];
 // An open hall may be intentional; never claim this pilot is a full room
 // program. Reserve actual adjacent flights on each occupied level.
 if(interior&&c.gradeClear&&!c.compoundUnresolved&&!['church','industrial'].includes(c.semantic)){
  const door=createEntryDoor(c.id,c.ring,interior);
  for(const [level,s] of [interior,...(stack?.upper??[])].entries()){
   const plan=planRoomPartition({id:c.id,level,ring:c.ring,shell:s,exteriorDoor:door,
    flights:stack?.flights.filter((_,i)=>i===level||i===level-1)??[],
    wideWindows:['bank','retail','hotel'].includes(c.semantic)});
   if(plan)partitions.push(plan);
  }
 }
 const constructedLevels=stack?stack.upper.length+1:interior?1:0;
 return {interior,stack,partitions,outcome:{status:!constructedLevels?'unresolved':
  reason==='levels-constructed'?'levels-constructed':'partial',reason,representedLevels:c.levels,
  constructedLevels,partitionedLevels:partitions.length}};
}
