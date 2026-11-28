/**
 * File: tests/building-two-storeys.ts — production two-storey geometry regression.
 * Engineering layer; owns synthetic geographically distinct source fixtures;
 * no real building survey, browser input injection or world mutation.
 * Depends on three, node:assert/strict, buildingStairPlan.ts,
 * buildingInteriorShell.ts, buildingDoorGeometry.ts, chunkBuildingBuilder.ts,
 * chunkGeodeticProjection.ts, GeospatialPipeline, WorldCollisionSystem.
 * Consumer scripts/validateGeometry.mjs; WGS84 degrees, local metres, ASL.
 * Tests actual emitted mesh rays, successive tread support up/down, slab
 * underside, spawn exclusion, guard collision and unsafe evidence negatives.
 * Deterministic; no survey/player acceptance. Issue #1; CHANGELOG.md v0.1.22-alpha.
 * Status CI pending.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {planTwoStoreys,stairPoint,hasStoreyFootprintConflict} from '../src/planet/buildingStairPlan.ts';
import {createInteriorShell} from '../src/planet/buildingInteriorShell.ts';
import {createEntryDoor,doorBarrier} from '../src/planet/buildingDoorGeometry.ts';
import {buildChunkBuildingsGeometry} from '../src/planet/chunkBuildingBuilder.ts';
import {ChunkGeodeticProjection} from '../src/planet/chunkGeodeticProjection.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {WorldCollisionSystem} from '../src/planet/worldCollisionSystem.ts';
import type {NarcoChunkData,NarcoBuilding} from '../src/world/worldRegistryTypes.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';

for(const [lat,lon] of [[17.5,-88.2],[-33,151]]){
 const my=111132,mx=111320*Math.cos(lat*Math.PI/180);
 const ring=[{e:-8,s:-7},{e:-8,s:7},{e:8,s:7},{e:8,s:-7}];
 const shell=createInteriorShell(ring,0,1.5,4.5,lat,lon,my,mx,'Fixture',1.06,2.15);assert.ok(shell);
 const door=createEntryDoor('fixture',ring,shell);
 const input={ring,shell,door,wallTopY:7.5,sourceLevels:2,source:'synthetic two levels',clear:()=>true};
 const p=planTwoStoreys(input);assert.ok(p);
 assert.ok(p.rise<=.18&&p.width>=1.45);
 assert.equal(planTwoStoreys({...input,sourceLevels:0}),null);
 assert.equal(planTwoStoreys({...input,source:''}),null);
 assert.equal(planTwoStoreys({...input,wallTopY:6}),null);
 assert.equal(planTwoStoreys({...input,clear:()=>false}),null);
 assert.equal(planTwoStoreys({...input,ring:[{e:0,s:0},{e:0,s:2},{e:2,s:2},{e:2,s:0}]}),null);
 assert.equal(hasStoreyFootprintConflict(ring,[[{e:1,s:1},{e:1,s:2},{e:2,s:2},{e:2,s:1}]]),true);
 assert.equal(hasStoreyFootprintConflict(ring,[ring.map(q=>({e:q.e+40,s:q.s}))]),false);
 // Actual production builder, including existing entry policy and metadata.
 const geo=(e:number,s:number):[number,number]=>[lat-s/my,lon+e/mx];
 const source:NarcoBuilding={id:'fixture',name:'Two-storey fixture',kind:'residential',
  height:6.4,heightEvidence:{source:'osm_levels_estimate',value:'2'},roofShape:'flat',
  center:[lat,lon],footprint:ring.map(v=>geo(v.e,v.s))};
 const bounds={minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01};
 const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds,roads:[],buildings:[source],waterways:[],naturalAreas:[],pois:[]};
 const pipe=new GeospatialPipeline();pipe.sampleElevation=()=>1.5;
 const original=JSON.stringify(chunk),mesh=buildChunkBuildingsGeometry(chunk,lat,lon,my,mx,pipe);
 assert.equal(JSON.stringify(chunk),original);
 const rec=mesh.inspectRecords[0];assert.equal(rec.constructedLevels,2,rec.provenance);
 assert.equal(rec.levels,2);assert.ok(Math.abs(rec.heightM-source.height)<1e-8);
 const slab=mesh.interiorStrips.find(v=>v.solidThicknessM===.18);assert.ok(slab?.triangles);
 const stairs=mesh.interiorStrips.filter(v=>v.excludeFromSpawn&&!v.solidThicknessM);assert.ok(stairs.length>=14);
 assert.equal(mesh.entryDoors.filter(d=>!d.id.includes(':room:')).length,1);
 const registry=new WorldCollisionSystem();
 registry.registerChunk({...bounds,chunkId:'fixture',strips:mesh.interiorStrips,disks:[],
  barriers:[...mesh.interiorBarriers,...mesh.entryDoors.map(d=>doorBarrier(d,true))],buildings:mesh.colliders,culvertCount:0});
 assert.ok(mesh.interiorFloors&&mesh.walls&&mesh.interiorGlass);
 const projection=new ChunkGeodeticProjection(lat,lon,my,mx),material=new T.MeshBasicMaterial({side:T.DoubleSide});
 projection.geometry(mesh.interiorFloors);projection.geometry(mesh.walls);
 const fmesh=new T.Mesh(mesh.interiorFloors,material),wmesh=new T.Mesh(mesh.walls,material);
 fmesh.updateMatrixWorld(true);wmesh.updateMatrixWorld(true);
 const toLocal=(la:number,lo:number,asl:number)=>{
  const e=(lo-lon)*mx,s=-(la-lat)*my,q=new T.Vector3();
  projection.point(e,asl-(e*e+s*s)/(2*WGS84_MEAN_RADIUS),s,q);return q;
 };
 const mid=(tri:NonNullable<typeof slab.triangles>[number])=>[
  tri.reduce((n,v)=>n+v[0],0)/3,tri.reduce((n,v)=>n+v[1],0)/3,tri.reduce((n,v)=>n+v[2],0)/3] as const;
 const treadPoints=stairs.map(v=>{
  assert.ok(v.triangles?.length===2);
  // Use quad center, not triangle edge or corner.
  const a=v.triangles[0][0],c=v.triangles[0][2];
  return [(a[0]+c[0])/2,(a[1]+c[1])/2,(a[2]+c[2])/2] as const;
 });
 let altitude=registry.querySpawnSurface(treadPoints[0][0],treadPoints[0][1],1.5).elevM;
 let previous=treadPoints[0];
 const ground=altitude;
 for(const [la,lo,asl] of treadPoints){
  assert.equal(registry.resolveHorizontalMovement(previous[0],previous[1],la,lo,altitude,.34).blocked,false,'stair ascent blocked');
  previous=[la,lo,asl];
  const sample=registry.querySurface(la,lo,altitude,1.5);
  assert.ok(Math.abs(sample.elevM-asl)<.002,'tread support mismatch');
  assert.ok(sample.elevM-altitude<=.181);altitude=sample.elevM;
  const above=toLocal(la,lo,asl+.20),below=toLocal(la,lo,asl-.05);
  const hit=new T.Raycaster(above,below.clone().sub(above).normalize(),0,above.distanceTo(below)).intersectObject(fmesh)[0];
  assert.ok(hit);assert.ok(hit.point.distanceTo(toLocal(la,lo,asl))<.015);
  // The opening has no upper slab or head obstruction above this tread.
  assert.equal(registry.queryInteriorCeiling(la,lo,ground+.5,ground+3.1),null);
  assert.ok(registry.querySpawnSurface(la,lo,1.5).elevM<ground+.01);
 }
 // A sideways move from a high tread must hit the physical stair guard.
 const high=stairs.at(-2)!;const q=high.triangles![0];
 const start=treadPoints.at(-2)!;
 const endLat=start[0]+(q[1][0]-q[0][0])*.8,endLon=start[1]+(q[1][1]-q[0][1])*.8;
 assert.equal(registry.resolveHorizontalMovement(start[0],start[1],endLat,endLon,start[2],.34).blocked,true);
 for(const [la,lo,asl] of [...treadPoints].reverse()){
  assert.equal(registry.resolveHorizontalMovement(previous[0],previous[1],la,lo,altitude,.34).blocked,false,'stair descent blocked');
  previous=[la,lo,asl];
  const sample=registry.querySurface(la,lo,altitude,1.5);
  assert.ok(Math.abs(sample.elevM-asl)<.002);
  assert.ok(altitude-sample.elevM<=.181);altitude=sample.elevM;
 }
 const [la,lo,asl]=mid(slab.triangles[0]);
 const floorSupport=registry.querySurface(la,lo,asl,1.5);
 assert.ok(Math.abs(floorSupport.elevM-asl)<.002);
 const below=toLocal(la,lo,asl-.4),above=toLocal(la,lo,asl+.4);
 const hit=new T.Raycaster(above,below.clone().sub(above).normalize(),0,above.distanceTo(below)).intersectObject(fmesh)[0];
 assert.ok(hit);assert.ok(hit.point.distanceTo(toLocal(la,lo,asl))<.015);
 const underside=new T.Raycaster(below,above.clone().sub(below).normalize(),0,above.distanceTo(below)).intersectObject(wmesh)[0];
 assert.ok(underside);assert.ok(underside.point.distanceTo(toLocal(la,lo,asl-.18))<.015);
 assert.ok(Math.abs(registry.queryInteriorCeiling(la,lo,asl-.4,asl+.1)!-(asl-.18))<.002);
 assert.equal(registry.isCameraObstructed(la,lo,asl-.09,.02),true);
 assert.ok(registry.querySpawnSurface(la,lo,1.5).elevM<asl-2);
 // Upper floor occupied volume no longer collides as a solid box.
 assert.equal(registry.isPointInsideBuilding(la,lo,asl,.01),false);
 // Missing source tags now admit a clearly inferred count if geometry fits.
 // Keep the prior no-phantom-floor negative control on an actual one-level envelope.
 const unknown=buildChunkBuildingsGeometry({...chunk,buildings:[{...source,height:4.2,heightEvidence:{source:'osm_levels_estimate',value:'1'}}]},lat,lon,my,mx,pipe);
 assert.equal(unknown.inspectRecords[0].constructedLevels,1);
 assert.equal(unknown.interiorStrips.some(v=>v.excludeFromSpawn),false);
 // The ordinary ground shell must stop a rising head at its real ceiling,
 // without granting a phantom upper floor or blocking open sky outside.
 const cap=unknown.colliders[0];assert.ok(cap.interiorCeilingM!==undefined);
 registry.registerChunk({...bounds,chunkId:'fixture',strips:unknown.interiorStrips,disks:[],
  barriers:unknown.interiorBarriers,buildings:unknown.colliders,culvertCount:0});
 const ceiling=cap.interiorCeilingM;
 assert.ok(Math.abs(registry.queryInteriorCeiling(lat,lon,ceiling-.2,ceiling+.2)!-ceiling)<.002);
 assert.equal(registry.queryInteriorCeiling(lat+.001,lon,ceiling-.2,ceiling+.2),null);
 assert.ok(unknown.walls);projection.geometry(unknown.walls);
 const groundWalls=new T.Mesh(unknown.walls,material);groundWalls.updateMatrixWorld(true);
 const from=toLocal(lat,lon,ceiling-.2),to=toLocal(lat,lon,ceiling+.2);
 const ceilingHit=new T.Raycaster(from,to.clone().sub(from).normalize(),0,from.distanceTo(to)).intersectObject(groundWalls)[0];
 assert.ok(ceilingHit);assert.ok(ceilingHit.point.distanceTo(toLocal(lat,lon,ceiling))<.015);
 for(const output of [mesh,unknown])for(const g of Object.values(output))if(g instanceof T.BufferGeometry)g.dispose();
 material.dispose();
}
console.log('Evidence-gated two-storey physical slab, stair, spawn and overhead regressions PASS');
