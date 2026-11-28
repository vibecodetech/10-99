/**
 * File: tests/building-multi-storeys.ts — connected inferred stack regression.
 * Engineering layer; synthetic local-metre footprints, real builder and collider registry.
 * Depends on node:assert/strict, three, buildingMultiStoreyPlan.ts, buildingStairPlan.ts,
 * buildingInteriorShell.ts, buildingDoorGeometry.ts, chunkBuildingBuilder.ts,
 * geospatialPipeline.ts, worldCollisionSystem.ts, worldRegistryTypes.ts.
 * Consumer scripts/validateGeometry.mjs. WGS84 degrees, metres ASL.
 * No world writes, IO beyond logs, surveyed architecture or browser acceptance.
 * Invariants: all flights or no stack; one slab per upper level, distinct adjacent
 * reservations, no automatic upper spawn; inferred count provenance.
 * Status new regression, CI pending. Issue #1; CHANGELOG.md v0.1.25-alpha.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {planBuildingMultiStoreys} from '../src/planet/buildingMultiStoreyPlan.ts';
import {stairPoint} from '../src/planet/buildingStairPlan.ts';
import {createInteriorShell} from '../src/planet/buildingInteriorShell.ts';
import {createEntryDoor} from '../src/planet/buildingDoorGeometry.ts';
import {buildChunkBuildingsGeometry} from '../src/planet/chunkBuildingBuilder.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {WorldCollisionSystem} from '../src/planet/worldCollisionSystem.ts';
import type {NarcoChunkData,NarcoBuilding} from '../src/world/worldRegistryTypes.ts';
const lat=17.5,lon=-88.2,my=111132,mx=111320*Math.cos(lat*Math.PI/180);
const ring=[{e:-12,s:-10},{e:-12,s:10},{e:12,s:10},{e:12,s:-10}];
const shell=createInteriorShell(ring,0,1.5,4.7,lat,lon,my,mx,'Fixture',1.06,2.15);assert.ok(shell);
const door=createEntryDoor('fixture',ring,shell);
const input={ring,shell,door,wallTopY:11.1,levels:3,source:'synthetic provisional estimate',clear:()=>true};
const plan=planBuildingMultiStoreys(input);assert.ok(plan);assert.equal(plan.flights.length,2);
assert.equal(plan.upper.length,2);assert.ok(plan.flights.every(p=>p.rise<=.18));
const a=stairPoint(plan.flights[0],plan.flights[0].run/2,0);
const b=stairPoint(plan.flights[1],plan.flights[1].run/2,0);
assert.ok(Math.hypot(a.e-b.e,a.s-b.s)>1.9);
assert.equal(planBuildingMultiStoreys({...input,levels:13}),null);
assert.equal(planBuildingMultiStoreys({...input,wallTopY:6}),null);
assert.equal(planBuildingMultiStoreys({...input,clear:()=>false}),null);
// Full production build for both a reported and an untagged legacy count.
const geo=(e:number,s:number):[number,number]=>[lat-s/my,lon+e/mx];
const bounds={minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01};
const source:NarcoBuilding={id:'fixture',name:'Three-storey fixture',kind:'retail',height:10.4,
 heightEvidence:{source:'osm_levels_estimate',value:'3'},roofShape:'flat',center:[lat,lon],footprint:ring.map(p=>geo(p.e,p.s))};
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds,roads:[],buildings:[source],waterways:[],naturalAreas:[],pois:[]};
const pipe=new GeospatialPipeline();pipe.sampleElevation=()=>1.5;
for(const evidence of [source.heightEvidence,undefined]){
 const mesh=buildChunkBuildingsGeometry({...chunk,buildings:[{...source,heightEvidence:evidence}]},lat,lon,my,mx,pipe);
 const rec=mesh.inspectRecords[0];assert.equal(rec.constructedLevels,3,rec.provenance);
 if(!evidence)assert.ok(rec.provenance.includes('inferred count'));
 const slabs=mesh.interiorStrips.filter(s=>s.solidThicknessM===.18);
 assert.equal(slabs.length,2);assert.ok(mesh.interiorGlass);
 const registry=new WorldCollisionSystem();registry.registerChunk({...bounds,chunkId:'fixture',
  strips:mesh.interiorStrips,disks:[],barriers:mesh.interiorBarriers,buildings:mesh.colliders,culvertCount:0});
 for(const slab of slabs){
  const tri=slab.triangles![0],la=tri.reduce((n,p)=>n+p[0],0)/3,lo=tri.reduce((n,p)=>n+p[1],0)/3,y=tri.reduce((n,p)=>n+p[2],0)/3;
  assert.ok(Math.abs(registry.querySurface(la,lo,y,1.5).elevM-y)<.002);
  assert.ok(Math.abs(registry.queryInteriorCeiling(la,lo,y-.4,y+.1)!-(y-.18))<.002);
  assert.ok(registry.querySpawnSurface(la,lo,1.5).elevM<y-2);
  assert.equal(registry.isPointInsideBuilding(la,lo,y,.01),false);
 }
 for(const g of Object.values(mesh))if(g instanceof T.BufferGeometry)g.dispose();
}
console.log('Connected multi-storey stack and inferred legacy count regression PASS');
