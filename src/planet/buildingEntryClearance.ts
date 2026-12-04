/**
 * File: src/planet/buildingEntryClearance.ts — shared checked doorway access.
 * L3 read-only sampling; no source, rendering, registry, survey or IO ownership.
 * Depends on buildingDoorDefinition.ts, buildingAperture.ts (types),
 * buildingEntryContact.ts and propBuildingClearance.ts. Consumers
 * buildingAlternateEntry.ts and buildingAccessResolution.ts.
 * Public checkedBuildingEntryClearance; local metres and WGS84 ASL. Deterministic.
 * R39: retain .65m exterior clearance and all previous sample witnesses;
 * bounded <=.20m lateral and <=.09m longitudinal grid on both sides of aperture.
 * No permission to move mapped entries, fill water, or ignore overlapping
 * buildings. Fail closed on malformed frame, wet/invalid, blocked or budget.
 * Bounded sample policy, not exhaustive continuous collision or accessibility.
 * Tests building-ground-access.ts, building-native-entry-mesh.ts,
 * building-entry-admission.ts; knowledge consolidated-repair-working.md.
 * CHANGELOG.md. R39 candidate, full native validation pending.
 */
import type {DoorDefinition} from './buildingDoorDefinition.ts';
import type {InteriorPoint} from './buildingAperture.ts';
import {pointInLocalRing} from './propBuildingClearance.ts';
import {entryWidthSamples,entryStations,entryApproachPoint,sampleDryEntryTerrain,ENTRY_CONTACT_PROBE_LIMIT} from './buildingEntryContact.ts';
export function checkedBuildingEntryClearance(d:DoorDefinition,ring:readonly InteriorPoint[],clearance:number,sampleElevation:(lat:number,lon:number)=>number,clear:(e:number,z:number)=>boolean):boolean{
 if(!Number.isFinite(clearance)||clearance<.65)return false;
 const along=entryWidthSamples(d,[.08*d.width,.92*d.width,.15*d.width,.85*d.width]);
 const outside=entryStations(.025,.65,.09,[.06,.22,.45]);
 const inside=entryStations(.025,d.width,.09,[.22,d.width*.5]);
 // Preserve all original sample fractions/stations and reject unbounded work.
 if(!along||!outside||!inside||along.length*(outside.length+inside.length)>ENTRY_CONTACT_PROBE_LIMIT)return false;
 const own=ring.map(p=>({x:p.e,z:p.s}));
 for(const a of along)for(const out of outside){
  const p=entryApproachPoint(d,a,out,0);
  if(sampleDryEntryTerrain(d,p,sampleElevation)===null||pointInLocalRing(p.x,p.z,own)||!clear(p.x,p.z))return false;
 }
 // Reserve inward swing/contact space in the actual finite footprint. Terrain
 // inside belongs to the separate whole-floor grade policy, not this clearance.
 for(const a of along)for(const inward of inside){
  const p=entryApproachPoint(d,a,-inward,0);
  if(!pointInLocalRing(p.x,p.z,own)||!clear(p.x,p.z))return false;
 }
 return true;
}
