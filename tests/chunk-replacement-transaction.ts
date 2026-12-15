/**
 * File: tests/chunk-replacement-transaction.ts — production L3 neighborhood failure/retry.
 * Owns CPU-only scene, immutable synthetic WGS84 road records and injected faults.
 * Depends on narcoChunk3dManager.ts, chunkGpuCandidate.ts, chunkGpuResources.ts,
 * worldCollisionSystem.ts, buildingDoorRuntime.ts, chunkGeodeticProjection.ts,
 * constructionElevationMemo.ts, residentCorridorCache.ts, narcoWorldRepo.ts,
 * chunkRamCache.ts, spawnPreparation.ts, three.
 * Consumer scripts/validateGeometry.mjs. WGS84 degrees, ECEF/metres, resource counts.
 * Real production builder, collision registry, repository RAM demand and ray probes;
 * only source transport/directory and browser-only material allocation are fixtures.
 * R105 disjoint failed/successful neighborhood transitions exercise actual ChunkRamCache;
 * synchronous cancellation from actual Three.js attachment retains old physics.
 * No live GPU or source survey.
 * Failures must preserve old bundles and dispose detached resources; same demand retries.
 * R106 tests deferred retirement, postcommit cancellation, explicit disposal error
 * reporting and all-resource cleanup without rejecting committed publication.
 * Depends additionally on chunkRetirementQueue.ts. R107 tests mutation of the
 * Three.js graph during retirement callbacks and exhaustive owned cleanup.
 * R108 recovery: diagnostic attachment guard and real backing-buffer accounting.
 * R95 adds actor-owned high-camera residency and camera-only release controls.
 * R87/R95 registers, unified-construction.md, CHANGELOG.md. Deterministic; no IO or L2 writes.
 * R195: fixture signature map uses exact ResidentAssetSignature tuple; residentAssetSignature.ts.
 * R221 injects duplicate physical leaf IDs before publication. No exports.
 * Dependencies also include node:assert/strict, floatingOrigin.ts, wgs84.ts,
 * worldRegistryTypes.ts, buildingInteriorShell.ts, buildingDoorGeometry.ts,
 * ownedBufferLedger.ts, chunkBufferAccounting.ts, chunkDebugOverlayBuilder.ts,
 * buildingNameSigns.ts. Implemented CPU test, see artifacts/r221-door-audit.md
 * for ownership decision, pending changelog and dependency links.
 */
import type {ResidentAssetSignature} from '../src/planet/residentAssetSignature.ts';
import assert from 'node:assert/strict';
import * as T from 'three';
import {NarcoChunk3dManager} from '../src/planet/narcoChunk3dManager.ts';
import {WorldCollisionSystem} from '../src/planet/worldCollisionSystem.ts';
import {BuildingDoorRuntime} from '../src/planet/buildingDoorRuntime.ts';
import {RevisionElevationMemo} from '../src/planet/constructionElevationMemo.ts';
import {ResidentCorridorCache} from '../src/planet/residentCorridorCache.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {geodeticToEcef} from '../src/geodesy/wgs84.ts';
import {narcoWorldRepo} from '../src/world/narcoWorldRepo.ts';
import {ChunkRamCache} from '../src/world/chunkRamCache.ts';
import {SpawnPreparation} from '../src/planet/spawnPreparation.ts';
import {ChunkGeodeticProjection} from '../src/planet/chunkGeodeticProjection.ts';
import type {LoadedChunkGpu,buildChunkGpuCandidate} from '../src/planet/chunkGpuCandidate.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
import {createInteriorShell} from '../src/planet/buildingInteriorShell.ts';
import {createEntryDoor,doorBarrier} from '../src/planet/buildingDoorGeometry.ts';
import {releaseChunkResources} from '../src/planet/chunkGpuResources.ts';
import {OwnedBufferLedger} from '../src/world/streaming/ownedBufferLedger.ts';
import {collectChunkBuffers} from '../src/planet/chunkBufferAccounting.ts';
import {createInfraDebugMaterials} from '../src/planet/chunkDebugOverlayBuilder.ts';
import {ChunkRetirementQueue} from '../src/planet/chunkRetirementQueue.ts';
import {buildBuildingSignBatches,type BuildingNameSign} from '../src/planet/buildingNameSigns.ts';

let rev=1,value=1,failSample=false;
const pipeline={getElevationRevision:()=>rev,sampleElevation:()=>{if(failSample)throw Error('fixture sample failure');return value;}};
const material=new T.MeshBasicMaterial({side:T.DoubleSide});
const doorRuntime=new BuildingDoorRuntime();
// Use the actual production prototype with CPU Three.js groups. No canvas is
// needed for these unnamed synthetic roads; shared material identity is tracked.
const manager=Object.assign(Object.setPrototypeOf(new T.Group(),NarcoChunk3dManager.prototype),{
 pipeline,isSoftwareGl:true,collision:new WorldCollisionSystem(),loaded:new Map<string,LoadedChunkGpu>(),doorRuntime,
 tempQuat:new T.Quaternion(),materials:new Proxy({},{get:()=>material}),foliage:new Proxy({},{get:()=>material}),
 bufferLedger:new OwnedBufferLedger<LoadedChunkGpu>(),debugOptions:{},debugMats:createInfraDebugMaterials(),revision:0,ownershipSignature:'',assetSignatures:new Map<string,ResidentAssetSignature>(),sourceInputs:new Map<string,NarcoChunkData>(),
 constructionElevation:new RevisionElevationMemo(pipeline),corridorCache:new ResidentCorridorCache(),reconciling:false,
}) as NarcoChunk3dManager;
// The production constructor is bypassed only for browser material fixtures.
Reflect.set(manager,'retirement',new ChunkRetirementQueue<LoadedChunkGpu>(entry=>Reflect.get(manager,'disposeEntry').call(manager,entry)));
const live=manager as unknown as {loaded:Map<string,LoadedChunkGpu>;buildChunkGpu:(...args:Parameters<typeof buildChunkGpuCandidate>)=>LoadedChunkGpu;ownershipSignature:string;applyDebugOverlaysToEntry:(entry:LoadedChunkGpu)=>void};
const makeChunk=(id:string,lat:number):NarcoChunkData=>({id,row:0,col:0,bounds:{minLat:lat-.001,maxLat:lat+.001,minLon:-88.201,maxLon:-88.199},
 roads:[{id:'road-'+id,name:'Road '+id,ref:'',highway:'residential',surface:'concrete',bridge:false,width:5,coords:[[lat,-88.2005],[lat,-88.1995]]}],buildings:[],waterways:[],naturalAreas:[],pois:[]});
let chunks=[makeChunk('a',17.5),makeChunk('b',17.502)];
// Exercise the real repository and RAM cache rather than mocking demand publication.
const saved={inside:narcoWorldRepo.isInsideBelize,ids:narcoWorldRepo.getNeighborhoodChunkIds,load:narcoWorldRepo.ensureChunkLoaded,release:narcoWorldRepo.releaseActiveDemand,cache:Reflect.get(narcoWorldRepo,'ramChunks')};
const ram=new ChunkRamCache(4);Reflect.set(narcoWorldRepo,'ramChunks',ram);
const loadFixture=(data:NarcoChunkData)=>ram.load(data.id,async()=>({data,source:'narco-repo'}),()=>{},()=>{});
await Promise.all(chunks.map(loadFixture));
let releases=0;narcoWorldRepo.isInsideBelize=()=>true;
narcoWorldRepo.getNeighborhoodChunkIds=(_lat,_lon,radius)=>{assert.equal(radius,1);return chunks.map(c=>c.id);};
narcoWorldRepo.ensureChunkLoaded=async id=>{const chunk=chunks.find(c=>c.id===id);return chunk?loadFixture(chunk):null;};
narcoWorldRepo.releaseActiveDemand=()=>{releases++;saved.release.call(narcoWorldRepo);};
const activeRam=()=>[...ram.values()].filter(r=>r.memoryState==='ACTIVE').map(r=>r.id).sort();
const origin=new FloatingOrigin();origin.setOrigin(geodeticToEcef(17.5,-88.2,0));
const sync=(alt=2)=>manager.syncAround(17.5,-88.2,origin,alt,false);
const support=(lat:number)=>manager.collision.queryInfrastructureSupportElev(lat,-88.2);
const build=live.buildChunkGpu.bind(manager);let failures=0,retries=0,sharedDisposals=0,doorDiagnosticControls=0,projectionCleanupControls=0;
material.addEventListener('dispose',()=>sharedDisposals++);
try{
 sync();
 // Real diagnostic attachment dispatches synchronous events; a cache flush must
 // be rejected while the owning physical neighborhood is being modified.
 const debugEntry=live.loaded.get('a')!;
 const oldAdd=debugEntry.group.add;
 const beforeDebugRevision=manager.getRevision();
 const initialBuffers=manager.getBufferStats();
 const measured=new Set([...live.loaded.values()].flatMap(e=>[...collectChunkBuffers(e)]));
 assert.equal(initialBuffers.uniqueBytes,[...measured].reduce((n,b)=>n+b.byteLength,0));
 assert.ok(initialBuffers.residentBytes>0);
 const beforeDebugBundles=manager.collision.getActiveBundles();
 let blockedFlush=false;
 debugEntry.group.add=function(...objects){
   try{manager.flushGpuCache();}catch(error){assert.match(String(error),/Flush during chunk reconciliation/);blockedFlush=true;}
   return oldAdd.apply(this,objects);
 };
 try{manager.setInfraDebugOptions({collisionOverlay:true});}finally{debugEntry.group.add=oldAdd;}
 assert.ok(manager.getBufferStats().residentBytes>initialBuffers.residentBytes);
 assert.equal(blockedFlush,true,'diagnostic attachment must reject reentrant flush');
 assert.equal(manager.getRevision(),beforeDebugRevision);
 assert.deepEqual(manager.collision.getActiveBundles(),beforeDebugBundles);
 manager.setInfraDebugOptions({collisionOverlay:false});
 // A disjoint destination that fails after the old actor is resident must
 // leave its RAM demand paired with its unchanged visible and physical support.
 const oldChunks=chunks;const oldBundles=manager.collision.getActiveBundles();
 const remote=makeChunk('remote',17.51);await loadFixture(remote);chunks=[remote];
 live.buildChunkGpu=()=>{throw Error('fixture remote staging failed');};
 try{assert.throws(()=>sync(),/remote staging failed/);}finally{live.buildChunkGpu=build;}
 assert.deepEqual(manager.collision.getActiveBundles(),oldBundles);
 assert.deepEqual(activeRam(),['a','b'],'Failed staging must retain old actor RAM demand');
 await loadFixture(makeChunk('optional-1',17.52));await loadFixture(makeChunk('optional-2',17.53));
 assert.ok(ram.peek('a'));assert.ok(ram.peek('b'));
 // Cancel the real spawn claim from a synchronous Three.js attachment event.
 // No mesh, collider or demand publication may survive cancellation before commit.
 await loadFixture(remote);
 const gate=new SpawnPreparation(1000),originalAdd=manager.add;
 const authorization=await gate.prepare({ids:[remote.id],reserve:ids=>narcoWorldRepo.reserveSpawnChunks(ids),
  load:async()=>Boolean(ram.peek(remote.id)),
  construct:(canPublish:()=>boolean)=>manager.syncAround(17.51,-88.2,origin,0,true,canPublish),notify:()=>{}});
 assert.ok(authorization);
 manager.add=function(...objects:T.Object3D[]){const result=originalAdd.apply(this,objects);gate.cancel();return result;};
 try{assert.equal(authorization.claim(),false);}finally{manager.add=originalAdd;}
 assert.deepEqual(manager.collision.getActiveBundles(),oldBundles,'Cancellation during attachment must not publish obsolete physics');
 assert.deepEqual(activeRam(),['a','b']);
 console.log('R105 cancelled destination attachment preserves previous physical ownership PASS');
 // A retirement callback must run after the synchronous actor handoff, not
 // cancel a successful physical publication while the actor remains behind.
 let retirementRan=false;
 live.loaded.get('a')!.geometries[0].addEventListener('dispose',()=>{retirementRan=true;gate.cancel();});
 const retirementPermit=await gate.prepare({ids:[remote.id],reserve:ids=>narcoWorldRepo.reserveSpawnChunks(ids),
  load:async()=>Boolean(ram.peek(remote.id)),construct:canPublish=>manager.syncAround(17.51,-88.2,origin,0,true,canPublish),notify:()=>{}});
 assert.ok(retirementPermit);
 assert.equal(retirementPermit.claim(),true,'Postcommit retirement must not reject the actor handoff');
 assert.equal(retirementRan,false,'Retirement callbacks must not execute inside the actor handoff');
 assert.ok(manager.getBufferStats().retiredBytes>0);assert.equal(manager.getBufferStats().stagedBytes,0);
 assert.deepEqual(activeRam(),['remote']);
 await Promise.resolve();assert.equal(retirementRan,true);assert.equal(manager.getBufferStats().retiredBytes,0);
 console.log('R106 postcommit retirement callback runs after actor admission PASS');
 // A successful disjoint handoff transfers the demand; old records may retire.
 await loadFixture(remote);sync();assert.deepEqual(activeRam(),['remote']);
 assert.equal(manager.collision.getActiveStats().activeChunks,1);
 chunks=oldChunks;await Promise.all(chunks.map(loadFixture));sync();assert.deepEqual(activeRam(),['a','b']);
 console.log('R105 real repository + physical neighborhood demand transaction PASS');
 // Repeat failures with a changed revision and actual new construction height.
 for(const stage of ['duplicate-door','second-builder','index','attach','revision','projection','plan','reentrant'] as const){
  const old=[...live.loaded.values()],oldBundles=manager.collision.getActiveBundles(),oldRev=manager.getRevision(),oldSignature=live.ownershipSignature;
  const beforeFailure=manager.getBufferStats().residentBytes;
  const oldSupport=support(17.502);assert.ok(oldSupport!==null);
  let oldDisposals=0;const staged=new Map<T.BufferGeometry,number>();
  for(const entry of old)for(const geo of entry.geometries)geo.addEventListener('dispose',()=>oldDisposals++);
  const marker=Error('fixture '+stage);const add=manager.add;const project=ChunkGeodeticProjection.prototype.geometry;
  // Inject at actual construction boundaries, not a copy of the transaction.
  live.buildChunkGpu=(...args)=>{
   if(stage==='second-builder'&&args[0].id==='b')throw marker;
   const entry=build(...args);
   // Simulate two fallback owners returning the same leaf key. Use the actual
   // pose builder and barrier conversion so normal staging owns both geometries.
   if(stage==='duplicate-door'){
    const lat=args[0].bounds.minLat,lon=-88.2,my=111132,mx=106100;
    const leaf={id:'shared',name:'Fixture',hinge:{e:0,s:0},ux:1,uz:0,width:1,height:2,floorY:1,lat,lon,my,mx};
    entry.doorResident=doorRuntime.prepare(entry.id,entry.group,[leaf],entry.collisionBundle.barriers,
     new ChunkGeodeticProjection(lat,lon,my,mx),material,entry.geometries);
    entry.collisionBundle={...entry.collisionBundle,barriers:doorRuntime.preparedBarriers(entry.doorResident)};
   }
   for(const geo of entry.geometries){staged.set(geo,0);geo.addEventListener('dispose',()=>staged.set(geo,staged.get(geo)!+1));}
   if(stage==='index'&&args[0].id==='b')entry.collisionBundle.minLat=NaN;
   if(stage==='revision'&&args[0].id==='b')rev++;
   return entry;
  };
  if(stage==='attach'||stage==='reentrant')manager.add=function(...objects:T.Object3D[]){
   const out=add.apply(this,objects);
   assert.deepEqual(manager.collision.getActiveBundles(),oldBundles);
   assert.ok(objects.every(o=>!o.visible));
   if(objects[0].name==='NarcoChunk_b'){
    if(stage==='reentrant')sync();else throw marker;
   }
   return out;
  };
  let rejectedGeometry:T.BufferGeometry|undefined,rejectedDisposed=0;
  if(stage==='projection')ChunkGeodeticProjection.prototype.geometry=function(geo:T.BufferGeometry){
   rejectedGeometry=geo;geo.addEventListener('dispose',()=>rejectedDisposed++);throw marker;
  };
  if(stage==='plan')failSample=true;
  rev++;value+=1;origin.setOrigin(geodeticToEcef(17.5,-88.2001,0));
  try{assert.throws(()=>sync(),{message: stage==='duplicate-door'?/Duplicate door pose owner/:/fixture|Invalid collision chunk bounds|Elevation revision changed|Reentrant chunk residency/},stage);}finally{manager.add=add;live.buildChunkGpu=build;ChunkGeodeticProjection.prototype.geometry=project;failSample=false;}
  if(stage==='projection'){assert.ok(rejectedGeometry);assert.equal(rejectedDisposed,1);projectionCleanupControls++;}
  assert.equal(manager.getBufferStats().stagedBytes,0);assert.equal(manager.getBufferStats().residentBytes,beforeFailure);
  assert.equal(manager.getRevision(),oldRev);assert.equal(live.ownershipSignature,oldSignature);
  assert.deepEqual([...live.loaded.values()],old);assert.deepEqual(manager.collision.getActiveBundles(),oldBundles);
  assert.deepEqual(manager.children,old.map(e=>e.group));assert.equal(oldDisposals,0);
  assert.equal(support(17.502),oldSupport);
  assert.equal(manager.probeVisibleSupport({latDeg:17.502,lonDeg:-88.2,altMeters:oldSupport},origin)!>oldSupport-.01,true);
  for(const entry of old)assert.deepEqual(entry.group.position,origin.ecefToLocal(entry.anchorEcef));
  assert.equal([...staged.values()].every(n=>n===1),true,'Each returned candidate geometry is retired once');
  assert.equal(sharedDisposals,0);failures++;
  sync();assert.equal(manager.getRevision(),oldRev+1);assert.notEqual(support(17.502),oldSupport);
  await Promise.resolve();
  assert.equal(oldDisposals,new Set(old.flatMap(e=>e.geometries)).size);
  assert.ok(old.every(e=>e.group.parent===null));assert.equal(manager.collision.getActiveStats().activeChunks,2);
  assert.ok([...live.loaded.values()].every(e=>doorRuntime.barriers(e.id).length===e.collisionBundle.barriers.length));
  const resident=[...live.loaded.values()];sync();assert.deepEqual([...live.loaded.values()],resident);retries++;
 }
 // An active physical actor must not lose a resident road merely because its
 // camera moves above the render-detail threshold. Keep mesh/support parity.
 const actorBefore=[...live.loaded.values()],actorRev=manager.getRevision(),actorSupport=support(17.502),beforeReleases=releases;
 const actorSync=manager.syncAround.bind(manager);
 for(const clearance of [4500,5000,24000,1_850_000]){
  actorSync(17.5,-88.2,origin,clearance,true);
  assert.equal(support(17.502),actorSupport,'High camera must not remove active actor support');
  assert.deepEqual([...live.loaded.values()],actorBefore);assert.equal(manager.getRevision(),actorRev);
  assert.equal(manager.collision.getActiveStats().activeChunks,2);assert.equal(releases,beforeReleases);
  assert.ok(manager.probeVisibleSupport({latDeg:17.502,lonDeg:-88.2,altMeters:actorSupport!},origin)!>actorSupport!-.01);
 }
 console.log('Actor-owned residency PASS: four high-camera clearances retain actual road mesh and support',actorSupport);

 // Hidden warm neighborhoods stay hidden after a failed reentry, then retry.
 sync(5000);assert.equal(manager.visible,false);assert.equal(support(17.502),null);assert.equal(releases,beforeReleases+1);
 sync(5000);assert.equal(releases,beforeReleases+1);
 rev++;value++;live.buildChunkGpu=()=>{throw Error('warm failure');};assert.throws(()=>sync());
 assert.equal(manager.visible,false);assert.equal(manager.collision.getActiveStats().activeChunks,0);
 live.buildChunkGpu=build;sync();assert.ok(manager.visible);assert.ok(support(17.502)!>0);failures++;retries++;
 // Eviction and membership change retain unchanged bundles, not unrelated rebuilds.
 const retained=live.loaded.get('a');chunks=chunks.slice(0,1);sync();assert.equal(live.loaded.get('a'),retained);
 assert.equal(support(17.502),null);assert.equal(manager.collision.getActiveStats().activeChunks,1);
 // Exercise actual manager door publication with the same real door runtime
 // and geometry contract produced by the building builder.
 const entry=live.loaded.get('a')!,lat=17.5,lon=-88.2,my=111132,mx=106100;
 const ring=[{e:0,s:0},{e:0,s:14},{e:10,s:14},{e:10,s:0}];
 const shell=createInteriorShell(ring,0,1.5,4.7,lat,lon,my,mx,'Fixture',1.4,2.25);assert.ok(shell);
 const door=createEntryDoor('manager-fixture',ring,shell);
 const pose=doorRuntime.prepare('a',entry.group,[door],entry.collisionBundle.barriers,new ChunkGeodeticProjection(lat,lon,my,mx),material,entry.geometries);
 doorRuntime.installPrepared('a',pose);entry.doorResident=pose;
 entry.collisionBundle={...entry.collisionBundle,barriers:doorRuntime.preparedBarriers(pose)};manager.collision.registerChunk(entry.collisionBundle);
 const player={latDeg:lat-7/my,lonDeg:lon-1.5/mx,altMeters:1.5};
 const before=pose.batch.geometry!.getAttribute('position').array.slice();
 const apply=live.applyDebugOverlaysToEntry;
 live.applyDebugOverlaysToEntry=()=>{throw Error('fixture diagnostic failure');};
 try{assert.throws(()=>manager.interactDoor(player),/fixture diagnostic failure/);}finally{live.applyDebugOverlaysToEntry=apply;}
 // Failure is diagnostic-only, and never leaves a closed collider/open leaf.
 assert.deepEqual(doorRuntime.barriers('a').at(-1),doorBarrier(door,false));
 assert.deepEqual(manager.collision.getActiveBundles()[0].barriers.at(-1),doorBarrier(door,false));
 assert.notDeepEqual(pose.batch.geometry!.getAttribute('position').array,before);
 assert.equal(manager.interactDoor(player),'Door opened.');
 assert.deepEqual(pose.batch.geometry!.getAttribute('position').array,before);doorDiagnosticControls++;
 // A disposal callback cannot prevent other resources from retiring or undo publication.
 const doomed=live.loaded.get('a')!;let disposed=0;
 for(const geo of doomed.geometries)geo.addEventListener('dispose',()=>disposed++);
 doomed.geometries[0].addEventListener('dispose',()=>{throw Error('fixture disposal listener');});
 const beforeRetirement=manager.getRetirementStats(),oldConsoleError=console.error;const cleanupErrors:unknown[][]=[];
 console.error=(...args:unknown[])=>cleanupErrors.push(args);
 try{
  rev++;value++;sync();
  assert.notEqual(live.loaded.get('a'),doomed);assert.equal(disposed,0);
  assert.equal(manager.getRetirementStats().pending,1);
  await Promise.resolve();
  assert.equal(disposed,new Set(doomed.geometries).size);
  assert.equal(manager.getRetirementStats().failed,beforeRetirement.failed+1);
  assert.equal(manager.getRetirementStats().pending,0);
  assert.equal(cleanupErrors.length,1);assert.match(String(cleanupErrors[0][0]),/Committed chunk retirement failed/);
 }finally{console.error=oldConsoleError;}
 assert.equal(manager.collision.getActiveStats().activeChunks,1);assert.ok(support(17.5)!>0);
 const finalRevision=manager.getRevision();sync();assert.equal(manager.getRevision(),finalRevision);
 manager.flushGpuCache();assert.equal(manager.getBufferStats().uniqueBytes,0);assert.equal(manager.children.length,0);assert.equal(manager.collision.getActiveStats().activeChunks,0);
 assert.throws(()=>doorRuntime.barriers('a'));assert.equal(sharedDisposals,0);
}finally{
 narcoWorldRepo.isInsideBelize=saved.inside;narcoWorldRepo.getNeighborhoodChunkIds=saved.ids;narcoWorldRepo.ensureChunkLoaded=saved.load;narcoWorldRepo.releaseActiveDemand=saved.release;Reflect.set(narcoWorldRepo,'ramChunks',saved.cache);
 live.buildChunkGpu=build;manager.flushGpuCache();material.dispose();
}
// Actual physical door pose/collision semantics: detached replacement retains
// session state and does not overwrite the old resident before publication.
const runtime=new BuildingDoorRuntime(),lat=17.5,lon=-88.2,my=111132,mx=106100;
const ring=[{e:0,s:0},{e:0,s:14},{e:10,s:14},{e:10,s:0}];
const shell=createInteriorShell(ring,0,1.5,4.7,lat,lon,my,mx,'Fixture',1.4,2.25);assert.ok(shell);
const door=createEntryDoor('fixture',ring,shell),projection=new ChunkGeodeticProjection(lat,lon,my,mx);
const first=new T.Group(),second=new T.Group(),owned:T.BufferGeometry[]=[],candidateOwned:T.BufferGeometry[]=[],mat=new T.MeshBasicMaterial();
runtime.register('door',first,[door],[],projection,mat,owned);
const outside={latDeg:lat-7/my,lonDeg:lon-1.5/mx,altMeters:1.5};
assert.equal(runtime.interact(outside,()=>{}),'Door closed.');
const oldBarrier=runtime.barriers('door');assert.deepEqual(oldBarrier,[doorBarrier(door,false)]);
second.visible=false;const candidate=runtime.prepare('door',second,[door],[],projection,mat,candidateOwned);
assert.deepEqual(runtime.barriers('door'),oldBarrier);assert.deepEqual(runtime.preparedBarriers(candidate),oldBarrier);
first.visible=false;second.visible=true;runtime.installPrepared('door',candidate);
assert.equal(runtime.interact(outside,()=>{}),'Door opened.');assert.deepEqual(runtime.barriers('door'),[doorBarrier(door,true)]);
releaseChunkResources(first,owned,[],null);releaseChunkResources(second,candidateOwned,[],null);runtime.clear();mat.dispose();
// Per-chunk instance buffers are owned independently of their shared base
// geometry and material. Duplicate geometry references still dispose once.
const shared=new T.BoxGeometry(),sharedMat=new T.MeshBasicMaterial(),local=new T.BoxGeometry();
const resourceGroup=new T.Group(),instance=new T.InstancedMesh(shared,sharedMat,1);
resourceGroup.add(instance,new T.Mesh(local,sharedMat));
let instanceDisposals=0,localDisposals=0,sharedGeoDisposals=0,sharedMatDisposals=0;
instance.addEventListener('dispose',()=>instanceDisposals++);local.addEventListener('dispose',()=>localDisposals++);
shared.addEventListener('dispose',()=>sharedGeoDisposals++);sharedMat.addEventListener('dispose',()=>sharedMatDisposals++);
releaseChunkResources(resourceGroup,[local,local],[],null);
assert.deepEqual([instanceDisposals,localDisposals,sharedGeoDisposals,sharedMatDisposals],[1,1,0,0]);
// Retirement must snapshot owned resources before removal/disposal events mutate
// the live graph. Removed siblings still belong to the retired bundle.
const host=new T.Group(),mutatingGroup=new T.Group();host.add(mutatingGroup);
const instances=Array.from({length:4},()=>new T.InstancedMesh(shared,sharedMat,1));
mutatingGroup.add(...instances);
const mutationCounts=[0,0,0,0];
instances.forEach((item,i)=>item.addEventListener('dispose',()=>mutationCounts[i]++));
mutatingGroup.addEventListener('removed',()=>instances[3].removeFromParent());
instances[0].addEventListener('dispose',()=>{instances[1].removeFromParent();throw Error('fixture graph mutation');});
const mutationGeometry=new T.BoxGeometry();let mutationGeometryDisposals=0;
mutationGeometry.addEventListener('dispose',()=>mutationGeometryDisposals++);
assert.throws(()=>releaseChunkResources(mutatingGroup,[mutationGeometry],[],null),AggregateError);
assert.deepEqual(mutationCounts,[1,1,1,1],'Retirement must attempt every originally owned instance despite graph mutation');
assert.equal(mutationGeometryDisposals,1,'Graph mutation must not skip owned geometry cleanup');
assert.deepEqual([sharedGeoDisposals,sharedMatDisposals],[0,0]);
console.log('R107 immutable retirement ownership PASS');
shared.dispose();sharedMat.dispose();
// An unavailable second canvas page must retire the completed first page,
// including its geometry, texture and material, rather than abandoning it.
const descriptor=Object.getOwnPropertyDescriptor(globalThis,'document');
const previousDispose={geometry:T.BufferGeometry.prototype.dispose,texture:T.Texture.prototype.dispose,material:T.Material.prototype.dispose};
let pages=0,pageGeometries=0,pageTextures=0,pageMaterials=0;
try{
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>{pages++;return {width:0,height:0,getContext:()=>pages===1?{fillRect(){},strokeRect(){},fillText(){},measureText(){return {width:10};}}:null};}}});
 T.BufferGeometry.prototype.dispose=function(){pageGeometries++;previousDispose.geometry.call(this);};
 T.Texture.prototype.dispose=function(){pageTextures++;previousDispose.texture.call(this);};
 T.Material.prototype.dispose=function(){pageMaterials++;previousDispose.material.call(this);};
 const signs:BuildingNameSign[]=Array.from({length:129},(_,i)=>({id:String(i),name:'Fixture',x:i,y:2,z:0,dx:1,dz:0,width:1,height:.4}));
 assert.throws(()=>buildBuildingSignBatches(signs),/canvas unavailable/);
 assert.deepEqual([pages,pageGeometries,pageTextures,pageMaterials],[2,1,1,1]);
}finally{
 T.BufferGeometry.prototype.dispose=previousDispose.geometry;T.Texture.prototype.dispose=previousDispose.texture;T.Material.prototype.dispose=previousDispose.material;
 if(descriptor)Object.defineProperty(globalThis,'document',descriptor);else Reflect.deleteProperty(globalThis,'document');
}
console.log(JSON.stringify({status:'PASS',failedNeighborhoods:failures,retries,retainedSupport:true,resourceRetirement:true,cleanupAfterCommit:true,doorPoseRetention:true,doorDiagnosticControls,projectionCleanupControls,instanceCleanupControls:1,signPageCleanupControls:1}));
