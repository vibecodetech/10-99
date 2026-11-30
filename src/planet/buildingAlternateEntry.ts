/**
 * File: src/planet/buildingAlternateEntry.ts — alternate physical entrance.
 * L3 read-only plan; no survey, geometry, source mutation, runtime state or IO.
 * Depends on buildingEntryPolicy.ts, buildingInteriorShell.ts, buildingDoorGeometry.ts,
 * buildingEntryApproach.ts, propBuildingClearance.ts. Consumer chunkBuildingBuilder.ts.
 * Public resolveAlternateBuildingEntry; local metres, WGS84 ASL.
 * Only failed inferred ordinary entrances, max 12 alternate edges; v0.1.47
 * prioritize and restrict to street-facing candidates when evidence exists;
 * longest first only without a street ranking.
 * Require dry checked threshold/physical steps and exterior/inward swing clearance;
 * do not replace reviewed hotel or corrected Albert frontage. Deterministic.
 * Tests building-ground-access.ts; knowledge world-reconstruction.md;
 * CHANGELOG v0.1.46-alpha. Candidate; actual entrance locations unverified.
 */
import {resolveGroundInterior} from './buildingEntryPolicy.ts';
import {createInteriorShell,type InteriorPoint,type InteriorShell} from './buildingInteriorShell.ts';
import {createEntryDoor,type DoorDefinition} from './buildingDoorGeometry.ts';
import type {EntryApproach} from './buildingEntryApproach.ts';
import {pointInLocalRing} from './propBuildingClearance.ts';
type Input={id:string;ring:readonly InteriorPoint[];preferred:number;floorY:number;ceilingY:number;
 lat:number;lon:number;my:number;mx:number;name:string;doorWidth:number;doorHeight:number;
 sampleElevation:(lat:number,lon:number)=>number;clear:(e:number,z:number)=>boolean;
 externalClearance:(d:DoorDefinition)=>number;approachFor:(d:DoorDefinition)=>EntryApproach|null;rankedEdges?:readonly number[]};
export function resolveAlternateBuildingEntry(c:Input):{shell:InteriorShell;note:string}|null{
 const own=c.ring.map(p=>({x:p.e,z:p.s}));
 const rank=new Map((c.rankedEdges??[]).map((i,k)=>[i,k]));
 const edges=c.ring.map((a,i)=>({i,len:Math.hypot(c.ring[(i+1)%c.ring.length].e-a.e,c.ring[(i+1)%c.ring.length].s-a.s)}))
  .filter(e=>e.i!==c.preferred&&e.len>=c.doorWidth+1.2&&(!rank.size||rank.has(e.i)))
  .sort((a,b)=>rank.size?(rank.get(a.i)!-rank.get(b.i)!):b.len-a.len||a.i-b.i).slice(0,12);
 for(const {i} of edges){
  const shell=createInteriorShell(c.ring,i,c.floorY,c.ceilingY,c.lat,c.lon,c.my,c.mx,c.name,c.doorWidth,c.doorHeight);
  if(!shell)continue;
  const d=createEntryDoor(c.id,c.ring,shell);
  // Bound the checked exterior threshold and inward swing by the real ring.
  let safe=c.externalClearance(d)>=.65;
  for(const fraction of [.08,.5,.92])for(const out of [.22,.45,.65]){
   const e=d.hinge.e+d.ux*d.width*fraction-d.uz*out,z=d.hinge.s+d.uz*d.width*fraction+d.ux*out;
   const asl=c.sampleElevation(c.lat-z/c.my,c.lon+e/c.mx);
   if(!Number.isFinite(asl)||asl<0||pointInLocalRing(e,z,own)||!c.clear(e,z))safe=false;
  }
  for(const fraction of [.15,.5,.85])for(const inward of [.22,d.width*.5,d.width]){
   const e=d.hinge.e+d.ux*d.width*fraction+d.uz*inward,z=d.hinge.s+d.uz*d.width*fraction-d.ux*inward;
   if(!pointInLocalRing(e,z,own)||!c.clear(e,z))safe=false;
  }
  if(!safe)continue;
  const direct=resolveGroundInterior({...c,edge:i});
  if(direct.shell)return {shell:direct.shell,note:'alternate provisional dry entrance; actual location/layout unverified'};
  if(c.approachFor(d))return {shell,note:'alternate provisional physical threshold steps; actual location/layout unverified'};
 }
 return null;
}
