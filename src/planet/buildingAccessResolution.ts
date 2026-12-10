/**
 * File: src/planet/buildingAccessResolution.ts — final occupied-shell access planning.
 * Purpose: reconcile mapped/inferred doorway, finite entry clearance and dry
 * interior grade before the detailed builder emits any occupied-space geometry.
 * Responsibilities: initial entry, eligible alternate, optional unbuilt-hall
 * grade seed, final admission and exact approved stair plan with provenance.
 * Non-responsibilities: select reviewed building evidence or dimensions, source
 * acquisition, storey/room layout, terrain mutation, mesh or runtime ownership.
 * Layer L3 deterministic read-only orchestration; caller owns all source inputs.
 * Dependencies: buildingAperture.ts, buildingDoorDefinition.ts, mappedBuildingEntrance.ts
 * (type), buildingEntryClearance.ts, buildingEntryAdmission.ts, buildingAlternateEntry.ts,
 * buildingEntryApproachPlan.ts, buildingInteriorGrade.ts, propBuildingClearance.ts.
 * Consumer: chunkBuildingBuilder.ts; tests/building-access-resolution.ts,
 * tests/building-compound-grade.ts. Public resolveBuildingAccess, BuildingAccessResult.
 * Units local east/up/south metres, WGS84 degrees/ASL. No IO or region rules.
 * Invariants: fixed mapped/reviewed openings, source envelope unchanged, dry
 * grade and final physical route required for occupied shell; emit only the
 * admitted plan. Failure is explicit diagnostic and null/grade-unapproved result.
 * Limits: bounded samples, not continuous collision, survey or architecture proof.
 * R41: the compound grade fallback must honor the same fixed-facade gate.
 * Knowledge consolidated-repair-working.md; CHANGELOG.md. R40 extraction and
 * actual integration tests; full native builder and browser validation pending.
 */
import {createInteriorShell,type InteriorPoint,type InteriorShell} from './buildingAperture.ts';
import {createEntryDoor,type DoorDefinition} from './buildingDoorDefinition.ts';
import type {MappedEntrancePlan} from './mappedBuildingEntrance.ts';
import {checkedBuildingEntryClearance} from './buildingEntryClearance.ts';
import {resolvePhysicalBuildingEntry,type EntryAdmission} from './buildingEntryAdmission.ts';
import {resolveAlternateBuildingEntry} from './buildingAlternateEntry.ts';
import {planEntryApproach,type EntryApproach} from './buildingEntryApproachPlan.ts';
import {resolveInteriorGrade} from './buildingInteriorGrade.ts';
import {pointInLocalRing} from './propBuildingClearance.ts';

type Input={id:string;name:string;ring:readonly InteriorPoint[];preferredEdge:number;mapped:MappedEntrancePlan;
 floorY:number;ceilingY:number;lat:number;lon:number;my:number;mx:number;doorWidth:number;doorHeight:number;
 /** Caller supplies reviewed/compound constraints, never an unchecked occupancy permission. */
 compoundGradeSeed:boolean;compoundCeilingLimitY?:number;allowAlternate:boolean;
 rankedEdges:readonly number[];rankCompoundEdges:()=>readonly number[];
 sampleElevation:(lat:number,lon:number)=>number;clear:(e:number,z:number)=>boolean;
 externalClearance:(d:DoorDefinition)=>number};
export type BuildingAccessResult={primaryEdge:number;candidate:InteriorShell|null;gradeApproved:boolean;
 approach:EntryApproach|null;entryNote:string;gradeNote:string};

/** Preserve the R39 common final admission contract in one testable module. */
export function resolveBuildingAccess(c:Input):BuildingAccessResult{
 // Only exact mapped evidence may override the selected facade/dimensions.
 const mapped=c.mapped;
 let primaryEdge=mapped.status==='mapped'?mapped.edge:c.preferredEdge;
 const width=mapped.status==='mapped'?mapped.widthM:c.doorWidth,height=mapped.status==='mapped'?mapped.heightM:c.doorHeight;
 const center=mapped.status==='mapped'?mapped.centerM:undefined;
 const retryInferred=c.allowAlternate&&mapped.status==='absent';
 const compoundSeed=c.compoundGradeSeed&&mapped.status==='absent';
 const proposed=mapped.status==='unresolved'?null:createInteriorShell(c.ring,primaryEdge,c.floorY,c.ceilingY,c.lat,c.lon,c.my,c.mx,c.name,width,height,center);
 const own=c.ring.map(p=>({x:p.e,z:p.s}));
 const doorClear=(d:DoorDefinition)=>checkedBuildingEntryClearance(d,c.ring,c.externalClearance(d),c.sampleElevation,c.clear);
 // The owning polygon is excluded from exterior occupation only; the approach
 // planner independently checks the actual wall seam terrain.
 const approachFor=(d:DoorDefinition)=>planEntryApproach(d,c.externalClearance(d),c.sampleElevation,(e,z)=>!pointInLocalRing(e,z,own)&&c.clear(e,z));
 const accessFor=(shell:InteriorShell)=>resolvePhysicalBuildingEntry({id:c.id,ring:c.ring,shell,sampleElevation:c.sampleElevation,doorClear,approachFor});
 const alternateAt=(floorY:number,ceilingY:number,ranked:readonly number[])=>resolveAlternateBuildingEntry({
  id:c.id,name:c.name,ring:c.ring,preferred:primaryEdge,floorY,ceilingY,lat:c.lat,lon:c.lon,my:c.my,mx:c.mx,
  doorWidth:width,doorHeight:height,sampleElevation:c.sampleElevation,clear:c.clear,
  externalClearance:c.externalClearance,approachFor,rankedEdges:ranked});
 // A compound hall may seed grade evaluation, but never skip final access.
 const entry:EntryAdmission=!proposed?{shell:null,approach:null,note:mapped.status==='absent'?
  'opening/headroom unresolved; solid proxy retained':mapped.note+'; physical opening unresolved'}:
  compoundSeed?{shell:proposed,approach:null,note:'provisional compound grade seed; access not yet checked'}:accessFor(proposed);
 // A mapped or reviewed facade must not silently move to an invented opening.
 if(!entry.shell&&!compoundSeed&&retryInferred){
  const fallback=alternateAt(c.floorY,c.ceilingY,c.rankedEdges);
  if(fallback){entry.shell=fallback.shell;entry.note=fallback.note;primaryEdge=fallback.shell.entryEdge;}
 }
 if(mapped.status==='mapped')entry.note=mapped.note+' · '+entry.note;
 // Interior grade approval preserves ordinary ceilings. The existing compound
 // exception can only use the caller's bounded unused upper envelope and a
 // checked inferred entrance; a mapped doorway cannot authorize that exception.
 const grade=entry.shell?resolveInteriorGrade(c.ring,entry.shell,c.sampleElevation,
  raised=>{const d=createEntryDoor(c.id,c.ring,raised);return doorClear(d)&&approachFor(d)!==null;},
  compoundSeed&&retryInferred&&c.compoundCeilingLimitY!==undefined?{ceilingLimitY:c.compoundCeilingLimitY,resolve:(floorY,ceilingY)=>{
   const ranked=c.rankCompoundEdges();return ranked.length?alternateAt(floorY,ceilingY,ranked)?.shell??null:null;
  }}:undefined):null;
 if(grade?.status==='raised')primaryEdge=grade.shell.entryEdge;
 const adjusted=grade?.shell??entry.shell,gradeApproved=grade?.status==='clear'||grade?.status==='raised';
 // Recheck the actual adjusted doorway. A stale plan, dry-but-blocked hall or
 // preliminary grade seed must never remove the solid-envelope collision.
 let finalAccess=adjusted&&gradeApproved?accessFor(adjusted):null;
 if(adjusted&&gradeApproved&&!finalAccess?.shell&&retryInferred){
  const ranked=compoundSeed?c.rankCompoundEdges():c.rankedEdges;
  const fallback=alternateAt(adjusted.floorY,adjusted.ceilingY,ranked);
  if(fallback){finalAccess=accessFor(fallback.shell);if(finalAccess.shell)primaryEdge=finalAccess.shell.entryEdge;}
 }
 // Keep the unresolved grade diagnostic for the storey policy, which receives
 // gradeApproved separately. Only the final admitted route can supply a flight.
 const candidate=gradeApproved?finalAccess?.shell??null:adjusted;
 if(adjusted&&gradeApproved)entry.note+=' · final '+(finalAccess?.note??'physical access unresolved');
 return {primaryEdge,candidate,gradeApproved,approach:finalAccess?.approach??null,entryNote:entry.note,gradeNote:grade?.note??''};
}
