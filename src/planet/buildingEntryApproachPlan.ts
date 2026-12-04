/**
 * File: src/planet/buildingEntryApproachPlan.ts — dry threshold grade and tread plan.
 * L3 deterministic read-only construction; owns no source, terrain, buffers or runtime state.
 * Depends on ../constants.ts, buildingEntryContact.ts and buildingDoorDefinition.ts (type only).
 * Consumers buildingEntryApproach.ts (compatibility API/emitter),
 * buildingAccessResolution.ts, buildingEntryAdmission.ts and tests listed below.
 * Public planEntryApproach, assertEntryApproach, entryApproachPoint,
 * EntryApproach, ENTRY_TREAD_M.
 * Units local east/up/south metres and WGS84 degrees/ASL; no IO or location policy.
 * Contract: fit a finite flight within the existing 2 m facade projection budget;
 * preserve the .18 m maximum riser and .36 m tread, include sampled landing clearance.
 * No excavation/fill, threshold relocation, envelope changes, accessibility or survey claim.
 * R39: bind flight to exact doorway chart; include the actual wall seam in dry
 * grade checks and bounded near-seam clearance. R38: bounded width/station grid (<=.20 m lateral, <=.09 m longitudinal),
 * exact toe-to-landing transition and per-tread side exposure. Invalid, wet,
 * buried, obstructed, budget-limited or insufficient-space samples reject the plan.
 * Bounded samples are not exhaustive continuous collision or foundation verification.
 * Tests tests/building-entry-vertical-access.ts, building-entry-contact-coverage.ts,
 * building-entry-side-contact.ts, building-entry-plan-contract.ts. R37 native PASS; R39 pending.
 * Knowledge consolidated-repair-working.md, CHANGELOG.md; R39 uncommitted candidate.
 */
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import {entryWidthSamples,entryApproachPoint,sampleDryEntryTerrain,entryFrameKey,validEntryFrame} from './buildingEntryContact.ts';
export {entryApproachPoint} from './buildingEntryContact.ts';
import type {DoorDefinition} from './buildingDoorDefinition.ts';
export const ENTRY_TREAD_M=.36;
const MAX_RISE_M=.18,MIN_RISE_M=.06,LANDING_MARGIN_M=.08,MAX_PROJECTION_M=2;

export type EntryApproach={count:number;baseY:number;rise:number;depth:number;bottomY:number;doorKey:string;
 // Each pair contains the minimum sampled grade on the two actual side faces.
 // The emitter also retains the prior conservative landing-relative guard.
 sideGroundMinY:readonly (readonly [number,number])[]};
type Terrain=(lat:number,lon:number)=>number;
type Clear=(e:number,z:number)=>boolean;
/** Determine a feasible tread count from actual available run, not an unrelated
 * four-step cap. The same 2 m road-clearance budget bounds all callers, including
 * permissive synthetic ones. Preserve existing per-riser and burial controls. */
export function planEntryApproach(d:DoorDefinition,clearance:number,sample:Terrain,clear:Clear):EntryApproach|null{
 if(!Number.isFinite(clearance)||clearance<0||!validEntryFrame(d))return null;
 const available=Math.min(clearance,MAX_PROJECTION_M);
 // Include the exact exterior sample beyond the last tread in the run budget.
 const maxCount=Math.floor((available-LANDING_MARGIN_M+1e-10)/ENTRY_TREAD_M);
 if(maxCount<2)return null;
 // The former five samples left untested strips even at ordinary door widths.
 // Bound the grid explicitly instead of silently dropping samples on wide doors.
 const along=entryWidthSamples(d);
 if(!along)return null;
 const near=along.map(a=>sampleDryEntryTerrain(d,entryApproachPoint(d,a,.35,0),sample));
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
  // Ground at the actual toe and the short transition must both be reachable.
  // Measuring only the far landing could hide a trench beside the last riser.
  const landingPoints=[depth,depth+LANDING_MARGIN_M/2,depth+LANDING_MARGIN_M]
   .flatMap(out=>along.map(a=>entryApproachPoint(d,a,out,0)));
  if(landingPoints.some(p=>!clear(p.x,p.z)))continue;
  const landing=landingPoints.map(p=>sampleDryEntryTerrain(d,p,sample));
  if(landing.some(v=>v===null))continue;
  const baseY=Math.min(...landing as number[]),rise=(d.floorY-baseY)/count;
  if(rise<MIN_RISE_M||rise>MAX_RISE_M||Math.max(...landing as number[])-baseY>.10)continue;
  let bottomY=baseY,valid=true;
  const sideGroundMinY:[number,number][]=[];
  // Reject burial, water and occupancy at every sampled tread station.
  for(let i=0;i<count&&valid;i++){
   const top=d.floorY-i*rise;
   // Sample quarter stations and actual first-tread seam. Only exact wall
   // contact is exempt from exterior occupancy; dry grade is always checked.
   const sideMin:[number,number]=[Infinity,Infinity];
   for(const out of [...(i===0?[0,.025,.06]:[i*ENTRY_TREAD_M]),(i+.25)*ENTRY_TREAD_M,
    (i+.5)*ENTRY_TREAD_M,(i+.75)*ENTRY_TREAD_M,(i+1)*ENTRY_TREAD_M]){
    for(const a of along){
     const p=entryApproachPoint(d,a,out,top),ground=sampleDryEntryTerrain(d,p,sample);
     if(ground===null||ground>top+.005||(out>0&&!clear(p.x,p.z))){valid=false;break;}
     bottomY=Math.min(bottomY,ground);
     // The outer sides need local exposure, not merely the landing datum.
     if(a===0)sideMin[0]=Math.min(sideMin[0],ground);
     if(a===d.width)sideMin[1]=Math.min(sideMin[1],ground);
    }
    if(!valid)break;
   }
   sideGroundMinY.push(sideMin);
  }
  if(valid)return {count,baseY,rise,depth,bottomY:bottomY-.04,sideGroundMinY,doorKey:entryFrameKey(d)};
 }
 return null;
}

/** Validate every field before any mesh/support write. A well-formed plan for
 * another doorway or pre-adjustment floor is not valid for this aperture. */
export function assertEntryApproach(d:DoorDefinition,p:EntryApproach):void{
 const maxCount=Math.floor((MAX_PROJECTION_M-LANDING_MARGIN_M)/ENTRY_TREAD_M);
 const invalid=()=>{throw Error('Invalid or stale entry approach plan: '+d.id);};
 if(!validEntryFrame(d)||!p||p.doorKey!==entryFrameKey(d)||
    ![p.count,p.baseY,p.rise,p.depth,p.bottomY].every(Number.isFinite)||
    !Number.isInteger(p.count)||p.count<2||p.count>maxCount||
    p.rise<MIN_RISE_M||p.rise>MAX_RISE_M||
    Math.abs(p.depth-p.count*ENTRY_TREAD_M)>1e-8||
    Math.abs(d.floorY-p.baseY-p.count*p.rise)>1e-8||p.bottomY>p.baseY-.04+1e-8||
    !Array.isArray(p.sideGroundMinY)||p.sideGroundMinY.length!==p.count)invalid();
 // Dry terrain cannot have negative ASL. Derive the lowest possible local
 // bottom from the finite flight/landing corners, rather than accept an
 // arbitrarily deep prism with otherwise consistent rise and count.
 const corners=[0,d.width].flatMap(a=>[0,p.depth+LANDING_MARGIN_M].map(out=>entryApproachPoint(d,a,out,0)));
 const maxRadiusSq=Math.max(...corners.map(v=>v.x*v.x+v.z*v.z));
 if(!Number.isFinite(maxRadiusSq)||p.bottomY< -maxRadiusSq/(2*WGS84_MEAN_RADIUS)-.04-1e-8)invalid();
 for(let i=0;i<p.count;i++){
  const pair=p.sideGroundMinY[i],top=d.floorY-i*p.rise;
  if(!Array.isArray(pair)||pair.length!==2||!pair.every(y=>Number.isFinite(y)&&y>=p.bottomY+.04-1e-8&&y<=top+.005+1e-8))invalid();
 }
}
