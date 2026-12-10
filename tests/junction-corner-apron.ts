/**
 * File: tests/junction-corner-apron.ts — real builder road/curb wedge continuity.
 * Depends on node assert, three, chunkRoadBuilder.ts, chunkCorridorTopology.ts,
 * sidewalkCornerPlan.ts, localWgs84Metric.ts, pedestrianDeckSupport.ts,
 * worldRegistryTypes.ts. Consumer scripts/validateGeometry.mjs.
 * Local metres/WGS84, deterministic. No source IO, survey or browser.
 * Positive mixed surface road/curb seam and exact support; negative land,
 * sidewalk and absent corner ownership. Tests actual material meshes.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.70; candidate.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {planSidewalkCorners} from '../src/planet/sidewalkCornerPlan.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import type {NarcoRoad,NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const lat=17.5,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat),coord=(x:number,z:number):[number,number]=>[lat-z/my,lon+x/mx];
const road=(id:string,width:number,surface:string,coords:[number,number][]):NarcoRoad=>({id,name:id,highway:'residential',ref:'',surface,width,widthEvidence:{source:'osm_width',value:String(width)},bridge:false,coords});
const a=road('Through',6,'concrete',[coord(-9,0),coord(0,0),coord(9,0)]),b=road('Branch',5,'asphalt',[coord(0,0),coord(0,9)]);
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds:{minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01},roads:[a,b],buildings:[],waterways:[],naturalAreas:[],pois:[]};
const pipe={sampleElevation:()=>2},top=resolveChunkCorridorTopology(chunk,lat,lon,my,mx,pipe);
const plan=planSidewalkCorners(top,chunk,lat,lon,my,mx,()=>true,()=>true);
assert.equal(plan.corners.filter(c=>c.apron).length,2);
assert.equal(planSidewalkCorners(top,chunk,lat,lon,my,mx,()=>true,()=>false).corners.length,0);
const built=buildChunkRoadsGeometry(chunk,lat,lon,my,mx,pipe,top);
assert.ok(built.asphalt&&built.concreteRoad&&built.curb);
const aprons=built.strips.filter(s=>s.roadName==='Curved junction apron');assert.equal(aprons.length,2);
const mat=new T.MeshBasicMaterial({side:T.DoubleSide}),asphalt=new T.Mesh(built.asphalt,mat),concrete=new T.Mesh(built.concreteRoad,mat),curb=new T.Mesh(built.curb,mat);
const ray=(mesh:T.Mesh,x:number,z:number)=>new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(mesh).find(h=>h.face&&h.face.normal.y>.5);
const support=(x:number,z:number)=>Math.max(...aprons.map(s=>deckTriangleElevation(s.triangles??[],lat-z/my,lon+x/mx)??-Infinity));
// Independent wedge area: 2m square minus the quarter-circle, two corners.
// The sampled chord approximation adds a small positive area.
let area=0;
for(const s of aprons)for(const [a,b,c] of s.triangles??[]){
 const ux=(b[1]-a[1])*mx,uz=(a[0]-b[0])*my,vx=(c[1]-a[1])*mx,vz=(a[0]-c[0])*my;
 area+=Math.abs(ux*vz-uz*vx)/2;
}
assert.ok(Math.abs(area-2*(4-Math.PI))<.025,'finite wedge area '+area);
for(const sign of [-1,1]){
 // Both halves connect to their original finish rather than a dark disk.
 for(const [x,z,mesh,other] of [[3.9,3.05,concrete,asphalt],[2.55,4.4,asphalt,concrete]] as const){
  const e=sign*x,h=support(e,z),hit=ray(mesh,e,z);
  assert.ok(hit&&Number.isFinite(h));assert.ok(Math.abs(h-hit.point.y)<.003);
  assert.equal(ray(other,e,z),undefined);assert.equal(ray(curb,e,z),undefined);
 }
 // Adjacent straight-road and new apron surfaces meet on both sides.
 for(const [x,z] of [[3.5,2.98],[3.5,3.02],[2.48,4],[2.52,4]] as const){
  assert.ok(ray(concrete,sign*x,z)||ray(asphalt,sign*x,z));
 }
 for(const [x,z] of [[3.5,4],[4.5,5],[0,4],[4,6.5]] as const)assert.equal(Number.isFinite(support(sign*x,z)),false);
 // The curved sidewalk remains raised and no apron protrudes beneath it.
 assert.ok(ray(curb,sign*3.5,4));assert.equal(ray(asphalt,sign*3.5,4),undefined);assert.equal(ray(concrete,sign*3.5,4),undefined);
}
for(const v of Object.values(built))if(v instanceof T.BufferGeometry)v.dispose();
mat.dispose();
console.log('Finite mixed-finish junction aprons: independent area, actual seam/mesh/support and land controls PASS');
