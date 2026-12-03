/**
 * File: src/planet/buildingEntryApproach.ts — bounded physical threshold steps.
 * L3 construction; caller owns buffers and support registry; no terrain/source edits.
 * Depends on buildingDoorGeometry.ts types, constants.ts, chunkGeometryUtils.ts,
 * roadSurfaceTriangles.ts, worldCollisionSystem.ts types. Consumer chunkBuildingBuilder.ts.
 * Public planEntryApproach (re-export), emitEntryApproach. Local east/up/south metres, WGS84 ASL.
 * R37: buildingEntryApproachPlan.ts owns clearance-derived flight sizing and
 * shared footprint points. Existing mesh, support and side barriers unchanged.
 * Deterministic sampled dry-terrain policy; no IO. Steps respect available road
 * clearance and source building occupancy, max .18 m riser, .36 m tread.
 * Unresolved or wet approaches produce no speculative structure. Inferred geometry
 * is not surveyed accessibility compliance, parcel approval or full stair design.
 * Tests tests/building-openings.ts, tests/building-entry-vertical-access.ts; owner MS02-08; knowledge world-reconstruction.md;
 * CHANGELOG.md v0.1.17-alpha. Status experimental, CI/live/owner validation pending.
 */
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import type {DoorDefinition} from './buildingDoorGeometry.ts';
import {pushColoredBox,type PosNormUvColBuf} from './chunkGeometryUtils.ts';
import {createRoadSurfaceProjector,type RoadSurfacePoint} from './roadSurfaceTriangles.ts';
import type {SurfaceStripCollider,BarrierSegmentCollider} from './worldCollisionSystem.ts';

// The plan and emitter share the same tread dimension and oriented footprint.
import {ENTRY_TREAD_M as TREAD,entryApproachPoint as point,type EntryApproach} from './buildingEntryApproachPlan.ts';
export {planEntryApproach,type EntryApproach} from './buildingEntryApproachPlan.ts';

/** Each tread is an actual box and exact two-triangle support. Finite sides
 * block high lateral penetration while the successive risers stay climbable. */
export function emitEntryApproach(buf:PosNormUvColBuf,strips:SurfaceStripCollider[],barriers:BarrierSegmentCollider[],
 d:DoorDefinition,p:EntryApproach):void{
 const project=createRoadSurfaceProjector(d.lat,d.lon,d.my,d.mx);
 for(let i=0;i<p.count;i++){
  const near=i*TREAD,far=(i+1)*TREAD,y=d.floorY-i*p.rise,center=point(d,d.width/2,(near+far)/2,y);
  pushColoredBox(buf,center.x,(y+p.bottomY)/2,center.z,-d.uz,d.ux,d.width,y-p.bottomY,TREAD,.57,.55,.51);
  const a=point(d,0,near,y),b=point(d,0,far,y),c=point(d,d.width,far,y),e=point(d,d.width,near,y);
  const triangles=project(a,b,c,e),v=triangles[0][0],w=triangles[0][2];
  strips.push({lat1:v[0],lon1:v[1],lat2:w[0],lon2:w[1],halfWidthM:0,startElevM:v[2],endElevM:w[2],
   kind:'building_entry',roadName:d.name+' provisional entry steps',roadWidthM:d.width,triangles});
  if(y-p.baseY>.32)for(const side of [0,d.width]){
   const u=point(d,side,near,p.bottomY),q=point(d,side,far,p.bottomY);
   const cv=(v:RoadSurfacePoint)=>(v.x*v.x+v.z*v.z)/(2*WGS84_MEAN_RADIUS);
   barriers.push({lat1:d.lat-u.z/d.my,lon1:d.lon+u.x/d.mx,lat2:d.lat-q.z/d.my,lon2:d.lon+q.x/d.mx,
    baseElevM:p.bottomY+cv(u),endBaseElevM:p.bottomY+cv(q),topElevM:y+cv(u),endTopElevM:y+cv(q),
    thicknessM:.02,kind:'building_wall'});
  }
 }
}
