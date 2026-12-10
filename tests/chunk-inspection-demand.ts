/**
 * File: tests/chunk-inspection-demand.ts — production map/actor demand isolation.
 * Purpose: reproduce atlas panning replacing physical pins, verify bounded warm
 * inspection and destination preservation. Engineering layer; owns synthetic
 * chunk payloads, real archived directory IDs, controlled read promises.
 * Depends on src/world/narcoWorldRepo.ts, chunkRamCache.ts,
 * streaming/chunkInspectionView.ts, worldRegistryTypes.ts, node:fs/assert.
 * Consumer scripts/validateGeometry.mjs. Units: WGS84 degrees, operation counts.
 * No browser, external network, actual geometry or permanent storage writes.
 * Uses actual repository API and cache composition with injected read boundary;
 * no claim of live map rendering or measured hardware performance. Failure:
 * assertion/nonzero process exit. R105 physical consumer stages demand before publication.
 * Knowledge persistence.md, GOV-005, R99/R105.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {narcoWorldRepo as repo} from '../src/world/narcoWorldRepo.ts';
import {ChunkRamCache,type ChunkLoadResult} from '../src/world/chunkRamCache.ts';
import {ChunkInspectionView} from '../src/world/streaming/chunkInspectionView.ts';
import type {NarcoWorldManifest,NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

// Use the actual persisted directory, but controlled transport with no disk/IO mutation.
const manifest=JSON.parse(readFileSync(new URL('../public/narco-world/manifest.json',import.meta.url),'utf8')) as NarcoWorldManifest;
const oldRegion=Reflect.get(repo,'belizeRegion');
const originalLoad=repo.ensureChunkLoaded;
const cache=Reflect.get(repo,'ramChunks') as ChunkRamCache;
const result=(id:string):ChunkLoadResult=>({data:{id,row:0,col:0,bounds:{minLat:0,maxLat:1,minLon:0,maxLon:1},roads:[],buildings:[],waterways:[],naturalAreas:[],pois:[]},source:'narco-repo'});
const jobs:{id:string;resolve:(data:ChunkLoadResult)=>void}[]=[];
const active=(ids:readonly string[])=>[...cache.values()].filter(r=>ids.includes(r.id)&&r.memoryState==='ACTIVE').length;
let reads=0;
const tick=()=>new Promise<void>(resolve=>setImmediate(resolve));
try{
 Reflect.set(repo,'belizeRegion',manifest.regions[0]);
 const actor=repo.getNeighborhoodChunkIds(17.5,-88.2,1);
 const map=repo.getNeighborhoodChunkIds(16.15,-88.8,2);
 assert.equal(actor.length,8);assert.equal(map.length,23);
 assert.ok(actor.every(id=>!map.includes(id)));
 // Establish the actor neighborhood and a separate destination reservation.
 repo.ensureChunkLoaded=id=>cache.load(id,async()=>result(id),()=>{},()=>{});
 await Promise.all(actor.map(id=>repo.ensureChunkLoaded(id)));
 repo.stageActiveChunksAround(17.5,-88.2,1).commit();
 assert.equal(active(actor),8);
 const destination=repo.getNeighborhoodChunkIds(17.24,-88.78,1).filter(id=>!actor.includes(id)&&!map.includes(id));
 assert.ok(destination.length>0);
 const release=repo.reserveSpawnChunks(destination);
 try{
  await Promise.all(destination.map(id=>repo.ensureChunkLoaded(id)));
  repo.ensureChunkLoaded=(id,retained)=>cache.load(id,()=>new Promise<ChunkLoadResult>(resolve=>{reads++;jobs.push({id,resolve});}),()=>{},()=>{},()=>{},retained);
  // Remote atlas pan, repeated atlas/minimap renders and a second pan cannot
  // alter actor demand or consume more than four outstanding optional slots.
  assert.deepEqual(repo.getInspectionChunksAround(16.15,-88.8,2),[]);
  for(let i=0;i<20;i++)repo.getInspectionChunksAround(16.15,-88.8,2);
  repo.getInspectionChunksAround(17.5,-88.2,1);
  await tick();assert.equal(reads,4);assert.equal(active(actor),8);
  const stats=await repo.getStorageStats();
  assert.equal(stats.inspectionWork.outstanding,4);assert.equal(stats.inspectionWork.peakOutstanding,4);
  assert.ok(stats.inspectionWork.denied>0);
  for(const {id,resolve} of jobs.splice(0))resolve(result(id));
  await tick();
  assert.equal((await repo.getStorageStats()).inspectionWork.outstanding,0);
  const warm=repo.getInspectionChunksAround(16.15,-88.8,2);
  assert.equal(warm.length,4);assert.equal(active(actor),8);
  // Newly read map detail remains INACTIVE, not a competing physical demand.
  for(const data of warm)assert.equal([...cache.values()].find(r=>r.id===data.id)?.memoryState,'INACTIVE');
  for(const id of destination)assert.ok(cache.peek(id));
  await tick();assert.equal(reads,8);
  // Flush must not free unfinished optional admission; the same keys cannot
  // overrun the cap until the first read generation actually settles.
  repo.flushLayer3RamCache();repo.getInspectionChunksAround(16.15,-88.8,2);
  await tick();assert.equal(reads,8);
  assert.equal((await repo.getStorageStats()).inspectionWork.outstanding,4);
  for(const {id,resolve} of jobs.splice(0))resolve(result(id));await tick();
  assert.equal(cache.size,0);assert.equal((await repo.getStorageStats()).inspectionWork.outstanding,0);
  repo.getInspectionChunksAround(16.15,-88.8,2);await tick();assert.equal(reads,12);
  for(const {id,resolve} of jobs.splice(0))resolve(result(id));await tick();
 }finally{release();}
}finally{repo.ensureChunkLoaded=originalLoad;Reflect.set(repo,'belizeRegion',oldRegion);repo.flushLayer3RamCache();}

// Separate deterministic headroom control: leave three required read slots.
const limited=new ChunkRamCache(6);
const view=new ChunkInspectionView(limited,4,3);
assert.throws(()=>new ChunkInspectionView(limited,4,6),/headroom/);
const waiting:{id:string;resolve:(data:ChunkLoadResult)=>void}[]=[];
const load=(id:string,retained?:ReadonlySet<string>)=>limited.load(id,()=>new Promise<ChunkLoadResult>(resolve=>waiting.push({id,resolve})),()=>{},()=>{},()=>{},retained);
const required=load('actor-current');
view.collect(['m1','m2','m3','m4'],load);await tick();
assert.equal(limited.getWorkStats().outstanding,3);assert.equal(view.getWorkStats().outstanding,2);assert.equal(view.getWorkStats().headroomDeferred,2);
const requiredLater=['destination-1','destination-2','destination-3'].map(id=>load(id));await tick();
assert.equal(limited.getWorkStats().outstanding,6);
for(const {id,resolve} of waiting)resolve(result(id));await Promise.all([required,...requiredLater]);await tick();
assert.equal(view.getWorkStats().outstanding,0);assert.equal(limited.getWorkStats().outstanding,0);
// Oversized optional footprint: repeated redraws must not exchange one ready
// map record for another. Required loads can still evict optional map records.
const pressure=new ChunkRamCache(6,0,(()=>{let t=0;return()=>++t})());
const pressureView=new ChunkInspectionView(pressure,4,2);
let pressureReads=0;
const pressureLoad=(id:string,retained?:ReadonlySet<string>)=>pressure.load(id,async()=>{pressureReads++;return result(id);},()=>{},()=>{},()=>{},retained);
await Promise.all(['actor','destination'].map(id=>pressureLoad(id)));
pressure.setDemand(['actor']);const releasePressure=pressure.reserve(['destination']);
try{
 const footprint=['m1','m2','m3','m4','m5'];
 for(let frame=0;frame<12;frame++){pressureView.collect(footprint,pressureLoad);await tick();}
 assert.equal(pressureReads,6);assert.equal(pressureView.getWorkStats().residencyDeferred,11);
 assert.deepEqual([...pressure.keys()],['actor','destination','m1','m2','m3','m4']);
 // A required load wins even though all current map entries belong to the view.
 assert.ok(await pressureLoad('required-extra'));assert.equal(pressureReads,7);
 assert.ok(pressure.peek('actor'));assert.ok(pressure.peek('destination'));assert.ok(pressure.peek('required-extra'));
 // Pan to another footprint: previous optional entries may retire.
 pressureView.collect(['n1','n2'],pressureLoad);await tick();
 assert.ok(pressure.peek('n1'));assert.ok(pressure.peek('n2'));
 assert.ok(pressure.peek('actor'));assert.ok(pressure.peek('destination'));
}finally{releasePressure();}
// Actual shared renderer must use the optional API; physical owner remains the
// 3D manager. Static wiring is separate from the real repository controls above.
const renderer=readFileSync(new URL('../src/ui/internalMapRenderer.ts',import.meta.url),'utf8');
const manager=readFileSync(new URL('../src/planet/narcoChunk3dManager.ts',import.meta.url),'utf8');
assert.match(renderer,/narcoWorldRepo\.getInspectionChunksAround\(/);assert.doesNotMatch(renderer,/narcoWorldRepo\.stageActiveChunksAround\(/);
assert.match(manager,/narcoWorldRepo\.stageActiveChunksAround\(/);
console.log(JSON.stringify({status:'PASS',archivedActorIds:8,archivedRemoteMapIds:23,actorActiveAfterPan:8,firstOptionalReads:4,warmMapRecords:4,flushIsolation:true,headroomReserved:3,requiredAdmissionRecovery:true,destinationPinsPreserved:true,pressureRedraws:12,pressureInitialReads:6,requiredCanEvictMap:true,panCanReplaceOptional:true}));
