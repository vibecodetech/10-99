/**
 * File: tests/building-corridor-clearance.ts — immutable footprint fit.
 * Node assert/fs, Three.js; depends on roadBuildingWidthFit.ts,
 * chunkCorridorTopology.ts, chunkRoadBuilder.ts, pedestrianDeckSupport.ts,
 * localWgs84Metric.ts and registry types. Consumer validateGeometry.mjs.
 * Local metres and WGS84; independent mesh/support probes and archived
 * source roads. v0.1.109 exact emitted road/paint/support building exclusion.
 * Explicit width and incompatible source controls; not survey.
 * Imports straight-corridor-clearance.ts: subdivision and protected-grade controls.
 * Changelog v0.1.100; recording-audit-register.md.
 */
import './straight-corridor-clearance.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {createBuildingCorridorClearance} from '../src/planet/roadBuildingWidthFit.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {NarcoChunkData,NarcoRoad,NarcoBuilding} from '../src/world/worldRegistryTypes.ts';
const lat=17.5,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat),pipe={sampleElevation:()=>2};
const c=(x:number,z:number):[number,number]=>[lat-z/my,lon+x/mx];
const r:NarcoRoad={id:'fixture-road',name:'Fixture',ref:'',highway:'residential',surface:'concrete',width:7,bridge:false,coords:[c(0,0),c(30,0)]};
const b:NarcoBuilding={id:'fixture-building',name:'Fixture',kind:'residential',height:6,roofShape:'flat',center:c(15,4),footprint:[c(8,2.5),c(22,2.5),c(22,7),c(8,7),c(8,2.5)]};
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds:{minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01},roads:[r],buildings:[b],waterways:[],naturalAreas:[],pois:[]};
const before=JSON.stringify(chunk);
const fit=createBuildingCorridorClearance(chunk,lat,lon,my,mx);
const width=fit.roadWidth(r);assert.ok(width>=4.7&&width<=4.8);
assert.equal(fit.roadWidth({...r,widthEvidence:{source:'osm_width',value:'7'}}),7);
const blocked={...b,footprint:[c(8,-1),c(22,-1),c(22,1),c(8,1),c(8,-1)]};
const bad=createBuildingCorridorClearance({...chunk,buildings:[blocked]},lat,lon,my,mx);
assert.equal(bad.roadWidth(r),7);assert.equal(bad.decisions[0].reason,'unresolved-minimum-clearance');
const top=resolveChunkCorridorTopology(chunk,lat,lon,my,mx,pipe);
assert.equal(top.roads[0].width,width);
const built=buildChunkRoadsGeometry(chunk,lat,lon,my,mx,pipe,top);
assert.ok(built.concreteRoad);
const mat=new T.MeshBasicMaterial({side:T.DoubleSide}),mesh=new T.Mesh(built.concreteRoad,mat);
for(const [z,expected] of [[0,true],[2,true],[2.9,false]] as const){
 const hit=new T.Raycaster(new T.Vector3(15,20,z),new T.Vector3(0,-1,0)).intersectObject(mesh).find(h=>h.face&&h.face.normal.y>.5);
 const [la,lo]=c(15,z);
 const support=built.strips.some(s=>s.kind==='road'&&deckTriangleElevation(s.triangles??[],la,lo)!==null);
 assert.equal(!!hit,expected);assert.equal(support,expected);
}
// Preserve explicit source width but exclude actual building occupancy.
const measured={...r,highway:'primary',widthEvidence:{source:'osm_width' as const,value:'7'}};
const clipped=buildChunkRoadsGeometry({...chunk,roads:[measured]},lat,lon,my,mx,pipe);
assert.ok(clipped.concreteRoad);assert.equal(clipped.corridor.roads[0].width,7);
const cm=new T.Mesh(clipped.concreteRoad,mat);
for(const [x,z,expected] of [[15,0,true],[15,3,false],[5,3,true],[25,3,true]] as const){
 const hit=new T.Raycaster(new T.Vector3(x,20,z),new T.Vector3(0,-1,0)).intersectObject(cm).find(h=>h.face&&h.face.normal.y>.5);
 const [la,lo]=c(x,z),support=clipped.strips.some(s=>s.kind==='road'&&deckTriangleElevation(s.triangles??[],la,lo)!==null);
 assert.equal(Boolean(hit),expected,'exact building road clip');assert.equal(support,expected,'building clip support');
}
for(const geo of [clipped.laneWhite,clipped.laneYellow])if(geo){
 const pos=geo.getAttribute('position');
 for(let i=0;i<pos.count;i+=3){const x=(pos.getX(i)+pos.getX(i+1)+pos.getX(i+2))/3,z=(pos.getZ(i)+pos.getZ(i+1)+pos.getZ(i+2))/3;
  assert.ok(!(x>8&&x<22&&z>2.5&&z<7),'paint inside building');
 }
}
for(const v of Object.values(clipped))if(v instanceof T.BufferGeometry)v.dispose();
assert.equal(JSON.stringify(chunk),before);
for(const v of Object.values(built))if(v instanceof T.BufferGeometry)v.dispose();
mat.dispose();
// Actual archived source fit; no mutation of surveyed or inferred source data.
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const actual=pack.bz_r90_c57,arch=createBuildingCorridorClearance(actual,lat,lon,my,mx);
for(const id of ['w_30752788','w_30752793','w_30752797','w_518593035']){
 const road=actual.roads.find(v=>v.id===id);assert.ok(road);assert.equal(road.width,7);
 const fitted=arch.roadWidth(road);assert.ok(fitted>=3.2&&fitted<7,id+' '+fitted);assert.equal(road.width,7);
}
console.log('Building corridor clearance: '+JSON.stringify(arch.decisions)+'; independent road mesh/support and source controls PASS');
