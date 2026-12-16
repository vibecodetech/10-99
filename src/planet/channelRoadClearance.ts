/**
 * File: src/planet/channelRoadClearance.ts — finite retaining-wall clearance.
 * Purpose: identify actual bank/road footprint overlap, including short bridge approaches.
 * Responsibilities: intersect bank centre segments with expanded finite road rectangle.
 * Non-responsibilities: alter source geometry, infer crossings, grade decks or emit mesh.
 * Layer: L3 topology calculation; no state or IO.
 * Depends on: chunkCorridorTypes.ts (type). Consumers: channelCrossingOwnership.ts,
 * tests/channel-road-continuity.ts. Units: local east/south metres, normalized intervals.
 * Contract: both wall footprints included; only actual overlap produces a break.
 * v0.1.29: corridorBankRoadBreaks preserves rail clearance on observed median canals;
 * v0.1.31 uses normalized waterwayRailPolicy.ts evidence for any protected
 * waterway. Tests physical-corridor-surfaces.ts, waterway-rail-policy.ts.
 * v0.1.32 parallel road conflicts can be queried per bank; genuine crossing
 * cuts remain common. Tests road-dimension-policy.ts.
 * R235 uses bankClearanceWidth.ts; tests/canal-bank-seams.ts and r235-audit.md.
 * Limits: transverse common union may remove a slightly longer coping section;
 * grade separation and surveyed structural spans need independent validation.
 * Knowledge: recording-audit-register.md, CHANGELOG.md. Status: CI pending.
 * R237 integration and dependencies in artifacts/r237-audit.md and CHANGELOG.md.
 */
import type {ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
import {bankClearanceWidth} from './bankClearanceWidth.ts';
import {railForSegment} from '../world/waterwayRailPolicy.ts';
export function bankWallWidth(w:ResolvedWaterwaySegment):number{
  return w.kind==='river'?.85:w.kind==='drain'?.18:Math.min(.48,w.halfW*.45);
}
export function bankRoadBreaks(ax:number,az:number,bx:number,bz:number,halfClearance:number,w:ResolvedWaterwaySegment,bank?:'left'|'right'):Array<[number,number]>{
  const len=Math.hypot(bx-ax,bz-az);
  if(len<.05)return [];
  const ux=(bx-ax)/len,uz=(bz-az)/len,wall=bankWallWidth(w);
  const off=w.halfW+wall*.45;
  // Expand by the actual bank wall half-width, coping overhang and end tolerance.
  const pad=wall/2+.15,intervals:Array<[number,number]>=[];
  for(const side of [-1,1]){
    // Positive normal is right in east/south axes. A bank-specific query
    // must never remove an unobstructed opposite bank.
    if(bank&&bank!==(side===1?'right':'left'))continue;
    const x=w.a.e+side*w.nx*off-ax,z=w.a.s+side*w.nz*off-az;
    const dx=w.b.e-w.a.e,dz=w.b.s-w.a.s;
    let lo=0,hi=1;
    // Liang-Barsky clipping in road-aligned coordinates.
    const clip=(v:number,d:number,min:number,max:number)=>{
      if(Math.abs(d)<1e-9)return v>=min&&v<=max;
      const a=(min-v)/d,b=(max-v)/d;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));return lo<=hi;
    };
    if(!clip(x*ux+z*uz,dx*ux+dz*uz,-pad,len+pad))continue;
    if(!clip(-x*uz+z*ux,-dx*uz+dz*ux,-halfClearance-pad,halfClearance+pad))continue;
    if((hi-lo)*w.len>.01)intervals.push([lo,hi]);
  }
  return intervals;
}

/** R235: parallel concrete canal clearance uses actual pavement regardless
 * of rail evidence. Preserve transverse allowances and legacy non-canal rails.
 * Real sidewalk conflicts remain subject to physical reconstruction review. */
export function corridorBankRoadBreaks(ax:number,az:number,bx:number,bz:number,halfClearance:number,pavementHalfWidth:number,w:ResolvedWaterwaySegment,bank?:'left'|'right'):Array<[number,number]>{
 const len=Math.hypot(bx-ax,bz-az);
 if(len<.05)return [];
 // Structural concrete must not depend on the presence of rail evidence.
 const alignment=Math.abs(((bx-ax)*w.ux+(bz-az)*w.uz)/len);
 const width=bankClearanceWidth(w.kind,alignment,halfClearance,pavementHalfWidth,
  w.kind!=='canal'&&alignment>.90&&railForSegment(w)!==null);
 return bankRoadBreaks(ax,az,bx,bz,width,w,bank);
}
