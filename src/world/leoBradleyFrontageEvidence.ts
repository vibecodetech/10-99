/**
 * File: src/world/leoBradleyFrontageEvidence.ts — source-guarded library public frontage.
 * L2 evidence; no mesh, survey, source mutation, persistent state or IO.
 * Depends on worldRegistryTypes.ts. Consumer chunkBuildingBuilder.ts.
 * Public leoBradleyPublicFrontage; WGS84 source degrees and local east/south metres.
 * Owner Street View recording 145300 00:45–00:51 (May 2024 imagery) shows
 * central public entrance looking toward Princess Margaret Drive, east of
 * the archived library ring. Do not choose the rear service lane instead.
 * Exact archived footprint guard; changed source returns null. Preserve
 * original dimensions; orientation is inferred from source + imagery,
 * not a surveyed door location, height, interior or architectural plan.
 * Tests library-concrete-frontage.ts; recording-audit-register.md; CHANGELOG v0.1.49.
 * Candidate, owner acceptance pending.
 */
import type {NarcoBuilding} from './worldRegistryTypes.ts';
const original=[[17.506225,-88.196807],[17.505937,-88.1968],[17.505941,-88.196639],[17.506229,-88.196646],[17.506225,-88.196807]];
export function leoBradleyPublicFrontage(b:NarcoBuilding,ring:readonly {e:number;s:number}[]):number|null{
 if(b.id!=='b_295700590'||b.name!=='Leo Bradley Library'||b.footprint.length!==original.length||
    b.footprint.some((p,i)=>p[0]!==original[i][0]||p[1]!==original[i][1]))return null;
 let best=-1,index=-1;
 // Builder normalizes clockwise rings: outward east component is -dz/len.
 // Only the east-facing long wall is consistent with the main street view.
 for(let i=0;i<ring.length;i++){
  const a=ring[i],q=ring[(i+1)%ring.length],dx=q.e-a.e,dz=q.s-a.s,len=Math.hypot(dx,dz);
  if(len<3.2)continue;
  const east=-dz/len;
  if(east>.9&&east>best){best=east;index=i;}
 }
 return index>=0?index:null;
}
