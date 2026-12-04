/**
 * File: src/planet/buildingFoundationSkirt.ts — emit approved dry foundation faces.
 * Purpose: close sampled exposed slab perimeter with matching finite collision.
 * Responsibilities: consume buildingFoundationPlan.ts and append exactly the
 * approved two triangles and barrier for each finite face; report unresolved
 * versus grounded intervals. Non-responsibilities: grade sampling, structural
 * bearing, terrain edits, water fill, excavation, renderer or runtime ownership.
 * Layer L3 construction; caller owns arrays. Depends on buildingFoundationPlan.ts,
 * buildingAperture.ts (types), buildingTriangleBuffer.ts, meshPrimitiveBuffers.ts
 * and worldCollisionSystem.ts (types). Consumer chunkBuildingBuilder.ts.
 * Public emitDryFoundationSkirt; local east/up/south metres, WGS84 ASL.
 * Deterministic, no IO. Shared face endpoints preserve aperture and mesh/barrier
 * parity; budget-limited plans emit nothing and report explicit status.
 * Tests tests/building-foundation-skirt.ts, building-foundation-continuity.ts,
 * building-entry-vertical-access.ts. Knowledge consolidated-repair-working.md;
 * CHANGELOG.md. R41 candidate; sampled terrain is not a survey or bearing proof.
 */
import type {InteriorPoint,InteriorShell} from './buildingAperture.ts';
import type {PosNormUvColBuf} from './meshPrimitiveBuffers.ts';
import type {BarrierSegmentCollider} from './worldCollisionSystem.ts';
import {pushColoredTri} from './buildingTriangleBuffer.ts';
import {planDryFoundation} from './buildingFoundationPlan.ts';

const color=[.49,.47,.44] as const;
export function emitDryFoundationSkirt(buf:PosNormUvColBuf,barriers:BarrierSegmentCollider[],
 ring:readonly InteriorPoint[],s:InteriorShell,sample:(lat:number,lon:number)=>number){
 // Plan before writing, including budget and aperture validation.
 const plan=planDryFoundation(ring,s,sample),top=plan.topY;
 const tri=(a:InteriorPoint,ay:number,b:InteriorPoint,by:number,c:InteriorPoint,cy:number)=>{
  pushColoredTri(buf,a.e,ay,a.s,a.e*.4,ay*.4,...color,b.e,by,b.s,b.e*.4,by*.4,...color,c.e,cy,c.s,c.e*.4,cy*.4,...color);
 };
 // One physical face and barrier use the same exact approved endpoints.
 for(const {a,b} of plan.segments){
  tri(a.point,a.bottomY,b.point,b.bottomY,b.point,top);
  tri(a.point,a.bottomY,b.point,top,a.point,top);
  barriers.push({lat1:a.lat,lon1:a.lon,lat2:b.lat,lon2:b.lon,
   baseElevM:a.bottomY+a.curve,endBaseElevM:b.bottomY+b.curve,
   topElevM:top+a.curve,endTopElevM:top+b.curve,thicknessM:0,kind:'building_wall'});
 }
 return {emitted:plan.segments.length,grounded:plan.grounded,unresolved:plan.unresolved,
  sampleCount:plan.sampleCount,budgetLimited:plan.budgetLimited};
}
