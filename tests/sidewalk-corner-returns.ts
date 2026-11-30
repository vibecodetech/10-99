/**
 * File: tests/sidewalk-corner-returns.ts — tangent corner and physical support.
 * Depends on node assert, three, sidewalkCornerPlan.ts, chunkRoadBuilder.ts,
 * chunkCorridorTopology.ts, localWgs84Metric.ts, pedestrianDeckSupport.ts,
 * worldRegistryTypes.ts. Consumer scripts/validateGeometry.mjs.
 * Local metres/WGS84, deterministic fixture; no IO, source survey or browser.
 * Contract: real perpendicular T has two tangent returns, exact upward
 * mesh/support at corner and straight seams, branch remains open. Obstacles
 * and split ownership reject the new construction. CHANGELOG v0.1.69.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {planSidewalkCorners} from '../src/planet/sidewalkCornerPlan.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import type {NarcoRoad,NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const lat=17.5,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat),coord=(x:number,z:number):[number,number]=>[lat-z/my,lon+x/mx];
const road=(id:string,width:number,coords:[number,number][]):NarcoRoad=>({id,name:id,highway:'residential',ref:'',surface:'concrete',width,widthEvidence:{source:'osm_width',value:String(width)},bridge:false,coords});
const a=road('Through',6,[coord(-9,0),coord(0,0),coord(9,0)]),b=road('Branch',5,[coord(0,0),coord(0,9)]);
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds:{minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01},roads:[a,b],buildings:[],waterways:[],naturalAreas:[],pois:[]};
const pipe={sampleElevation:()=>2},top=resolveChunkCorridorTopology(chunk,lat,lon,my,mx,pipe);
const plan=planSidewalkCorners(top,chunk,lat,lon,my,mx,()=>true,()=>true);
assert.equal(plan.corners.length,2);
assert.equal(planSidewalkCorners(top,chunk,lat,lon,my,mx,id=>id!=='Branch',()=>true).corners.length,0);
// Actual archived obstruction bounds reject the east corner only.
const obstructed={...chunk,buildings:[{id:'b',name:'fixture',kind:'yes',height:3,roofShape:'flat',center:coord(4.5,5),footprint:[coord(4.4,4.9),coord(4.6,4.9),coord(4.6,5.1),coord(4.4,5.1)]}]};
assert.equal(planSidewalkCorners(top,obstructed,lat,lon,my,mx,()=>true,()=>true).corners.length,1);
const built=buildChunkRoadsGeometry(chunk,lat,lon,my,mx,pipe,top);assert.ok(built.curb);
assert.ok(built.strips.some(s=>s.roadName==='Curved sidewalk return'));
const mat=new T.MeshBasicMaterial({side:T.DoubleSide}),mesh=new T.Mesh(built.curb,mat);
// Independently calculate the quarter-annulus center/radii and probe the
// newly constructed corner, tangent seams, ordinary sidewalks and street.
for(const sign of [-1,1])for(const [x,z,inside] of [[4.5,3.5,true],[4.55,3.5,true],[4.45,3.5,true],[3.5,4,true],[3,5,true],[3,5.05,true],[3,4.95,true],[2,4,false],[4.5,2.9,false]] as const){
 const e=sign*x,hit=new T.Raycaster(new T.Vector3(e,10,z),new T.Vector3(0,-1,0)).intersectObject(mesh).find(h=>h.face&&h.face.normal.y>.5);
 const h=Math.max(...built.strips.filter(s=>s.kind==='sidewalk').map(s=>deckTriangleElevation(s.triangles??[],lat-z/my,lon+e/mx)??-Infinity));
 assert.equal(!!hit,inside,'mesh '+e+','+z);assert.equal(Number.isFinite(h),inside,'support '+e+','+z);
 if(hit)assert.ok(Math.abs(h-hit.point.y)<.003);
}
assert.equal(new T.Raycaster(new T.Vector3(0,10,3.6),new T.Vector3(0,-1,0)).intersectObject(mesh).find(h=>h.face&&h.face.normal.y>.5),undefined);
for(const v of Object.values(built))if(v instanceof T.BufferGeometry)v.dispose();
mat.dispose();
console.log('Two finite tangent sidewalk returns, 18 mesh/support probes, branch opening and obstacle/ownership controls PASS');
