/**
 * File: src/planet/buildingTwoStoreys.ts — physical upper slab and stairs.
 * L3 mesh construction; caller owns buffers and active collision registry.
 * Depends on three, buildingStairPlan.ts, buildingInteriorShell.ts types,
 * chunkBuildingSurfaces.ts, chunkGeometryUtils.ts, roadSurfaceTriangles.ts,
 * worldCollisionSystem.ts types and constants.ts.
 * Consumers chunkBuildingBuilder.ts, tests/building-two-storeys.ts.
 * Public emitTwoStoreys (one adjacent-storey flight; optional final ceiling).
 * Local east/up/south metres, WGS84 ASL triangles.
 * Deterministic; no IO. Actual upper slab has a hole around the full flight,
 * top and underside faces and solid edge thickness; every tread has exact
 * support, solid side walls/guards and open lower/upper landings.
 * Invariants: no phantom support in stair void; elevated interior support
 * excluded from auto-spawn and terrain drape; slab underside collision tagged.
 * No surveyed staircase/rooms, elevator, structural engineering or full 3D CCD.
 * Tests building-two-storeys.ts, Issue #1 BUILD-02; knowledge world-reconstruction.md.
 * Status experimental inferred layout, CI/owner acceptance pending.
 */
import {ShapeUtils,Vector2} from 'three';
import {stairPoint,type TwoStoreyPlan} from './buildingStairPlan.ts';
import type {InteriorPoint,InteriorShell} from './buildingInteriorShell.ts';
import {pushColoredTri} from './chunkBuildingSurfaces.ts';
import {pushColoredBox,type PosNormUvColBuf} from './chunkGeometryUtils.ts';
import {createRoadSurfaceProjector} from './roadSurfaceTriangles.ts';
import type {DeckTriangle,DeckVertex} from './pedestrianDeckSupport.ts';
import type {SurfaceStripCollider,BarrierSegmentCollider} from './worldCollisionSystem.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';
const FLOOR:readonly[number,number,number]=[.68,.64,.58],CEILING:readonly[number,number,number]=[.85,.83,.78];
const WALL:readonly[number,number,number]=[.74,.71,.65];
const geo=(s:InteriorShell,p:InteriorPoint,y:number):DeckVertex=>
 [s.lat-p.s/s.my,s.lon+p.e/s.mx,y+(p.e*p.e+p.s*p.s)/(2*WGS84_MEAN_RADIUS)];
const emitTri=(buf:PosNormUvColBuf,a:InteriorPoint,b:InteriorPoint,c:InteriorPoint,y:number,rgb:readonly[number,number,number])=>{
 pushColoredTri(buf,a.e,y,a.s,a.e*.4,a.s*.4,...rgb,b.e,y,b.s,b.e*.4,b.s*.4,...rgb,c.e,y,c.s,c.e*.4,c.s*.4,...rgb);
};
function addSupport(strips:SurfaceStripCollider[],triangles:readonly DeckTriangle[],name:string,thickness?:number){
 if(!triangles.length)throw Error('Physical storey support missing triangles');
 const a=triangles[0][0],b=triangles[0][1];
 strips.push({lat1:a[0],lon1:a[1],lat2:b[0],lon2:b[1],halfWidthM:0,
  startElevM:a[2],endElevM:b[2],kind:'building_floor',roadName:name,roadWidthM:0,
  triangles,isElevated:true,excludeFromSpawn:true,solidThicknessM:thickness});
}
function barrier(buf:PosNormUvColBuf,barriers:BarrierSegmentCollider[],s:InteriorShell,a:InteriorPoint,b:InteriorPoint,low:number,high:number,thickness:number,rgb:readonly[number,number,number],solidSide=true){
 const dx=b.e-a.e,dz=b.s-a.s,len=Math.hypot(dx,dz);
 if(len<.01||high-low<.01)throw Error('Invalid stair enclosure');
 pushColoredBox(buf,(a.e+b.e)/2,(high+low)/2,(a.s+b.s)/2,-dz/len,dx/len,len,high-low,thickness,...rgb);
 // Fascia is already bounded by the slab volume and guards. Registering
 // a second horizontal barrier at the uphill lip would block a valid tread.
 if(!solidSide)return;
 const p=geo(s,a,low),q=geo(s,b,low);
 barriers.push({lat1:p[0],lon1:p[1],lat2:q[0],lon2:q[1],baseElevM:p[2],endBaseElevM:q[2],
  topElevM:p[2]+high-low,endTopElevM:q[2]+high-low,thicknessM:thickness,kind:'building_wall'});
}

/** Emit one continuous solid slab except the stair opening. Both the underside
 * and top use the same triangulation; stair walls own opening side protection. */
export function emitTwoStoreys(floor:PosNormUvColBuf,walls:PosNormUvColBuf,strips:SurfaceStripCollider[],barriers:BarrierSegmentCollider[],
 ring:readonly InteriorPoint[],p:TwoStoreyPlan,emitTopCeiling=true):void{
 const top=p.upper.floorY,bottom=top-p.slabThickness,half=p.width/2;
 // Leave a narrow structural margin outside the flight; side walls cover it.
 const hole=[stairPoint(p,0,-half),stairPoint(p,p.run,-half),
  stairPoint(p,p.run,half),stairPoint(p,0,half)];
 const points=[...ring,...hole];
 const indices=ShapeUtils.triangulateShape(ring.map(v=>new Vector2(v.e,v.s)),[hole.map(v=>new Vector2(v.e,v.s))]);
 if(!indices.length)throw Error('Upper slab triangulation failed');
 const triangles:DeckTriangle[]=[];
 for(const [i,j,k] of indices){
  const a=points[i];let b=points[j],c=points[k];
  if((b.e-a.e)*(c.s-a.s)-(b.s-a.s)*(c.e-a.e)>0)[b,c]=[c,b];
  emitTri(floor,a,b,c,top,FLOOR);emitTri(walls,a,c,b,bottom,CEILING);
  triangles.push([geo(p.upper,a,top),geo(p.upper,b,top),geo(p.upper,c,top)]);
 }
 addSupport(strips,triangles,p.upper.name+' upper floor (inferred)',p.slabThickness);
 // Slab edges are physical fascia, not an infinitely thin visual sheet.
 for(const contour of [ring,hole])for(let i=0;i<contour.length;i++){
  const a=contour[i],b=contour[(i+1)%contour.length];
  barrier(walls,barriers,p.upper,a,b,bottom,top,.04,WALL,false);
 }
 // A full-height solid side wall bounds the stair flight from ground to
 // upper guard height. Offset outside the clear stair width.
 for(const side of [-1,1]){
  const z=side*(half+.06);
  barrier(walls,barriers,p.ground,stairPoint(p,0,z),stairPoint(p,p.run,z),
   p.ground.floorY,top+1.05,.12,WALL);
 }
 // At the low end the upper-level guard blocks falling into the stairwell;
 // ground-level approach below it stays open. Top end is a real landing.
 barrier(walls,barriers,p.upper,hole[0],hole[3],top,top+1.05,.10,WALL);
 const project=createRoadSurfaceProjector(p.ground.lat,p.ground.lon,p.ground.my,p.ground.mx);
 for(let i=0;i<p.count;i++){
  const from=i*p.tread,to=(i+1)*p.tread,y=p.ground.floorY+(i+1)*p.rise;
  const mid=stairPoint(p,(from+to)/2,0),height=y-p.ground.floorY;
  pushColoredBox(floor,mid.e,p.ground.floorY+height/2,mid.s,p.ux,p.uz,p.width,height,p.tread,...FLOOR);
  const corners=[stairPoint(p,from,-half),stairPoint(p,from,half),stairPoint(p,to,half),stairPoint(p,to,-half)]
   .map(v=>({x:v.e,y,z:v.s}));
  addSupport(strips,project(corners[0],corners[1],corners[2],corners[3]),p.upper.name+' interior stair tread (inferred)');
 }
 // A real downward-facing ceiling separates the upper occupied room from
 // the still-solid roof volume; no extra walkable plane is emitted here.
 // In a stack, the next physical slab supplies this ceiling and its stair
 // opening. Only the final occupied storey owns an uninterrupted ceiling.
 if(!emitTopCeiling)return;
 const ceilingIndices=ShapeUtils.triangulateShape(ring.map(v=>new Vector2(v.e,v.s)),[]);
 for(const [i,j,k] of ceilingIndices){
  const a=ring[i];let b=ring[j],c=ring[k];
  if((b.e-a.e)*(c.s-a.s)-(b.s-a.s)*(c.e-a.e)<0)[b,c]=[c,b];
  emitTri(walls,a,b,c,p.upper.ceilingY,CEILING);
 }
}
