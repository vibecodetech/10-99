/**
 * File: src/planet/buildingEntryClearance.ts — shared checked doorway access.
 * L3 read-only samples, no rendering, physics registration, survey or IO.
 * Depends on buildingDoorGeometry.ts (type), buildingAperture.ts (type),
 * propBuildingClearance.ts; consumers buildingAlternateEntry.ts and
 * chunkBuildingBuilder.ts. Local metres, WGS84 ASL. Deterministic.
 * Exterior dry samples and finite inward sweep reserve match prior alternate
 * entry policy; source-backed entries must satisfy the same policy. This is
 * bounded sampling, not exhaustive collision or legal/accessibility approval.
 * Tests building-ground-access.ts, building-native-entry-mesh.ts;
 * knowledge consolidated-repair-working.md. Status uncommitted.
 */
import type {DoorDefinition} from './buildingDoorGeometry.ts';
import type {InteriorPoint} from './buildingAperture.ts';
import {pointInLocalRing} from './propBuildingClearance.ts';
export function checkedBuildingEntryClearance(d:DoorDefinition,ring:readonly InteriorPoint[],clearance:number,sampleElevation:(lat:number,lon:number)=>number,clear:(e:number,z:number)=>boolean):boolean{
 if(!Number.isFinite(clearance)||clearance<.65)return false;
 const own=ring.map(p=>({x:p.e,z:p.s}));
 // Keep the entire sampled external route outside the building and dry.
 for(const fraction of [.08,.5,.92])for(const out of [.22,.45,.65]){
  const e=d.hinge.e+d.ux*d.width*fraction-d.uz*out,z=d.hinge.s+d.uz*d.width*fraction+d.ux*out;
  const asl=sampleElevation(d.lat-z/d.my,d.lon+e/d.mx);
  if(!Number.isFinite(asl)||asl<0||pointInLocalRing(e,z,own)||!clear(e,z))return false;
 }
 // Reserve a sampled inward opening zone in the actual finite footprint.
 for(const fraction of [.15,.5,.85])for(const inward of [.22,d.width*.5,d.width]){
  const e=d.hinge.e+d.ux*d.width*fraction+d.uz*inward,z=d.hinge.s+d.uz*d.width*fraction-d.ux*inward;
  if(!pointInLocalRing(e,z,own)||!clear(e,z))return false;
 }
 return true;
}
