/**
 * File: src/planet/buildingEntryContact.ts — shared finite doorway contact chart.
 * Purpose: use a single physical sample grid and frame identity for ground
 * thresholds, exterior stair plans and inward/outward clearance checks.
 * Responsibilities: frame validation, immutable numeric identity, bounded
 * station generation, exact oriented points and dry terrain datum conversion.
 * Non-responsibilities: route admission, source survey, mesh/registry ownership,
 * structural engineering, continuous collision or terrain mutation.
 * L3 pure construction; no persistent state or IO. Depends on ../constants.ts
 * and buildingDoorDefinition.ts type. Consumers buildingEntryPolicy.ts,
 * buildingEntryClearance.ts, buildingEntryApproachPlan.ts and its emitter.
 * Public validEntryFrame, entryFrameKey, entryWidthSamples, entryStations,
 * entryApproachPoint, sampleDryEntryTerrain. Units east/up/south metres,
 * WGS84 degrees, ASL. Deterministic; invalid input rejects, no silent clamping.
 * Grid limits: 128 width intervals, 128 station intervals, 8192 contact probes
 * per clearance gate; finite samples are not proof of continuous clearance.
 * Tests building-entry-admission.ts, building-entry-plan-contract.ts;
 * knowledge consolidated-repair-working.md and CHANGELOG.md. R39 candidate.
 */
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import type {DoorDefinition} from './buildingDoorDefinition.ts';
export const ENTRY_CONTACT_PROBE_LIMIT=8192;
const MAX_INTERVALS=128;
export type EntryPoint={x:number;z:number;y:number};

/** All geometry consumers require the same finite, oriented metre chart. */
export function validEntryFrame(d:DoorDefinition):boolean{
 return [d.width,d.height,d.floorY,d.lat,d.lon,d.my,d.mx,d.hinge.e,d.hinge.s,d.ux,d.uz].every(Number.isFinite)&&
  d.width>=.95&&d.height>=2.05&&Math.abs(d.lat)<=90&&Math.abs(d.lon)<=180&&
  d.my>0&&d.mx>0&&Math.abs(Math.hypot(d.ux,d.uz)-1)<=1e-8;
}

/** Bind a plan to its exact physical aperture, including any grade adjustment. */
export function entryFrameKey(d:DoorDefinition):string{
 if(!validEntryFrame(d))throw Error('Invalid entry frame: '+d.id);
 return JSON.stringify([d.id,d.hinge.e,d.hinge.s,d.ux,d.uz,d.width,d.height,d.floorY,d.lat,d.lon,d.my,d.mx]);
}

/** Retain historical positive/negative witnesses alongside uniformly bounded
 * samples. Exceeding a budget rejects instead of undersampling a wide opening. */
export function entryStations(start:number,end:number,spacing:number,required:readonly number[]=[]):number[]|null{
 if(![start,end,spacing,...required].every(Number.isFinite)||end<start||spacing<=0||required.some(x=>x<start||x>end))return null;
 const intervals=Math.max(1,Math.ceil((end-start)/spacing));
 if(intervals>MAX_INTERVALS)return null;
 return [...new Set([start,end,...required,...Array.from({length:intervals+1},(_,i)=>start+(end-start)*i/intervals)])].sort((a,b)=>a-b);
}

/** Include exact jambs, center, old offsets and maximum 20 cm spacing. */
export function entryWidthSamples(d:DoorDefinition,required:readonly number[]=[]):number[]|null{
 if(!validEntryFrame(d))return null;
 return entryStations(0,d.width,.20,[.08,d.width/2,d.width-.08,...required]);
}

/** The stair emitter and every threshold probe use identical local positions. */
export function entryApproachPoint(d:DoorDefinition,along:number,out:number,y:number):EntryPoint{
 return {x:d.hinge.e+d.ux*along-d.uz*out,z:d.hinge.s+d.uz*along+d.ux*out,y};
}

/** Preserve the existing local curvature-adjusted datum. Wet or invalid terrain
 * is unresolved, never silently replaced with a convenient elevation. */
export function sampleDryEntryTerrain(d:DoorDefinition,p:EntryPoint,sample:(lat:number,lon:number)=>number):number|null{
 const asl=sample(d.lat-p.z/d.my,d.lon+p.x/d.mx);
 if(!Number.isFinite(asl)||asl<0)return null;
 const y=asl-(p.x*p.x+p.z*p.z)/(2*WGS84_MEAN_RADIUS);
 return Number.isFinite(y)?y:null;
}
