/**
 * File: src/planet/roadDashIntervals.ts — physically continuous road paint phase.
 * L3 pure presentation policy; no traffic rules, geometry, source survey or IO.
 * Depends on none; consumer chunkRoadMarkings.ts; tests/road-grade-continuity.ts.
 * Public roadDashIntervals; distances in local horizontal metres along one way.
 * Intersect periodic dash intervals with the allowed segment window; keep short
 * positive fragments so tessellation does not introduce gaps inside a dash.
 * No phase continuity across separate source ways, no surveyed dash placement.
 * Deterministic; invalid inputs throw. Knowledge world-reconstruction.md;
 * CHANGELOG v0.1.45-alpha. Candidate; validation pending.
 */
export function roadDashIntervals(startM:number,endM:number,arcStartM:number,dashM:number,gapM:number):Array<[number,number]>{
 if(![startM,endM,arcStartM,dashM,gapM].every(Number.isFinite)||startM<0||endM<startM||arcStartM<0||dashM<=0||gapM<=0)throw RangeError('Invalid road dash interval');
 const period=dashM+gapM,globalStart=arcStartM+startM,globalEnd=arcStartM+endM;
 const result:Array<[number,number]>=[];
 // Start from the way-wide period containing the allowed window, including a
 // partial dash that began on the preceding mesh segment.
 for(let i=Math.floor(globalStart/period);i*period<globalEnd;i++){
  const a=Math.max(globalStart,i*period),b=Math.min(globalEnd,i*period+dashM);
  if(b-a>1e-6)result.push([a-arcStartM,b-arcStartM]);
 }
 return result;
}
