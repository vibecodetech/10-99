/**
 * File: src/planet/mappedBuildingEntrance.ts — mapped exterior door positioning.
 * L3 pure planning, no meshes/colliders, IO, access mechanics or survey.
 * Depends on buildingAperture.ts and ../world/buildingEntranceEvidence.ts.
 * Consumer chunkBuildingBuilder.ts. Public normalizeMappedWallRing,
 * selectMappedBuildingEntrance. Local east/south metres, WGS84 source degrees.
 * Only redundant collinear wall subdivisions are removed (1 micron numerical
 * tolerance). Original footprint, node IDs and source tags remain immutable.
 * Require unique main or ordinary ground-level entry; restrictions, ambiguous
 * positions, corners, unsupported leaf types and unsafe sizes stay unresolved.
 * Absent mapped entry is distinct from unresolved mapped entry; no alternate
 * guessed wall on failure. Missing size may use existing labelled estimate.
 * Tests building-native-entry.ts; knowledge consolidated-repair-working.md.
 * Status: uncommitted; no real-world entrance acceptance.
 */
import {doorInterval,type InteriorPoint} from './buildingAperture.ts';
import type {BuildingEntranceEvidence} from '../world/buildingEntranceEvidence.ts';
const EPS=1e-6;
/** Keep real corners, even short ones. Remove only a vertex lying on the finite
 * chord of its two neighbors, with forward direction and metric tolerance. */
export function normalizeMappedWallRing<P extends InteriorPoint>(input:readonly P[]):P[]{
 const ring=[...input];
 if(ring.length>3&&Math.hypot(ring[0].e-ring.at(-1)!.e,ring[0].s-ring.at(-1)!.s)<=EPS)ring.pop();
 let changed=true;
 while(changed&&ring.length>3){
  changed=false;
  for(let i=0;i<ring.length;i++){
   const a=ring[(i+ring.length-1)%ring.length],p=ring[i],b=ring[(i+1)%ring.length];
   const dx=b.e-a.e,dz=b.s-a.s,len=Math.hypot(dx,dz);
   if(len<=EPS)continue;
   const t=((p.e-a.e)*dx+(p.s-a.s)*dz)/len;
   if(t>EPS&&t<len-EPS&&Math.abs((p.e-a.e)*dz-(p.s-a.s)*dx)/len<=EPS){ring.splice(i,1);changed=true;break;}
  }
 }
 return ring;
}
export type MappedEntrancePlan={status:'absent'|'unresolved';note:string}|{status:'mapped';edge:number;centerM:number;widthM:number;heightM:number;note:string};
/** Select by explicit source semantics, then project the original source point
 * onto exactly one oriented finite wall. Never snap across a corner or offset
 * a corrected footprint to fit an old entrance. */
export function selectMappedBuildingEntrance(records:readonly BuildingEntranceEvidence[]|undefined,ring:readonly InteriorPoint[],project:(p:readonly [number,number])=>InteriorPoint,fallbackWidth:number,fallbackHeight:number):MappedEntrancePlan{
 if(!records?.length)return {status:'absent',note:'no mapped entrance'};
 const fail=(note:string):MappedEntrancePlan=>({status:'unresolved',note:'mapped entrance unresolved: '+note});
 const eligible=records.filter(r=>{
  const t=r.tags;
  return ['main','yes'].includes(t.entrance??'')&&(!t.level||t.level==='0')&&
   !['no','private','restricted'].includes(t.access??'')&&(!t.door||['yes','hinged'].includes(t.door));
 });
 const mains=eligible.filter(r=>r.tags.entrance==='main'),choices=mains.length?mains:eligible;
 if(choices.length!==1)return fail('no unique eligible ground entry');
 const r=choices[0];
 if((Object.hasOwn(r.tags,'width')&&r.widthM===null)||(Object.hasOwn(r.tags,'height')&&r.heightM===null))return fail('invalid explicit dimensions '+r.sourceNodeId);
 const widthM=r.widthM??fallbackWidth,heightM=r.heightM??fallbackHeight,p=project(r.coordinate);
 if(![widthM,heightM,p.e,p.s].every(Number.isFinite)||heightM<2.05)return fail('invalid opening dimensions');
 const matches:{edge:number;centerM:number}[]=[];
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],dx=b.e-a.e,dz=b.s-a.s,len=Math.hypot(dx,dz);
  if(len<=EPS)continue;
  const centerM=((p.e-a.e)*dx+(p.s-a.s)*dz)/len;
  if(Math.abs((p.e-a.e)*dz-(p.s-a.s)*dx)/len<=EPS&&doorInterval(len,widthM,centerM))matches.push({edge:i,centerM});
 }
 if(matches.length!==1)return fail('source point has no unique feasible finite wall');
 return {status:'mapped',...matches[0],widthM,heightM,note:'OSM entrance node '+r.sourceNodeId+'; '+(r.widthM!==null&&r.heightM!==null?'source dimensions':'missing dimensions estimated')+'; layout and access unverified'};
}
