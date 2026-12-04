/**
 * File: src/planet/buildingEntryPolicy.ts — planetary ground interior eligibility.
 * L3 read-only construction; owns direct threshold grade admission, not source,
 * surveyed entry, rooms, raised approaches, stairs, elevators or runtime state.
 * Depends on buildingAperture.ts, buildingDoorDefinition.ts and buildingEntryContact.ts.
 * Consumers buildingEntryAdmission.ts and buildingInteriorGrade.ts;
 * legacy preliminary test callers retain resolveGroundInterior.
 * Public resolveGroundInterior (preliminary three-point screen),
 * resolveCheckedGroundInterior (required full grade admission); local metres, WGS84 degrees, ASL. Deterministic, no IO.
 * The historical three-probe API remains a cheap preliminary screen, not
 * final physical admission. Production callers use the checked API.
 * R39: sample full doorway width and finite approach to .35m, retain historical
 * three witnesses and original -.10m/.25m rise bounds. Wet, invalid, buried,
 * excessively raised or budget-limited contact retains a solid proxy.
 * Occupancy and road clearance are separate caller checks; no name/region gate.
 * Tests reality-first.ts, building-ground-access.ts, building-native-entry.ts,
 * building-entry-admission.ts. Knowledge consolidated-repair-working.md; CHANGELOG.md.
 * Status candidate; bounded sampled clearance, not accessibility or owner acceptance.
 */
import {doorInterval,createInteriorShell,type InteriorPoint,type InteriorShell} from './buildingAperture.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import {createEntryDoor} from './buildingDoorDefinition.ts';
import {entryWidthSamples,entryStations,entryApproachPoint,sampleDryEntryTerrain,ENTRY_CONTACT_PROBE_LIMIT} from './buildingEntryContact.ts';
type Input={ring:readonly InteriorPoint[];edge:number;floorY:number;ceilingY:number;lat:number;lon:number;my:number;mx:number;name:string;doorWidth:number;doorHeight:number;doorCenterM?:number;sampleElevation:(lat:number,lon:number)=>number};
/** Preliminary three-point screen; never sufficient to authorize occupied space. */
export function resolveGroundInterior(c:Input):{shell:InteriorShell|null;note:string}{
 const shell=createInteriorShell(c.ring,c.edge,c.floorY,c.ceilingY,c.lat,c.lon,c.my,c.mx,c.name,c.doorWidth,c.doorHeight,c.doorCenterM);
 if(!shell)return {shell:null,note:'opening/headroom unresolved; solid proxy retained'};
 const a=c.ring[c.edge],b=c.ring[(c.edge+1)%c.ring.length],dx=b.e-a.e,dz=b.s-a.s,len=Math.hypot(dx,dz);
 const center=doorInterval(len,shell.doorWidth,shell.doorCenterM)!.center;
 // Check three points outside the actual shared doorway. The 0.25 m threshold
 // remains below existing 0.32 m ground reach; not an accessibility standard.
 for(const t of [-.4,0,.4]){
   const e=a.e+dx/len*(center+c.doorWidth*t)-dz/len*.35;
   const z=a.s+dz/len*(center+c.doorWidth*t)+dx/len*.35;
   const asl=c.sampleElevation(c.lat-z/c.my,c.lon+e/c.mx);
   // A low sill is not safe access if its exterior sample is submerged.
   if(!Number.isFinite(asl)||asl<0)return {shell:null,note:'wet/invalid threshold; solid proxy retained'};
   const terrain=asl-(e*e+z*z)/(2*WGS84_MEAN_RADIUS);
   const rise=c.floorY-terrain;
   if(!Number.isFinite(rise)||rise<-.1||rise>.25)return {shell:null,note:'threshold/vertical approach unresolved; solid proxy retained'};
 }
 return {shell,note:'provisional ground shell; entrance/layout and vertical access unverified'};
}

/** Full bounded direct-contact admission after the cheap preliminary screen. */
export function resolveCheckedGroundInterior(c:Input):{shell:InteriorShell|null;note:string}{
 // Keep the cheap historical grade witnesses as an early rejection only.
 const preliminary=resolveGroundInterior(c),shell=preliminary.shell;
 if(!shell)return preliminary;
 const door=createEntryDoor('direct-threshold',c.ring,shell);
 const along=entryWidthSamples(door,[.1*door.width,.9*door.width]);
 const stations=entryStations(0,.35,.09,[.025,.06]);
 // The actual seam is sampled as terrain, not as an exterior occupancy point.
 // Preserve the old .35m station and three fractions as exact witnesses.
 if(!along||!stations||along.length*stations.length>ENTRY_CONTACT_PROBE_LIMIT)
  return {shell:null,note:'threshold sampling invalid/budget-limited; solid proxy retained'};
 for(const out of stations)for(const a of along){
  const terrain=sampleDryEntryTerrain(door,entryApproachPoint(door,a,out,0),c.sampleElevation);
  if(terrain===null)return {shell:null,note:'wet/invalid threshold; solid proxy retained'};
  const rise=c.floorY-terrain;
  // Keep the prior direct threshold bounds; a higher step needs a real flight.
  if(!Number.isFinite(rise)||rise<-.1||rise>.25)return {shell:null,note:'threshold/vertical approach unresolved; solid proxy retained'};
 }
 return {shell,note:'provisional ground shell; sampled threshold grade checked; entrance/layout unverified'};
}
