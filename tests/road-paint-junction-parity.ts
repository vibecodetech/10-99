/**
 * File: tests/road-paint-junction-parity.ts — independent physical road surface probes.
 * Depends on three, node:assert/strict, chunkRoadBuilder.ts, roadPaintDrape.ts,
 * junctionPadGeometry.ts, chunkGeometryUtils.ts, worldCollisionSystem.ts,
 * localWgs84Metric.ts and worldRegistryTypes.ts. Consumer validateGeometry.mjs.
 * Synthetic local metres/WGS84 fixture; mesh rays independently test paint height,
 * exact junction footprint, terrain and spawn support. No real survey/browser IO.
 * v0.1.59 negative probe follows actual emitted adaptive fan count rather than fixed 16 sides.
 * Failures throw; deterministic. Knowledge world-reconstruction.md, CHANGELOG v0.1.44–0.1.59.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {createPosNormUvBuf,pushQuadUV,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {drapeRoadPaintTail} from '../src/planet/roadPaintDrape.ts';
import {emitJunctionPad} from '../src/planet/junctionPadGeometry.ts';
import {WorldCollisionSystem} from '../src/planet/worldCollisionSystem.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import type {RoadSurfaceQuad} from '../src/planet/roadSurfaceTriangles.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const lat=17.5,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const p=(x:number,y:number,z:number)=>({x,y,z});
const coord=(x:number,z:number):[number,number]=>[lat-z/my,lon+x/mx];
const material=new T.MeshBasicMaterial({side:T.DoubleSide});
const mesh=(buf:ReturnType<typeof createPosNormUvBuf>)=>new T.Mesh(toBufferGeometry(buf)!,material);
const ray=(m:T.Mesh,x:number,z:number)=>new T.Raycaster(new T.Vector3(x,100,z),new T.Vector3(0,-1,0)).intersectObject(m)[0];
// A nonplanar, narrowed mitered quad; oversized original paint crosses both
// triangles and extends beyond the pavement. Clipping must preserve earlier paint.
const quad:RoadSurfaceQuad=[p(-3,1,0),p(3,2,0),p(1,5,12),p(-1,3,12)];
const ground=createPosNormUvBuf(),paint=createPosNormUvBuf();
const [a,b,c,d]=quad;
pushQuadUV(ground,a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z,d.x,d.y,d.z);
pushQuadUV(paint,20,1,20,21,1,20,21,1,21,20,1,21);
const earlier=[...paint.pos],start=paint.pos.length;
pushQuadUV(paint,-4,2,1,4,2,1,4,2,11,-4,2,11);
drapeRoadPaintTail(paint,start,quad);
assert.deepEqual(paint.pos.slice(0,start),earlier);assert.ok(paint.pos.length>start);
const gm=mesh(ground),pm=mesh(paint);
let probes=0;
for(let i=start;i<paint.pos.length;i+=9){
 // Triangle centroid is independent of boundary floating point tolerances.
 const x=(paint.pos[i]+paint.pos[i+3]+paint.pos[i+6])/3,z=(paint.pos[i+2]+paint.pos[i+5]+paint.pos[i+8])/3;
 const g=ray(gm,x,z),q=ray(pm,x,z);assert.ok(g&&q);
 assert.ok(Math.abs(q.point.y-g.point.y-.018)<.00002);assert.ok(paint.norm[i+1]>0);probes++;
}
assert.ok(probes>=4);assert.equal(ray(pm,3,10),undefined);
// Junction support: choose a point inside the former ideal circle but outside
// its actual adaptive fan, halfway between adjacent rendered boundary vertices.
const buf=createPosNormUvBuf(),disk=emitJunctionPad(buf,{key:'j',count:2,maxHalfW:3,y:2,rawElev:2,lat,lon,e:0,s:0,maxLayer:.2,insideRoundabout:false},lat,lon,my,mx);
const jm=mesh(buf),sys=new WorldCollisionSystem();
sys.registerChunk({chunkId:'j',minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,strips:[],disks:[disk],barriers:[],buildings:[],culvertCount:0});
// Read the emitted fan count independently from the mesh position buffer.
const sides=buf.pos.length/9;assert.ok(sides>=32);
const angle=Math.PI/sides,apothem=Math.cos(angle)*disk.outerRadiusM;
const outsideChord=(apothem+disk.outerRadiusM)/2;
assert.ok(outsideChord>apothem&&outsideChord<disk.outerRadiusM);
for(const [radius,inside] of [[0,true],[disk.outerRadiusM*.95,true],[outsideChord,false],[disk.outerRadiusM*1.05,false]] as const){
 const x=radius*Math.cos(angle),z=radius*Math.sin(angle),[la,lo]=coord(x,z),hit=ray(jm,x,z),support=sys.queryInfrastructureSupportElev(la,lo),spawn=sys.querySurface(la,lo,3,-2,true);
 if(inside){assert.ok(hit&&support!==null);assert.ok(Math.abs(support-hit.point.y)<.00002);assert.equal(spawn.surfaceKind,'junction');}
 else{assert.equal(hit,undefined);assert.equal(support,null);assert.equal(spawn.hasCollider,false);}
}
// Production builder: angled and graded road with explicit width and generated
// markings; each paint triangle centroid must have visible road underneath.
const road:NarcoRoad={id:'r',name:'Fixture',ref:'',highway:'primary',surface:'asphalt',width:8,widthEvidence:{source:'osm_width',value:'8'},bridge:false,coords:[coord(0,0),coord(0,-20),coord(20,-20)]};
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds:{minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01},roads:[road],buildings:[],waterways:[],naturalAreas:[],pois:[]};
const built=buildChunkRoadsGeometry(chunk,lat,lon,my,mx,{sampleElevation:(la,lo)=>3+(la-lat)*my*.08+(lo-lon)*mx*.04});
assert.ok(built.asphalt&&built.laneWhite&&built.laneYellow);
const pavement=new T.Mesh(built.asphalt,material);
for(const geo of [built.laneWhite,built.laneYellow]){
 const pos=geo.getAttribute('position');
 for(let i=0;i<pos.count;i+=3){
  const x=(pos.getX(i)+pos.getX(i+1)+pos.getX(i+2))/3,z=(pos.getZ(i)+pos.getZ(i+1)+pos.getZ(i+2))/3,y=(pos.getY(i)+pos.getY(i+1)+pos.getY(i+2))/3;
  const hit=ray(pavement,x,z);assert.ok(hit,'paint outside actual road');assert.ok(Math.abs(y-hit.point.y-.018)<.002,'paint height mismatch');
 }
}
for(const g of Object.values(built))if(g instanceof T.BufferGeometry)g.dispose();
gm.geometry.dispose();pm.geometry.dispose();jm.geometry.dispose();material.dispose();
console.log('Road paint clipped to real mitered triangle planes; junction fan positive and phantom-support negative controls PASS');
