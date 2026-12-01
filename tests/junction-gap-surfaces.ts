/**
 * File: tests/junction-gap-surfaces.ts — residual pavement and sidewalk ownership.
 * Engineering regression; depends on node assert, three, finitePolygonDifference.ts,
 * junctionGapGeometry.ts, chunkRoadBuilder.ts, chunkCorridorTopology.ts,
 * worldCollisionSystem.ts, chunkGeometryUtils.ts, localWgs84Metric.ts,
 * roadSurfaceTriangles.ts, throughSidewalkContinuity.ts, registry types.
 * Consumer scripts/validateGeometry.mjs. SI metres/WGS84; deterministic, no IO.
 * Independent area, ray and collision probes; preserves true crossing opening.
 * v0.1.78 independently probes clipped sloping-road mesh and support ownership.
 * v0.1.107 adds split source through street in both orientations, preserving
 * the opposite physical sidewalk and actual branch opening. No survey/browser
 * acceptance. Knowledge world-reconstruction.md.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {subtractConvexPolygon,signedPolygonArea} from '../src/planet/finitePolygonDifference.ts';
import {createJunctionGapIndex,emitJunctionGap} from '../src/planet/junctionGapGeometry.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {WorldCollisionSystem,type SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {uncutThroughSide} from '../src/planet/throughSidewalkContinuity.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {JunctionNodeInfo} from '../src/planet/chunkCorridorTypes.ts';
import type {NarcoRoad,NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const q=(x:number,z:number)=>({x,z});
const square=[q(0,0),q(4,0),q(4,4),q(0,4)],cut=[q(1,1),q(3,1),q(3,3),q(1,3)];
assert.ok(Math.abs(subtractConvexPolygon(square,cut).reduce((s,p)=>s+Math.abs(signedPolygonArea(p)),0)-12)<1e-9);
assert.equal(subtractConvexPolygon(square,square).length,0);
assert.ok(Math.abs(subtractConvexPolygon(square,cut.map(p=>({...p,x:p.x+10}))).reduce((s,p)=>s+Math.abs(signedPolygonArea(p)),0)-16)<1e-9);
const lat=17.5,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat),coord=(x:number,z:number):[number,number]=>[lat-z/my,lon+x/mx];
const project=createRoadSurfaceProjector(lat,lon,my,mx),p=(x:number,z:number)=>({x,z,y:2.2});
const roadStrip:SurfaceStripCollider={lat1:lat,lon1:lon-10/mx,lat2:lat,lon2:lon+10/mx,halfWidthM:3,startElevM:2.2,endElevM:2.2,kind:'road',roadName:'Through',roadWidthM:6,triangles:project(p(-10,3),p(10,3),p(10,-3),p(-10,-3))};
const node:JunctionNodeInfo={key:'j',count:2,maxHalfW:4,y:2,rawElev:2,lat,lon,e:0,s:0,maxLayer:.2,insideRoundabout:false};
const buf=createPosNormUvBuf(),index=createJunctionGapIndex([roadStrip],lat,lon,my,mx),disk=emitJunctionGap(buf,node,lat,lon,my,mx,index(node));assert.ok(disk);
const mat=new T.MeshBasicMaterial({side:T.DoubleSide}),mesh=new T.Mesh(toBufferGeometry(buf)!,mat);
const sys=new WorldCollisionSystem();sys.registerChunk({chunkId:'j',minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,strips:[],disks:[disk],barriers:[],buildings:[],culvertCount:0});
for(const [x,z,expected] of [[0,0,false],[2,2,false],[0,3.5,true],[0,-3.5,true],[0,4.5,false],[3,3.5,false]] as const){
 const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(mesh)[0],g=coord(x,z),s=sys.querySpawnSurface(g[0],g[1],-1);
 assert.equal(!!hit,expected);assert.equal(s.hasCollider,expected);if(hit)assert.ok(Math.abs(s.elevM-hit.point.y)<.003);
}
// A sloping road meets the junction locally but its remote vertices exceed
// the grade tolerance. Only the compatible footprint may subtract pavement.
const slope=(x:number,z:number)=>({x,z,y:2.196+.2*x});
const sloped:SurfaceStripCollider={...roadStrip,triangles:project(slope(-8,1),slope(8,1),slope(8,-1),slope(-8,-1))};
const sb=createPosNormUvBuf(),si=createJunctionGapIndex([sloped],lat,lon,my,mx),sd=emitJunctionGap(sb,node,lat,lon,my,mx,si(node));assert.ok(sd);
const sm=new T.Mesh(toBufferGeometry(sb)!,mat),ss=new WorldCollisionSystem();
ss.registerChunk({chunkId:'slope',minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,strips:[],disks:[sd],barriers:[],buildings:[],culvertCount:0});
for(const [x,z,expected] of [[0,.3,false],[1,.3,false],[2.5,.3,true],[-2.5,.3,true],[0,2,true]] as const){
 const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(sm)[0],g=coord(x,z);
 assert.equal(!!hit,expected,'sloped junction mesh');assert.equal(ss.querySpawnSurface(g[0],g[1],-1).hasCollider,expected,'sloped junction support');
}
sm.geometry.dispose();
// Actual road build: a side street joins a straight through road. Its
// opposite sidewalk must remain continuous, the branch-side opening remains.
const road=(id:string,name:string,width:number,coords:[number,number][]):NarcoRoad=>({id,name,highway:'residential',ref:'',surface:'concrete',width,widthEvidence:{source:'osm_width',value:String(width)},bridge:false,coords});
const a=road('a','Through',6,[coord(-20,0),coord(0,0),coord(20,0)]),b=road('b','Branch',5,[coord(0,0),coord(0,20)]);
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds:{minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01},roads:[a,b],buildings:[],waterways:[],naturalAreas:[],pois:[]};
const pipe={sampleElevation:()=>2},top=resolveChunkCorridorTopology(chunk,lat,lon,my,mx,pipe),r=top.roads.find(r=>r.road.id==='a')!,i=r.pts.findIndex(p=>Math.hypot(p.e,p.s)<.00001);
assert.ok(uncutThroughSide(r,i,true));assert.equal(uncutThroughSide(r,i,false),false);
const built=buildChunkRoadsGeometry(chunk,lat,lon,my,mx,pipe,top);assert.ok(built.curb);
const curb=new T.Mesh(built.curb,mat);
for(const x of [-.5,-.05,.05,.5]){
 const hit=new T.Raycaster(new T.Vector3(x,10,-3.6),new T.Vector3(0,-1,0)).intersectObject(curb).find(h=>h.face&&h.face.normal.y>.5);
 assert.ok(hit,'missing opposite sidewalk');
}
const branchHit=new T.Raycaster(new T.Vector3(0,10,3.6),new T.Vector3(0,-1,0)).intersectObject(curb).find(h=>h.face&&h.face.normal.y>.5);
assert.equal(branchHit,undefined,'sidewalk blocks real branch');
for(const v of Object.values(built))if(v instanceof T.BufferGeometry)v.dispose();
// Repeat the same independent physical probes when the source through
// carriageway is split at the side-road junction, in either orientation.
for(const reversed of [false,true]){
 const first=road('first','Through',6,[coord(-20,0),coord(0,0)]);
 const second=road('second','Through',6,reversed?[coord(20,0),coord(0,0)]:[coord(0,0),coord(20,0)]);
 const split={...chunk,roads:[first,second,b]};
 const st=resolveChunkCorridorTopology(split,lat,lon,my,mx,pipe);
 const junction=[...st.junctions.values()].find(n=>Math.hypot(n.e,n.s)<1e-6);
 assert.ok(junction?.throughSection);assert.equal(junction.count,3);
 const g=buildChunkRoadsGeometry(split,lat,lon,my,mx,pipe,st);assert.ok(g.curb);
 const sm=new T.Mesh(g.curb,mat);
 for(const x of [-.5,-.05,.05,.5]){
  const hit=new T.Raycaster(new T.Vector3(x,10,-3.6),new T.Vector3(0,-1,0)).intersectObject(sm).find(h=>h.face&&h.face.normal.y>.5);
  assert.ok(hit,'split through street lost opposite sidewalk '+x);
 }
 assert.equal(new T.Raycaster(new T.Vector3(0,10,3.6),new T.Vector3(0,-1,0)).intersectObject(sm).find(h=>h.face&&h.face.normal.y>.5),undefined,'split through street blocked branch');
 for(const v of Object.values(g))if(v instanceof T.BufferGeometry)v.dispose();
}
mesh.geometry.dispose();mat.dispose();
console.log('Finite residual junction area, 6 mesh/collider probes, continuous opposite sidewalk and true branch opening PASS');
