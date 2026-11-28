/**
 * File: src/planet/buildingEntryApproach.ts — bounded physical threshold steps.
 * L3 construction; caller owns buffers and support registry; no terrain/source edits.
 * Depends on buildingDoorGeometry.ts types, constants.ts, chunkGeometryUtils.ts,
 * roadSurfaceTriangles.ts, worldCollisionSystem.ts types. Consumer chunkBuildingBuilder.ts.
 * Public planEntryApproach, emitEntryApproach. Local east/up/south metres, WGS84 ASL.
 * Deterministic sampled dry-terrain policy; no IO. Steps respect available road
 * clearance and source building occupancy, max .18 m riser, .36 m tread.
 * Unresolved or wet approaches produce no speculative structure. Inferred geometry
 * is not surveyed accessibility compliance, parcel approval or full stair design.
 * Tests tests/building-openings.ts; owner MS02-08; knowledge world-reconstruction.md;
 * CHANGELOG.md v0.1.17-alpha. Status experimental, CI/live/owner validation pending.
 */
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import type {DoorDefinition} from './buildingDoorGeometry.ts';
import {pushColoredBox,type PosNormUvColBuf} from './chunkGeometryUtils.ts';
import {createRoadSurfaceProjector,type RoadSurfacePoint} from './roadSurfaceTriangles.ts';
import type {SurfaceStripCollider,BarrierSegmentCollider} from './worldCollisionSystem.ts';

const TREAD=.36,MAX_RISE=.18;
export type EntryApproach={count:number;baseY:number;rise:number;depth:number;bottomY:number};
type Terrain=(lat:number,lon:number)=>number;
type Clear=(e:number,z:number)=>boolean;

function point(d:DoorDefinition,along:number,out:number,y:number):RoadSurfacePoint{
 return {x:d.hinge.e+d.ux*along-d.uz*out,z:d.hinge.s+d.uz*along+d.ux*out,y};
}
function terrain(d:DoorDefinition,p:RoadSurfacePoint,sample:Terrain){
 const asl=sample(d.lat-p.z/d.my,d.lon+p.x/d.mx);
 if(!Number.isFinite(asl)||asl<0)return null;
 return asl-(p.x*p.x+p.z*p.z)/(2*WGS84_MEAN_RADIUS);
}
/** Sample both edges and center, including between treads. Reject a plan if
 * its surface would be buried, the bottom transition excessive, or another
 * footprint/public corridor conflicts. No filling or lowering terrain. */
export function planEntryApproach(d:DoorDefinition,clearance:number,sample:Terrain,clear:Clear):EntryApproach|null{
 const along=[.08,d.width/2,d.width-.08];
 const near=along.map(a=>terrain(d,point(d,a,.35,0),sample));
 if(near.some(v=>v===null))return null;
 const nearRise=d.floorY-Math.min(...near as number[]);
 if(nearRise<=.25||nearRise>.75)return null;
 for(let count=2;count<=4;count++){
  const depth=count*TREAD;
  if(clearance<depth+.06)continue;
  const outer=along.map(a=>terrain(d,point(d,a,depth+.08,0),sample));
  if(outer.some(v=>v===null))continue;
  const baseY=Math.min(...outer as number[]),rise=(d.floorY-baseY)/count;
  if(rise<.06||rise>MAX_RISE||Math.max(...outer as number[])-baseY>.10)continue;
  let bottomY=baseY,valid=true;
  for(let i=0;i<count&&valid;i++){
   const top=d.floorY-i*rise;
   for(const out of [Math.max(.06,i*TREAD),(i+.5)*TREAD,(i+1)*TREAD]){
    for(const a of along){
     const p=point(d,a,out,top),ground=terrain(d,p,sample);
     if(ground===null||ground>top+.005||!clear(p.x,p.z)){valid=false;break;}
     bottomY=Math.min(bottomY,ground);
    }
    if(!valid)break;
   }
  }
  if(valid)return {count,baseY,rise,depth,bottomY:bottomY-.04};
 }
 return null;
}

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
