/**
 * File: tests/resident-building-access-context.ts — symmetric boundary clearance.
 * Purpose: verify actual production staging and building entrance ownership when
 * co-resident sources belong to adjacent chunks; no survey or live GPU claim.
 * Depends on narcoChunk3dManager.ts, chunkGpuCandidate.ts, worldCollisionSystem.ts,
 * buildingDoorRuntime.ts, constructionElevationMemo.ts, residentCorridorCache.ts,
 * residentRoadBuildingContext.ts, chunkMilepostBuilder.ts, chunkCorridorTopology.ts,
 * floatingOrigin.ts, wgs84.ts, localWgs84Metric.ts, chunkRetirementQueue.ts,
 * ownedBufferLedger.ts, chunkDebugOverlayBuilder.ts, worldRegistryTypes.ts, Three.js.
 * Consumer scripts/validateGeometry.mjs. WGS84 degrees / local metres / ASL.
 * Synthetic ground and immutable source records; deterministic, no IO or mutation.
 * Mapped opening must not move to evade a blocked approach. Road/building
 * emission stays single-owner, removal and same-ID replacement invalidate access.
 * Knowledge physical-world-roadmap.md, unified-construction.md, R111 register.
 * Status: R111 regression candidate; owner validation outstanding.
 * R195: fixture signature map uses exact ResidentAssetSignature tuple; residentAssetSignature.ts.
 */
import type {ResidentAssetSignature} from '../src/planet/residentAssetSignature.ts';
import assert from 'node:assert/strict';
import * as T from 'three';
import {NarcoChunk3dManager} from '../src/planet/narcoChunk3dManager.ts';
import type {LoadedChunkGpu} from '../src/planet/chunkGpuCandidate.ts';
import {WorldCollisionSystem} from '../src/planet/worldCollisionSystem.ts';
import {BuildingDoorRuntime} from '../src/planet/buildingDoorRuntime.ts';
import {RevisionElevationMemo} from '../src/planet/constructionElevationMemo.ts';
import {ResidentCorridorCache} from '../src/planet/residentCorridorCache.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {geodeticToEcef} from '../src/geodesy/wgs84.ts';
import {ChunkRetirementQueue} from '../src/planet/chunkRetirementQueue.ts';
import {OwnedBufferLedger} from '../src/world/streaming/ownedBufferLedger.ts';
import {createInfraDebugMaterials} from '../src/planet/chunkDebugOverlayBuilder.ts';
import type {NarcoBuilding,NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';

import {mergeResidentAccessRoads} from '../src/planet/residentRoadBuildingContext.ts';
import {buildChunkMileposts} from '../src/planet/chunkMilepostBuilder.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
// Place the mapped wall on the boundary; its outward approach belongs to the
// adjoining cell. Repeat in both hemispheres and high latitude.
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 const geo=(e:number,s:number):[number,number]=>[lat-s/my,lon+e/mx];
 const building:NarcoBuilding={id:'b_fixture',name:'',kind:'residential',height:6.4,
  heightEvidence:{source:'osm_height',value:'6.4'},reportedLevels:2,roofShape:'flat',center:geo(4.5,6),
  footprint:[geo(0,0),geo(0,3),geo(0,12),geo(9,12),geo(9,0),geo(0,0)],
  mappedEntrances:[{sourceNodeId:'7',coordinate:geo(0,3),tags:{entrance:'main',width:'1.2',height:'2.2'},widthM:1.2,heightM:2.2}]};
 const road:NarcoRoad={id:'w_fixture',name:'Boundary road',ref:'',highway:'residential',surface:'asphalt',bridge:false,width:4,widthEvidence:{source:'osm_width',value:'4'},coords:[geo(-2.3,-5),geo(-2.3,16)]};
 const obstacle:NarcoBuilding={...building,id:'b_obstacle',name:'',center:geo(-2,3),mappedEntrances:undefined,footprint:[geo(-4,0),geo(-4,6),geo(-.08,6),geo(-.08,0)]};
 const empty=(id:string,col:number):NarcoChunkData=>({id,row:0,col,bounds:{minLat:lat-.001,maxLat:lat+.001,minLon:col===0?lon-.002:lon,maxLon:col===0?lon:lon+.002},roads:[],buildings:[],waterways:[],naturalAreas:[],pois:[]});
 const owner={...empty('east',1),buildings:[building]};
 const neighbor=empty('west',0),withRoad={...neighbor,roads:[road]},withBuilding={...neighbor,buildings:[obstacle]};
 // Duplicate whole-way copies are accepted only with identical content.
 const copy={...withRoad,id:'copy',roads:[structuredClone(road)]};
 assert.equal(mergeResidentAccessRoads([withRoad,copy]).length,1);
 assert.throws(()=>mergeResidentAccessRoads([withRoad,{...copy,roads:[{...road,width:5}]}]),/Conflicting resident road source/);
 const source=JSON.stringify([owner,neighbor,withRoad,withBuilding]);
const pipeline={getElevationRevision:()=>1,sampleElevation:()=>2};
const roadMat=new T.MeshBasicMaterial({side:T.DoubleSide}),otherMat=new T.MeshBasicMaterial({side:T.DoubleSide}),baseGeo=new T.BoxGeometry();
// Use real production geometry/physics; only browser-specific materials and
// texture generation are substituted, as in chunk-replacement-transaction.ts.
const manager=Object.assign(Object.setPrototypeOf(new T.Group(),NarcoChunk3dManager.prototype),{
 pipeline,isSoftwareGl:true,collision:new WorldCollisionSystem(),loaded:new Map<string,LoadedChunkGpu>(),doorRuntime:new BuildingDoorRuntime(),
 tempQuat:new T.Quaternion(),materials:new Proxy({},{get:(_target,key)=>['asphaltMat','concreteRoadMat','unpavedMat'].includes(String(key))?roadMat:otherMat}),
 foliage:new Proxy({},{get:(_target,key)=>String(key).endsWith('Mat')?otherMat:baseGeo}),
 bufferLedger:new OwnedBufferLedger<LoadedChunkGpu>(),debugOptions:{},debugMats:createInfraDebugMaterials(),revision:0,ownershipSignature:'',assetSignatures:new Map<string,ResidentAssetSignature>(),sourceInputs:new Map<string,NarcoChunkData>(),
 constructionElevation:new RevisionElevationMemo(pipeline),corridorCache:new ResidentCorridorCache(),reconciling:false,
}) as NarcoChunk3dManager;
Reflect.set(manager,'retirement',new ChunkRetirementQueue<LoadedChunkGpu>(entry=>Reflect.get(manager,'disposeEntry').call(manager,entry)));
const loaded=Reflect.get(manager,'loaded') as Map<string,LoadedChunkGpu>;
const origin=new FloatingOrigin();origin.setOrigin(geodeticToEcef(lat,lon,0));
const reconcile=(chunks:readonly NarcoChunkData[])=>{
 // Only bypass repository I/O; the same production staging/publication and
 // owner-selection method performs topology, mesh and collision construction.
 Reflect.get(manager,'retirement').drain();
 Reflect.get(manager,'reconcileReadyChunks').call(manager,chunks,origin,false,()=>{});
 manager.updateMatrixWorld(true);
};
 const measure=()=>{
  const entry=loaded.get(owner.id)!;
  const record=entry.buildingRecords.find(b=>b.id===building.id)!;
  assert.ok(record);assert.equal(typeof record.constructedLevels,'number');
  return {levels:record.constructedLevels!,steps:entry.collisionBundle.strips.filter(s=>s.kind==='building_entry').length,height:record.heightM,width:record.widthM,depth:record.depthM};
 };
 try{
  reconcile([owner,neighbor]);const initial=measure();const before=loaded.get(owner.id);
  assert.ok(initial.levels>0&&initial.steps>0,JSON.stringify(initial));
  reconcile([owner,withRoad]);const blocked=measure();console.log('Foreign road entry witness',JSON.stringify({lat,initial,blocked}));
  assert.equal(blocked.levels,0,'Neighbor-owned road must block mapped stair admission');assert.equal(blocked.steps,0);
  const old=loaded.get(owner.id);
  // Conflicting replicated records must not displace the published physical set.
  assert.throws(()=>reconcile([owner,withRoad,{...copy,roads:[{...road,width:5}]}]),/Conflicting resident road source/);
  assert.equal(loaded.get(owner.id),old);assert.deepEqual(measure(),blocked);
  assert.notEqual(loaded.get(owner.id),before,'Foreign road source change must invalidate entry');
  assert.deepEqual([blocked.height,blocked.width,blocked.depth],[initial.height,initial.width,initial.depth]);
  reconcile([owner,neighbor]);assert.deepEqual(measure(),initial);
  reconcile([withBuilding,owner]);const overlap=measure();console.log('Foreign footprint entry witness',JSON.stringify({lat,overlap}));
  assert.equal(overlap.levels,0,'Neighbor-owned footprint must block mapped entry');assert.equal(overlap.steps,0);
  assert.equal(manager.collision.getActiveBundles().flatMap(c=>c.buildings).filter(c=>c.id===obstacle.id).length,1);
  const retained=loaded.get(owner.id);reconcile([owner,withBuilding]);assert.equal(loaded.get(owner.id),retained);
  reconcile([owner,neighbor]);assert.deepEqual(measure(),initial);
  assert.equal(JSON.stringify([owner,neighbor,withRoad,withBuilding]),source);
  // A park owned by the east cell can extend into the west. The original
  // source area and its emission owner remain intact; co-resident roof/crown
  // clearance must prevent instances inside the separately owned building.
  const park={...owner,naturalAreas:[{id:'park',name:'',kind:'park',coords:[geo(-42,-20),geo(-42,20),geo(-2,20),geo(-2,-20)]}]};
  const roof:NarcoBuilding={...obstacle,id:'b_roof',center:geo(-22,0),footprint:[geo(-44,-22),geo(-44,22),geo(-.1,22),geo(-.1,-22)]};
  const foliageCount=()=>loaded.get(park.id)!.group.children.filter((o):o is T.InstancedMesh=>o instanceof T.InstancedMesh).reduce((n,o)=>n+o.count,0);
  reconcile([park,neighbor]);const planted=foliageCount();assert.ok(planted>0);
  reconcile([park,{...neighbor,buildings:[roof]}]);assert.equal(foliageCount(),0,'Foreign footprint must exclude overlapping urban vegetation');
  console.log('Foreign park/roof occupancy witness',JSON.stringify({lat,planted,blocked:foliageCount()}));
  // Use the actual sign/collider builder separately from canvas rendering.
  const [mileLat,mileLon]=geo(.1,3),mile={...empty('east',1),pois:[{id:'mile',name:'',kind:'highway_milepost',lat:mileLat,lon:mileLon,milepost:{mile:1,source:'synthetic',facingDeg:90}}]};
  const corridor=resolveChunkCorridorTopology(mile,lat,lon,my,mx,pipeline);
  const clearSign=buildChunkMileposts(mile,lat,lon,my,mx,pipeline,corridor);assert.equal(clearSign.colliders.length,2);clearSign.geometry?.dispose();
  const blockedSign=buildChunkMileposts(mile,lat,lon,my,mx,pipeline,corridor,{roads:[road],buildings:[]});
  assert.equal(blockedSign.geometry,null);assert.equal(blockedSign.colliders.length,0);assert.equal(blockedSign.unresolved.length,1);
  const roofSign=buildChunkMileposts(mile,lat,lon,my,mx,pipeline,corridor,{roads:[],buildings:[obstacle]});
  assert.equal(roofSign.geometry,null);assert.equal(roofSign.colliders.length,0);assert.equal(roofSign.unresolved.length,1);
 }finally{manager.flushGpuCache();roadMat.dispose();otherMat.dispose();baseGeo.dispose();}
}
console.log('Symmetric co-resident building access and immutable ownership PASS');
