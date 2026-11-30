/**
 * File: src/planet/chunkDrainCoverGeometry.ts — physical covered drainage slabs.
 * Layer L3 mesh/collider emitter; caller owns buffers and collision list.
 * Depends on chunkGeometryUtils.ts, chunkCorridorTypes.ts, drainCoverPlan.ts,
 * roadSurfaceTriangles.ts and worldCollisionSystem.ts.
 * Consumer chunkChannelGeometry.ts. Local metres, WGS84/ASL metres.
 * Public emitDrainCover; finite shared miter top, .18m provisional thickness,
 * exact triangle support and physical underside. No invented manholes,
 * traversable sewer tunnels, water hydraulics or source edits.
 * Non-enterable cover is a surface recovery boundary, not an underground room.
 * Deterministic; missing cover metadata is an explicit error.
 * Tests tests/drain-cover-continuity.ts; knowledge world-reconstruction.md;
 * v0.1.79 drainPavementCoverage.ts shares exact bearing width. CHANGELOG v0.1.79-alpha. Candidate.
 */
import {pushQuadUV,type PosNormUvBuf} from './chunkGeometryUtils.ts';
import {createRoadSurfaceProjector,type RoadSurfacePoint} from './roadSurfaceTriangles.ts';
import type {ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
import type {DrainCoverJoin} from './drainCoverPlan.ts';
import {drainCoverHalfWidth} from './drainPavementCoverage.ts';
import type {SurfaceStripCollider} from './worldCollisionSystem.ts';
export function emitDrainCover(seg:ResolvedWaterwaySegment,buf:PosNormUvBuf,strips:SurfaceStripCollider[],my:number,mx:number,joins?:{start?:DrainCoverJoin;end?:DrainCoverJoin}):void{
 const c=seg.drainCover;if(!c)throw Error('Missing drain cover plan '+seg.waterwayId);
 // Match the same slab bearing width used by the containment planner.
 const h=drainCoverHalfWidth(seg.halfW),thickness=.18;
 const edge=(end:boolean,side:-1|1):RoadSurfacePoint=>{
  const p=end?seg.b:seg.a,j=end?joins?.end:joins?.start;
  return {x:p.e+side*h*(j?.nx??seg.nx)*(j?.scale??1),z:p.s+side*h*(j?.nz??seg.nz)*(j?.scale??1),y:j?.y??(end?c.endY:c.startY)};
 };
 const a=edge(false,-1),b=edge(false,1),d=edge(true,-1),e=edge(true,1);
 const quad=(p:RoadSurfacePoint,q:RoadSurfacePoint,r:RoadSurfacePoint,s:RoadSurfacePoint)=>pushQuadUV(buf,p.x,p.y,p.z,q.x,q.y,q.z,r.x,r.y,r.z,s.x,s.y,s.z);
 const below=(p:RoadSurfacePoint)=>({...p,y:p.y-thickness});
 // One exact top, matching underside, and lateral faces. Shared internal
 // end walls are omitted; exposed ends receive a real finite slab face.
 quad(a,b,e,d);quad(below(d),below(e),below(b),below(a));
 quad(below(a),a,d,below(d));quad(below(e),e,b,below(b));
 if(!joins?.start)quad(below(b),b,a,below(a));
 if(!joins?.end)quad(below(d),d,e,below(e));
 const project=createRoadSurfaceProjector(seg.a.lat+seg.a.s/my,seg.a.lon-seg.a.e/mx,my,mx);
 strips.push({lat1:seg.a.lat,lon1:seg.a.lon,lat2:seg.b.lat,lon2:seg.b.lon,
   halfWidthM:h,startElevM:joins?.start?.asl??c.startAsl,endElevM:joins?.end?.asl??c.endAsl,
   kind:'sidewalk',roadName:'Covered roadside drainage',roadWidthM:h*2,
   triangles:project(a,b,e,d),solidThicknessM:thickness,nonEnterableCover:true});
}
