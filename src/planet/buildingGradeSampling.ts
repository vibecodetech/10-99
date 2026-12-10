/**
 * File: src/planet/buildingGradeSampling.ts — bounded footprint terrain probes.
 * L3 read-only sampling; no geometry emission, floor policy, source mutation or IO.
 * Depends on civilFootprintGeometry.ts and buildingAperture.ts (types);
 * consumer buildingInteriorGrade.ts; tests/building-ground-access.ts.
 * Public sampleBuildingGrade; local east/south metres. Longest-edge subdivision
 * to <=4 m; cap 8192 leaf triangles and unique probes. Incomplete coverage fails closed.
 * Deterministic centimetre deduplication, only sample inside footprint.
 * Not a survey or exhaustive terrain clearance proof. Invalid rings unresolved.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.117-alpha. Candidate.
 */
import {triangulateCivilRing,type CivilTriangle} from './civilFootprintGeometry.ts';
import type {InteriorPoint} from './buildingAperture.ts';
export const BUILDING_GRADE_MAX_TRIANGLES=8192;
export const BUILDING_GRADE_MAX_SAMPLES=8192;
export function sampleBuildingGrade(ring:readonly InteriorPoint[],sample:(e:number,z:number)=>void){
 // Triangulate the finite source footprint; reject invalid boundaries before sampling.
 let pending:CivilTriangle[];
 try{pending=triangulateCivilRing(ring.map(p=>({x:p.e,z:p.s})));}
 catch(error){return {sampleCount:0,triangleCount:0,limited:false,invalidBoundary:String(error)};}
 const triangleCount=pending.length,seen=new Set<string>();let leaves=0;
 const result=(limited:boolean)=>({sampleCount:seen.size,triangleCount,limited,invalidBoundary:null});
 const distance=(a:CivilTriangle[number],b:CivilTriangle[number])=>Math.hypot(a.x-b.x,a.z-b.z);
 while(pending.length){
  // Bound actual subdivision work rather than rejecting a long initial edge.
  if(leaves+pending.length>BUILDING_GRADE_MAX_TRIANGLES)return result(true);
  const t=pending.pop()!,lengths=[distance(t[0],t[1]),distance(t[1],t[2]),distance(t[2],t[0])];
  const i=lengths.indexOf(Math.max(...lengths));
  if(lengths[i]>4){
   const a=t[i],b=t[(i+1)%3],c=t[(i+2)%3],m={x:(a.x+b.x)/2,z:(a.z+b.z)/2};
   pending.push([a,m,c],[m,b,c]);continue;
  }
  leaves++;
  // All leaf vertices are interior/boundary points; never sample bounding-box water.
  for(const p of t){
   const key=Math.round(p.x*100)+','+Math.round(p.z*100);
   if(seen.has(key))continue;
   if(seen.size>=BUILDING_GRADE_MAX_SAMPLES)return result(true);
   seen.add(key);sample(p.x,p.z);
  }
 }
 return result(false);
}
