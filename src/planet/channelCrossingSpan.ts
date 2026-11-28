/**
 * Purpose: clip transverse road segments to the finite channel footprint.
 * Responsibility: bound crossing geometry, not infer new crossings.
 * Dependencies: resolved waterway type. Pure deterministic calculation.
 */
import type {ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
export function clipRoadToChannel(ax:number,az:number,bx:number,bz:number,w:ResolvedWaterwaySegment):[number,number]|null{
 const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
 if(len<0.15||Math.abs((dx*w.ux+dz*w.uz)/len)>0.90)return null;
 let lo=0,hi=1;
 // Clip the line against both axes of the finite channel rectangle.
 const clip=(v:number,d:number,min:number,max:number)=>{
  if(Math.abs(d)<1e-8)return v>=min&&v<=max;
  const a=(min-v)/d,b=(max-v)/d;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));return lo<=hi;
 };
 const x=ax-w.a.e,z=az-w.a.s,pad=w.kind==='drain'?0.18:Math.min(0.45,w.halfW*0.4);
 if(!clip(x*w.ux+z*w.uz,dx*w.ux+dz*w.uz,-pad,w.len+pad))return null;
 if(!clip(x*w.nx+z*w.nz,dx*w.nx+dz*w.nz,-w.halfW-pad,w.halfW+pad))return null;
 return (hi-lo)*len>=0.15?[lo,hi]:null;
}
