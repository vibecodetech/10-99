/**
 * File: src/planet/buildingAlternateEntry.ts — alternate physical entrance.
 * L3 read-only plan; no survey, geometry, source mutation, runtime state or IO.
 * Depends on buildingEntryClearance.ts, buildingEntryPolicy.ts, buildingAperture.ts, buildingDoorDefinition.ts,
 * buildingEntryApproach.ts, propBuildingClearance.ts. Consumer chunkBuildingBuilder.ts.
 * Public resolveAlternateBuildingEntry; local metres, WGS84 ASL.
 * Only failed inferred ordinary entrances, max 12 alternate edges; v0.1.47
 * prioritize and restrict to street-facing candidates when evidence exists;
 * longest first only without a street ranking.
 * Require dry checked threshold/physical steps and exterior/inward swing clearance;
 * do not replace mapped or corrected frontage; caller may replan inferred
 * unbuilt hotel hall only within checked grade/envelope limits. Deterministic.
 * Tests building-ground-access.ts; knowledge world-reconstruction.md;
 * CHANGELOG v0.1.46-alpha. Candidate; actual entrance locations unverified.
 */
import {resolveGroundInterior} from './buildingEntryPolicy.ts';
import {createInteriorShell,type InteriorPoint,type InteriorShell} from './buildingAperture.ts';
import {createEntryDoor,type DoorDefinition} from './buildingDoorDefinition.ts';
import type {EntryApproach} from './buildingEntryApproach.ts';
import {checkedBuildingEntryClearance} from './buildingEntryClearance.ts';
type Input={id:string;ring:readonly InteriorPoint[];preferred:number;floorY:number;ceilingY:number;
 lat:number;lon:number;my:number;mx:number;name:string;doorWidth:number;doorHeight:number;
 sampleElevation:(lat:number,lon:number)=>number;clear:(e:number,z:number)=>boolean;
 externalClearance:(d:DoorDefinition)=>number;approachFor:(d:DoorDefinition)=>EntryApproach|null;rankedEdges?:readonly number[]};
export function resolveAlternateBuildingEntry(c:Input):{shell:InteriorShell;note:string}|null{
 const rank=new Map((c.rankedEdges??[]).map((i,k)=>[i,k]));
 const edges=c.ring.map((a,i)=>({i,len:Math.hypot(c.ring[(i+1)%c.ring.length].e-a.e,c.ring[(i+1)%c.ring.length].s-a.s)}))
  .filter(e=>e.i!==c.preferred&&e.len>=c.doorWidth+1.2&&(!rank.size||rank.has(e.i)))
  .sort((a,b)=>rank.size?(rank.get(a.i)!-rank.get(b.i)!):b.len-a.len||a.i-b.i).slice(0,12);
 for(const {i} of edges){
  const shell=createInteriorShell(c.ring,i,c.floorY,c.ceilingY,c.lat,c.lon,c.my,c.mx,c.name,c.doorWidth,c.doorHeight);
  if(!shell)continue;
  const d=createEntryDoor(c.id,c.ring,shell);
  // Use the same sampled clearance contract as an explicitly mapped entry.
  if(!checkedBuildingEntryClearance(d,c.ring,c.externalClearance(d),c.sampleElevation,c.clear))continue;
  const direct=resolveGroundInterior({...c,edge:i});
  if(direct.shell)return {shell:direct.shell,note:'alternate provisional dry entrance; actual location/layout unverified'};
  if(c.approachFor(d))return {shell,note:'alternate provisional physical threshold steps; actual location/layout unverified'};
 }
 return null;
}
