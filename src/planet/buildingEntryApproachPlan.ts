/**
 * File: src/planet/buildingEntryApproachPlan.ts — dry threshold grade and tread plan.
 * L3 deterministic read-only construction; owns no source, terrain, buffers or runtime state.
 * Depends on ../constants.ts and buildingDoorDefinition.ts (type only).
 * Consumers buildingEntryApproach.ts (compatibility API/emitter), tests/building-entry-vertical-access.ts.
 * Public planEntryApproach, entryApproachPoint, EntryApproach, ENTRY_TREAD_M.
 * Units local east/up/south metres and WGS84 degrees/ASL; no IO or location policy.
 * Contract: fit a finite flight within the existing 2 m facade projection budget;
 * preserve the .18 m maximum riser and .36 m tread, include sampled landing clearance.
 * No excavation/fill, threshold relocation, envelope changes, accessibility or survey claim.
 * Invalid, wet, buried, obstructed or insufficient-space samples reject the plan.
 * Bounded samples are not exhaustive continuous collision or foundation verification.
 * Knowledge consolidated-repair-working.md, CHANGELOG.md; v0.1.122-alpha R37 candidate.
 */
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import type {DoorDefinition} from './buildingDoorDefinition.ts';
export const ENTRY_TREAD_M=.36;
const MAX_RISE_M=.18,MIN_RISE_M=.06,LANDING_MARGIN_M=.08,MAX_PROJECTION_M=2;
export type EntryApproach={count:number;baseY:number;rise:number;depth:number;bottomY:number};
type Terrain=(lat:number,lon:number)=>number;
type Clear=(e:number,z:number)=>boolean;
type Point={x:number;z:number;y:number};

/** Shared oriented point calculation: the emitter must use the same footprint. */
export function entryApproachPoint(d:DoorDefinition,along:number,out:number,y:number):Point{
 return {x:d.hinge.e+d.ux*along-d.uz*out,z:d.hinge.s+d.uz*along+d.ux*out,y};
}
function terrain(d:DoorDefinition,p:Point,sample:Terrain):number|null{
 const asl=sample(d.lat-p.z/d.my,d.lon+p.x/d.mx);
 if(!Number.isFinite(asl)||asl<0)return null;
 return asl-(p.x*p.x+p.z*p.z)/(2*WGS84_MEAN_RADIUS);
}
/** Determine a feasible tread count from actual available run, not an unrelated
 * four-step cap. The same 2 m road-clearance budget bounds all callers, including
 * permissive synthetic ones. Preserve existing per-riser and burial controls. */
export function planEntryApproach(d:DoorDefinition,clearance:number,sample:Terrain,clear:Clear):EntryApproach|null{
 if(![clearance,d.width,d.floorY,d.lat,d.lon,d.my,d.mx,d.hinge.e,d.hinge.s,d.ux,d.uz].every(Number.isFinite)||
    clearance<0||d.width<.95||d.my<=0||d.mx<=0||Math.abs(Math.hypot(d.ux,d.uz)-1)>1e-8)return null;
 const available=Math.min(clearance,MAX_PROJECTION_M);
 // Include the exact exterior sample beyond the last tread in the run budget.
 const maxCount=Math.floor((available-LANDING_MARGIN_M+1e-10)/ENTRY_TREAD_M);
 if(maxCount<2)return null;
 // Sample both actual edges, inset edge witnesses and center. Do not approve
 // an obstructed or submerged edge because the center is dry.
 const along=[0,.08,d.width/2,d.width-.08,d.width];
 const near=along.map(a=>terrain(d,entryApproachPoint(d,a,.35,0),sample));
 if(near.some(v=>v===null))return null;
 const nearRise=d.floorY-Math.min(...near as number[]);
 // Direct low thresholds remain the responsibility of buildingEntryPolicy.
 // Bound local foundation exposure by the global projection budget, not the
 // shorter caller run. A rising exterior grade can reduce the actual rise
 // to the landing even if the nearby terrain is lower.
 const maxNearRise=Math.floor((MAX_PROJECTION_M-LANDING_MARGIN_M)/ENTRY_TREAD_M)*MAX_RISE_M;
 if(nearRise<=.25||nearRise>maxNearRise)return null;
 for(let count=2;count<=maxCount;count++){
  const depth=count*ENTRY_TREAD_M;
  const outerPoints=along.map(a=>entryApproachPoint(d,a,depth+LANDING_MARGIN_M,0));
  // The sampled landing must be clear as well as dry, not just the treads.
  if(outerPoints.some(p=>!clear(p.x,p.z)))continue;
  const outer=outerPoints.map(p=>terrain(d,p,sample));
  if(outer.some(v=>v===null))continue;
  const baseY=Math.min(...outer as number[]),rise=(d.floorY-baseY)/count;
  if(rise<MIN_RISE_M||rise>MAX_RISE_M||Math.max(...outer as number[])-baseY>.10)continue;
  let bottomY=baseY,valid=true;
  // Reject burial, water and occupancy at every sampled tread station.
  for(let i=0;i<count&&valid;i++){
   const top=d.floorY-i*rise;
   for(const out of [Math.max(.06,i*ENTRY_TREAD_M),(i+.5)*ENTRY_TREAD_M,(i+1)*ENTRY_TREAD_M]){
    for(const a of along){
     const p=entryApproachPoint(d,a,out,top),ground=terrain(d,p,sample);
     if(ground===null||ground>top+.005||!clear(p.x,p.z)){valid=false;break;}
     bottomY=Math.min(bottomY,ground);
    }
    if(!valid)break;
   }
  }
  if(valid)return {count,baseY,rise,depth,bottomY:bottomY-.04};
 }
 return null;
}
