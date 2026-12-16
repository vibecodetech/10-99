/**
 * src/planet/channelFoundationTransitions.ts — retained bank foundation grading.
 * L3 pure station and bottom calculations. Depends on continuousChannelTerrain.ts
 * and waterwayJunctionOpenings.ts (type). Consumer chunkChannelGeometry.ts;
 * tests/continuous-channel-terrain.ts. Legacy ASL/local metres, normalized stations.
 * No mesh allocation, source edits, stage change, collision or wall creation.
 * Only already-retained spans can be subdivided. Deterministic, bounded 2 m
 * transition; no survey claim. Invalid stations/length/bed fail explicitly.
 * R242 candidate; artifacts/r242-terrain-integrity-audit.md, CHANGELOG.md.
 */
import {junctionFoundationBottom} from './continuousChannelTerrain.ts';
import type {JunctionFoundationCut} from './waterwayJunctionOpenings.ts';

/** Insert finite taper breakpoints only within a retained bank interval.
 * Quarter-metre target is unnecessary: four 0.5 m chords approximate 2 m cubic. */
export function foundationStations(lo:number,hi:number,len:number,cuts:readonly JunctionFoundationCut[]):number[]{
 if(![lo,hi,len].every(Number.isFinite)||lo<0||hi>1||hi<=lo||len<=0)throw RangeError('Invalid retained foundation span');
 const stations=new Set([lo,hi]);
 for(const c of cuts){
  if(![c.lo,c.hi,c.bedAsl].every(Number.isFinite)||c.lo<0||c.hi>1||c.hi<=c.lo)throw RangeError('Invalid deeper junction cut');
  for(const [end,sign] of [[c.lo,-1],[c.hi,1]]){
   for(let k=0;k<=4;k++){
    const t=end+sign*k*.5/len;
    if(t>lo+1e-8&&t<hi-1e-8)stations.add(t);
   }
  }
 }
 const sorted=[...stations].sort((a,b)=>a-b);
 // Different contacts can produce nearly equal station values; keep stable
 // physical endpoints and avoid degenerate millimetre-scale prism fragments.
 return sorted.filter((t,i)=>i===0||i===sorted.length-1||(t-sorted[i-1])*len>1e-5&&(hi-t)*len>1e-5);
}

/** Take the lower finite constraint at overlap; never raise the original base. */
export function foundationBottomAt(base:number,t:number,len:number,curveDrop:number,cuts:readonly JunctionFoundationCut[]):number{
 if(![base,t,len,curveDrop].every(Number.isFinite)||t<0||t>1||len<=0)throw RangeError('Invalid foundation station');
 let bottom=base;
 for(const c of cuts){
  const distance=Math.max(c.lo-t,t-c.hi,0)*len;
  bottom=Math.min(bottom,junctionFoundationBottom(base,c.bedAsl-curveDrop,distance));
 }
 return bottom;
}
