/**
 * File: src/planet/buildingEntryPolicy.ts — planetary ground interior eligibility.
 * Responsibility: evaluate opening and terrain threshold, never remove unsafe collision.
 * Non-responsibilities: surveyed entry, rooms, raised approaches, stairs, elevators.
 * L3 read-only construction. Depends on buildingAperture.ts, ../constants.ts.
 * Consumer chunkBuildingBuilder.ts. Public resolveGroundInterior.
 * Units: local metres, WGS84 degrees, ASL estimate. Deterministic sample callback; no IO.
 * Invariant: no name/region gate. Failure: explicit reason, solid proxy remains.
 * Tests: tests/reality-first.ts, tests/building-ground-access.ts; alternate entry consumer
 * buildingAlternateEntry.ts. v0.1.46 reject wet threshold samples. Knowledge world-reconstruction.md; CHANGELOG.md.
 * Status: experimental; no owner acceptance.
 */
import {doorInterval,createInteriorShell,type InteriorPoint,type InteriorShell} from './buildingAperture.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';
type Input={ring:readonly InteriorPoint[];edge:number;floorY:number;ceilingY:number;lat:number;lon:number;my:number;mx:number;name:string;doorWidth:number;doorHeight:number;doorCenterM?:number;sampleElevation:(lat:number,lon:number)=>number};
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
