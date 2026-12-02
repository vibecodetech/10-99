/**
 * File: src/planet/corridorPropClearance.ts
 * Purpose: Reject procedural objects in transportation footprints.
 * Responsibilities: Finite segment distances, roundabout and junction clearance.
 * Non-responsibilities: Surveyed placement, true polygon clipping, collision registration.
 * Layer/state ownership: local gameplay/engineering; no authoritative backend.
 * Depends on: chunkCorridorTypes.ts
 * Depended on by: chunkUrbanPropsBuilder.ts, tests/dump-truck.ts
 * Public surface/contracts: corridorPropClear
 * Units: construction-plane metres
 * Determinism/lifecycle: deterministic for fixed inputs; caller owns state and disposal.
 * Failure modes/limitations: Conservative exclusion; no global neighbour geometry beyond supplied resolved corridor.
 * Tests: tests/dump-truck.ts
 * Knowledge/decision/changelog: .aistudio/knowledge/project_engineering_reference/artifacts/dump-truck.md.
 * Status: implemented source; exact-build validation pending.
 */
import {pointInMeasuredPavement} from './measuredCorridorPavements.ts';
import {pointToSegmentDist2D,type ResolvedChunkCorridor} from './chunkCorridorTypes.ts';
export function corridorPropClear(corridor:ResolvedChunkCorridor|undefined,x:number,z:number,radius:number):boolean{
 if(!corridor)return false;
 // The observed apron and dry road gaps are vehicle space, not tree/lamp placement.
 if(corridor.measuredPavements?.some(p=>pointInMeasuredPavement(p,x,z,radius)))return false;
 // All neighbouring road ribbons, including footpaths and roundabout arms,
 // reserve their surface plus conservative shoulder space.
 for(const r of corridor.roads)for(let i=0;i<r.pts.length-1;i++){
  const a=r.pts[i],b=r.pts[i+1];
  const h=Math.max(r.halfW,r.medianLaneProfile?.halfWidths[i]??0,r.medianLaneProfile?.halfWidths[i+1]??0);
  if(pointToSegmentDist2D(x,z,a.e,a.s,b.e,b.s).dist<=h+radius)return false;
 }
 for(const n of corridor.junctions.values())if(n.count>=2&&Math.hypot(x-n.e,z-n.s)<=n.maxHalfW*1.1+radius)return false;
 for(const r of corridor.roundabouts){
  const d=Math.hypot(x-r.info.cx,z-r.info.cz);
  if(d>=r.innerRadiusM-radius&&d<=r.outerRadiusM+radius)return false;
 }
 return true;
}
