/**
 * File: src/planet/buildingGradeSampling.ts — bounded footprint terrain probes.
 * L3 read-only sampling; no geometry, floor policy, source mutation or IO.
 * Depends on three, buildingInteriorShell.ts; consumer buildingInteriorGrade.ts.
 * Public sampleBuildingGrade; local metres. Target <=4 m triangle spacing,
 * cap 24 subdivisions and 8192 unique probes; explicitly flag incomplete coverage.
 * Deterministic centimetre deduplication, only sample inside footprint.
 * Not a survey or exhaustive terrain clearance proof. Tests building-ground-access.ts.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.46-alpha. Candidate.
 */
import {ShapeUtils,Vector2} from 'three';
import type {InteriorPoint} from './buildingInteriorShell.ts';
export const BUILDING_GRADE_MAX_STEPS=24;
export const BUILDING_GRADE_MAX_SAMPLES=8192;
export function sampleBuildingGrade(ring:readonly InteriorPoint[],sample:(e:number,z:number)=>void){
 const triangles=ShapeUtils.triangulateShape(ring.map(p=>new Vector2(p.e,p.s)),[]);
 const seen=new Set<string>();let limited=false;
 // Keep every probe on a real triangulated face, not the bounding rectangle.
 for(const [i,j,k] of triangles){
  const a=ring[i],b=ring[j],c=ring[k];
  const length=Math.max(Math.hypot(a.e-b.e,a.s-b.s),Math.hypot(a.e-c.e,a.s-c.s),Math.hypot(b.e-c.e,b.s-c.s));
  const requested=Math.max(2,Math.ceil(length/4)),n=Math.min(BUILDING_GRADE_MAX_STEPS,requested);
  if(requested>n)limited=true;
  for(let u=0;u<=n;u++)for(let v=0;v<=n-u;v++){
   const x=u/n,y=v/n,e=a.e+(b.e-a.e)*x+(c.e-a.e)*y,z=a.s+(b.s-a.s)*x+(c.s-a.s)*y;
   const key=Math.round(e*100)+','+Math.round(z*100);
   if(seen.has(key))continue;
   if(seen.size>=BUILDING_GRADE_MAX_SAMPLES)return {sampleCount:seen.size,triangleCount:triangles.length,limited:true};
   seen.add(key);sample(e,z);
  }
 }
 return {sampleCount:seen.size,triangleCount:triangles.length,limited};
}
