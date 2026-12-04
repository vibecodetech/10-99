/**
 * File: src/planet/buildingEntryAdmission.ts — shared physical entry decision.
 * Purpose: admit an occupied shell only through a checked direct threshold
 * or a finite physical approach tied to the same aperture.
 * Responsibilities: coordinate existing clearance and grade/flight policies;
 * return one shell/approach result for downstream geometry and collision.
 * Non-responsibilities: choose source entry, move an opening, alter envelope,
 * survey interiors, own buffers, terrain or runtime state.
 * L3 read-only construction; deterministic callbacks, no IO. Dependencies:
 * buildingAperture.ts, buildingDoorDefinition.ts, buildingEntryPolicy.ts,
 * buildingEntryApproachPlan.ts. Consumers buildingAccessResolution.ts and
 * buildingAlternateEntry.ts; tests/building-entry-admission.ts.
 * Public resolvePhysicalBuildingEntry and EntryAdmission; local metres,
 * WGS84 degrees/ASL. Invalid, wet, blocked or unreachable returns null shell.
 * Exact emitted flight must be the admitted plan, not a separate reconstruction.
 * Bounded sampled clearance, not continuous collision/survey certification.
 * Knowledge consolidated-repair-working.md; CHANGELOG.md. R39 candidate.
 */
import type {InteriorPoint,InteriorShell} from './buildingAperture.ts';
import {createEntryDoor,type DoorDefinition} from './buildingDoorDefinition.ts';
import {resolveCheckedGroundInterior} from './buildingEntryPolicy.ts';
import {assertEntryApproach,type EntryApproach} from './buildingEntryApproachPlan.ts';
export type EntryAdmission={shell:InteriorShell|null;approach:EntryApproach|null;note:string};
type Input={id:string;ring:readonly InteriorPoint[];shell:InteriorShell;
 sampleElevation:(lat:number,lon:number)=>number;
 doorClear:(d:DoorDefinition)=>boolean;approachFor:(d:DoorDefinition)=>EntryApproach|null};

/** Every ordinary inferred, mapped or alternate route passes the same gates. */
export function resolvePhysicalBuildingEntry(c:Input):EntryAdmission{
 const door=createEntryDoor(c.id,c.ring,c.shell);
 // Never skip the finite clearance check merely because a doorway is inferred.
 if(!c.doorClear(door))return {shell:null,approach:null,note:'physical opening/clearance unresolved; solid proxy retained'};
 const direct=resolveCheckedGroundInterior({...c.shell,ring:c.ring,edge:c.shell.entryEdge,sampleElevation:c.sampleElevation});
 if(direct.shell)return {shell:direct.shell,approach:null,note:direct.note};
 // An unreachable direct sill requires a complete checked physical flight.
 const approach=c.approachFor(door);
 if(!approach)return {shell:null,approach:null,note:direct.note};
 // Reject stale geometry before the occupied-space planner can accept it.
 assertEntryApproach(door,approach);
 return {shell:c.shell,approach,note:'provisional physical threshold steps; surveyed access/layout unresolved'};
}
