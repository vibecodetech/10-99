/**
 * File: src/planet/junctionGapGeometry.ts — finite residual junction pavement.
 * L3 mesh and collider construction. Owns transient local triangle index;
 * caller owns buffers, road strips and disks. No source mutation or IO.
 * Depends on finitePolygonDifference.ts, chunkGeometryUtils.ts,
 * roadSurfaceTriangles.ts, roundaboutCurvePlan.ts, chunkCorridorTypes.ts,
 * worldCollisionSystem.ts and constants.ts.
 * Consumer chunkRoadBuilder.ts. Public createJunctionGapIndex, emitJunctionGap.
 * SI metres and WGS84 degrees. Deterministic. Only non-elevated local
 * road/sidewalk top triangles at compatible grades subtract from the provisional
 * fan. Render and register identical residual pieces; no support under a removed
 * piece. Legacy analytic strips cannot subtract. Do not alter median or islands.
 * Full surveyed intersection outlines, cross-chunk ownership and road-road
 * union remain open. v0.1.70 optional finite radius for junctionCornerApron.ts.
 * v0.1.78 clips indexed triangles to the junction grade slab before subtraction.
 * Tests junction-gap-surfaces.ts, junction-corner-apron.ts.
 */
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import {subtractConvexPolygon,signedPolygonArea,type XZ} from './finitePolygonDifference.ts';
import {createRoadSurfaceVertexProjector,type RoadSurfacePoint} from './roadSurfaceTriangles.ts';
import {circularSegments} from './roundaboutCurvePlan.ts';
import type {PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {JunctionNodeInfo} from './chunkCorridorTypes.ts';
import type {SurfaceStripCollider,SurfaceDiskCollider} from './worldCollisionSystem.ts';
import type {DeckTriangle} from './pedestrianDeckSupport.ts';
type Triangle=readonly [RoadSurfacePoint,RoadSurfacePoint,RoadSurfacePoint];
type Indexed={tri:Triangle;minX:number;maxX:number;minZ:number;maxZ:number};
const CELL=24;
// Clip a planar surface polygon against one horizontal grade boundary.
// Interpolate all local coordinates so the resulting footprint remains exact.
function clipGrade(poly:readonly RoadSurfacePoint[],height:number,above:boolean):RoadSurfacePoint[]{
 const out:RoadSurfacePoint[]=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],da=above?a.y-height:height-a.y,db=above?b.y-height:height-b.y;
  if(da>=0)out.push(a);
  if((da>=0)!==(db>=0)){const t=da/(da-db);out.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,y:height});}
 }
 return out;
}
// A triangle intersected with a grade slab is convex; fan triangulation
// preserves its footprint for existing triangle-only subtraction consumers.
function compatibleTriangles(tri:Triangle,y:number):Triangle[]{
 const poly=clipGrade(clipGrade(tri,y-.35,true),y+.35,false),out:Triangle[]=[];
 for(let i=1;i+1<poly.length;i++){const t:Triangle=[poly[0],poly[i],poly[i+1]];if(Math.abs(signedPolygonArea(t))>1e-9)out.push(t);}
 return out;
}
function cells(minX:number,maxX:number,minZ:number,maxZ:number):string[]{
 const out:string[]=[];
 for(let x=Math.floor(minX/CELL);x<=Math.floor(maxX/CELL);x++)for(let z=Math.floor(minZ/CELL);z<=Math.floor(maxZ/CELL);z++)out.push(x+'_'+z);
 return out;
}
export function createJunctionGapIndex(strips:readonly SurfaceStripCollider[],lat:number,lon:number,my:number,mx:number){
 const grid=new Map<string,Indexed[]>();
 // Index only actual ordinary ground surfaces, not bridges, interiors,
 // median turf or underground covers. Projection inverts the same mesh datum.
 for(const s of strips){
  if(s.isElevated||s.excludeFromSpawn||s.solidThicknessM||!(s.kind==='road'||s.kind==='sidewalk'||s.kind==='roundabout'))continue;
  for(const tri of s.triangles??[]){
   const p=tri.map(([la,lo,asl])=>{const x=(lo-lon)*mx,z=(lat-la)*my;return {x,z,y:asl-(x*x+z*z)/(2*WGS84_MEAN_RADIUS)};}) as unknown as Triangle;
   if(Math.abs(signedPolygonArea(p))<=1e-9)continue;
   const entry={tri:p,minX:Math.min(...p.map(q=>q.x)),maxX:Math.max(...p.map(q=>q.x)),minZ:Math.min(...p.map(q=>q.z)),maxZ:Math.max(...p.map(q=>q.z))};
   for(const key of cells(entry.minX,entry.maxX,entry.minZ,entry.maxZ)){const list=grid.get(key)??[];list.push(entry);grid.set(key,list);}
  }
 }
 return (node:JunctionNodeInfo,radiusOverride?:number):Triangle[]=>{
  // An admitted curved corner may extend beyond the legacy junction disk.
  const r=radiusOverride??node.maxHalfW*1.1,y=node.y+node.maxLayer-.004,seen=new Set<Indexed>(),out:Triangle[]=[];
  if(!Number.isFinite(r)||r<=0)throw RangeError('Invalid junction query radius');
  for(const k of cells(node.e-r,node.e+r,node.s-r,node.s+r))for(const t of grid.get(k)??[]){
   if(seen.has(t))continue;seen.add(t);
   if(t.maxX<node.e-r||t.minX>node.e+r||t.maxZ<node.s-r||t.minZ>node.s+r)continue;
   // Preserve grade separation; sidewalk tops may be 16 cm above road datum.
   out.push(...compatibleTriangles(t.tri,y));
  }
  return out;
 };
}
export function emitJunctionGap(buf:PosNormUvBuf,node:JunctionNodeInfo,lat:number,lon:number,my:number,mx:number,blockers:readonly Triangle[]):SurfaceDiskCollider|null{
 const radius=node.maxHalfW*1.1,y=node.y+node.maxLayer-.004;
 if(!Number.isFinite(radius)||radius<=0||!Number.isFinite(y))throw Error('Invalid junction '+node.key);
 const n=circularSegments(radius),ring:XZ[]=Array.from({length:n},(_,i)=>({x:node.e+radius*Math.cos(2*Math.PI*i/n),z:node.s+radius*Math.sin(2*Math.PI*i/n)}));
 let pieces:XZ[][]=[ring];
 // The starting fan is convex. Repeated finite differences keep every
 // surviving piece convex and disjoint; bound work rather than silently
 // returning overlapping pavement on a pathological intersection.
 for(const blocker of blockers){
  pieces=pieces.flatMap(p=>subtractConvexPolygon(p,blocker));
  if(pieces.length>2048)throw Error('Junction polygon budget exceeded '+node.key);
  if(!pieces.length)return null;
 }
 const vertex=createRoadSurfaceVertexProjector(lat,lon,my,mx),triangles:DeckTriangle[]=[];
 for(const p of pieces)for(let i=1;i+1<p.length;i++){
  const q=[p[0],p[i],p[i+1]];
  const area=signedPolygonArea(q);
  if(Math.abs(area)<=1e-9)continue;
  if(area>0)[q[1],q[2]]=[q[2],q[1]];
  const top=q.map(v=>({...v,y}));
  for(const v of top){buf.pos.push(v.x,v.y,v.z);buf.norm.push(0,1,0);buf.uv.push(v.x/8,v.z/8);}
  triangles.push([vertex(top[0]),vertex(top[1]),vertex(top[2])]);
 }
 return triangles.length?{centerLat:node.lat,centerLon:node.lon,outerRadiusM:radius,innerRadiusM:0,elevM:node.rawElev+node.maxLayer-.004,kind:'junction',name:'Road Intersection',triangles}:null;
}
