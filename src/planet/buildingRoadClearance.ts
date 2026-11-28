/**
 * File: src/planet/buildingRoadClearance.ts — provisional facade projection clearance.
 * Responsibilities: index finite road centrelines, compute conservative distance
 * to estimated carriageway and identified Albert mapped sidewalk envelopes at entrance samples.
 * Non-responsibilities: move source footprints, survey boundaries, alter road width,
 * guarantee accessibility or classify balconies. Layer L3 construction, read-only.
 * Depends on: src/planet/chunkCorridorTypes.ts, src/world/worldRegistryTypes.ts,
 * src/world/albertStreetEvidence.ts. Consumer: src/planet/chunkBuildingBuilder.ts.
 * Public: buildFacadeClearance. Lifecycle: transient index per building batch.
 * Units: local east/south metres. Deterministic; finite spatial grid.
 * Contract: explicit widths respected by shared road resolver; no invented parcels.
 * Optional protectPaths includes all mapped pedestrian corridors for new step placement.
 * Tests building-openings.ts; CHANGELOG.md v0.1.17-alpha.
 * Limits: centerline capsule estimate, not exact road miter/sidewalk/building intersection;
 * street-facing wall conflicts remain separate. Tests: tests/urban-engine-continuity.ts,
 * tests/albert-street-evidence.ts. CHANGELOG.md (0.1.9-alpha).
 * Knowledge: recording-audit-register.md. Status: provisional; validation pending.
 */
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
import {isAlbertMappedSidewalk} from '../world/albertStreetEvidence.ts';
import {getEffectiveRoadWidth,pointToSegmentDist2D} from './chunkCorridorTypes.ts';
type Segment={ax:number;az:number;bx:number;bz:number;half:number};
const CELL=32,MAX_PROJECTION=2;
export function buildFacadeClearance(roads:readonly NarcoRoad[],lat:number,lon:number,my:number,mx:number,protectPaths=false){
  const cells=new Map<string,Segment[]>();
  // Protect the two positively identified mapped Albert sidewalks as well as
  // carriageways. Other paths and grade-separated bridges retain prior behavior.
  for(const r of roads){
    if(r.bridge||(!protectPaths&&['footway','path','steps','cycleway','pedestrian'].includes(r.highway)&&!isAlbertMappedSidewalk(r)))continue;
    for(let i=1;i<r.coords.length;i++){
      const a=r.coords[i-1],b=r.coords[i];
      const s={ax:(a[1]-lon)*mx,az:-(a[0]-lat)*my,bx:(b[1]-lon)*mx,bz:-(b[0]-lat)*my,half:getEffectiveRoadWidth(r)/2};
      const pad=s.half+MAX_PROJECTION+.25;
      for(let x=Math.floor((Math.min(s.ax,s.bx)-pad)/CELL);x<=Math.floor((Math.max(s.ax,s.bx)+pad)/CELL);x++)
      for(let z=Math.floor((Math.min(s.az,s.bz)-pad)/CELL);z<=Math.floor((Math.max(s.az,s.bz)+pad)/CELL);z++){
        const key=x+'_'+z,list=cells.get(key)??[];list.push(s);cells.set(key,list);
      }
    }
  }
  return (x:number,z:number,dirX:number,dirZ:number,halfEntrance:number):number=>{
    // Distance is a conservative bound for any outward direction. Sample the
    // whole entrance width at <=25 cm, reserving another 25 cm clearance.
    const n=Math.max(1,Math.ceil(halfEntrance*2/.25));let available=MAX_PROJECTION;
    for(let i=0;i<=n;i++){
      const offset=-halfEntrance+2*halfEntrance*i/n,px=x+dirX*offset,pz=z+dirZ*offset;
      for(const s of cells.get(Math.floor(px/CELL)+'_'+Math.floor(pz/CELL))??[]){
        available=Math.min(available,pointToSegmentDist2D(px,pz,s.ax,s.az,s.bx,s.bz).dist-s.half-.25);
      }
    }
    return Math.max(0,available);
  };
}
