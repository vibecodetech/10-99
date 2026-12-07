/**
 * File: tests/chunk-ram-cache.ts
 * Purpose: exercise real transient cache classes under async races and capacity pressure.
 * Responsibilities: demand isolation, bounded LRU, retry, stale success/failure,
 * parsed pack invalidation, visibility queries, IndexedDB abort/blocked fallback.
 * Non-responsibilities: full browser timing, GPU performance or permanent data migration.
 * Layer: engineering regression; owns synthetic chunk records and deferred promises.
 * Depends on src/world/chunkRamCache.ts, sectorPackCache.ts, worldRegistryTypes.ts,
 * src/planet/narcoChunk3dManager.ts, src/world/narcoIndexedDb.ts, node:assert/strict.
 * Consumer: package.json test:unit. Units: deterministic injected ms, counts.
 * No network or storage writes; fake IndexedDB tests only event contract.
 * Failure: nonzero exit; no skipped cases. Knowledge persistence.md, validation.md;
 * CHANGELOG.md (0.1.12-alpha, R105, R106).
 * R106 verifies reentrant publication/readiness invalidation and diagnostic-only
 * observer exceptions. R107 tests failure-observer isolation and cooldown.
 * R105 staged physical demand, capacity,
 * supersession, flush and exactly-once release. Status: CI pending.
 */
import assert from 'node:assert/strict';
import {ChunkRamCache,type ChunkLoadResult,type ChunkLoadFailure} from '../src/world/chunkRamCache.ts';
import {SectorPackCache} from '../src/world/sectorPackCache.ts';
import {NarcoChunk3dManager} from '../src/planet/narcoChunk3dManager.ts';
import {NarcoIndexedDb} from '../src/world/narcoIndexedDb.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

function chunk(id:string):NarcoChunkData{
 return {id,row:0,col:0,bounds:{minLat:0,maxLat:1,minLon:0,maxLon:1},roads:[],buildings:[],waterways:[],naturalAreas:[],pois:[]};
}
const result=(id:string):ChunkLoadResult=>({data:chunk(id),source:'narco-repo'});
function deferred<T>(){
 let resolve!:(value:T)=>void,reject!:(error:Error)=>void;
 const promise=new Promise<T>((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};
}
let time=0,published:string[]=[],failures:ChunkLoadFailure[]=[],notifications=0;
const cache=new ChunkRamCache(3,3000,()=>time);
const publish=(d:NarcoChunkData)=>published.push(d.id);
const onFailure=(f:ChunkLoadFailure)=>failures.push(f);
const load=(id:string)=>cache.load(id,async()=>result(id),publish,onFailure,()=>notifications++);
const state=(id:string)=>[...cache.values()].find(r=>r.id===id)?.memoryState;

// Deduplicate requests, then move before completion: only current demand is active.
cache.setDemand(['a']);
const old=deferred<ChunkLoadResult>();
const req=cache.load('a',()=>old.promise,publish,onFailure,()=>notifications++);
assert.equal(cache.load('a',()=>{throw Error('duplicate loader');},publish,onFailure),req);
cache.setDemand(['b']);
old.resolve(result('a'));
assert.equal((await req)?.id,'a');assert.equal(state('a'),'INACTIVE');
time++;await load('b');assert.equal(state('b'),'ACTIVE');
time++;await load('c');assert.equal(state('c'),'INACTIVE');
const before=[...cache.values()].map(r=>[r.id,r.memoryState,r.lastUsedMs]);
time++;assert.equal(cache.peek('a')?.id,'a');assert.equal(cache.peek('unknown'),null);
assert.deepEqual([...cache.values()].map(r=>[r.id,r.memoryState,r.lastUsedMs]),before);
await load('d');assert.equal(cache.size,3);assert.equal(cache.peek('a'),null);assert.equal(state('b'),'ACTIVE');

// Failed loads back off without re-running IO. A retry at expiry succeeds.
let attempts=0;
const fail=()=>cache.load('bad',async()=>{attempts++;throw Error('fixture checksum failure');},publish,onFailure);
assert.equal(await fail(),null);assert.equal(attempts,1);assert.equal(cache.getFailure('bad')?.message,'fixture checksum failure');
assert.equal(await fail(),null);assert.equal(attempts,1);
time+=3000;assert.equal((await load('bad'))?.id,'bad');assert.equal(cache.getFailure('bad'),undefined);

// Flush during IO, reload the same ID before the old request settles. Old
// success and old failure must not publish, remove or poison the new request.
cache.flush();published=[];failures=[];notifications=0;
const stale=deferred<ChunkLoadResult>();
const staleReq=cache.load('same',()=>stale.promise,publish,onFailure,()=>notifications++);
await Promise.resolve();
assert.equal(cache.flush(),1);
const fresh=deferred<ChunkLoadResult>();
const freshReq=cache.load('same',()=>fresh.promise,publish,onFailure,()=>notifications++);
stale.resolve(result('same'));assert.equal(await staleReq,null);
assert.equal(cache.load('same',()=>{throw Error('lost new request');},publish,onFailure),freshReq);
fresh.resolve(result('same'));assert.equal((await freshReq)?.id,'same');
assert.deepEqual(published,['same']);assert.equal(notifications,1);
const staleError=deferred<ChunkLoadResult>();
const staleFailureReq=cache.load('late',()=>staleError.promise,publish,onFailure);
await Promise.resolve();cache.flush();
await load('late');staleError.reject(Error('stale failure'));
assert.equal(await staleFailureReq,null);assert.equal(cache.getFailure('late'),undefined);assert.equal(cache.peek('late')?.id,'late');
assert.deepEqual(failures,[]);

// A real readiness subscriber may synchronously flush the cache. The caller
// must not receive a ready record that no longer belongs to its generation.
const invalidated=await cache.load('notify-flush',async()=>result('notify-flush'),publish,onFailure,()=>cache.flush());
assert.equal(invalidated,null,'Readiness callback invalidated the load before settlement');
assert.equal(cache.peek('notify-flush'),null);
const publishInvalidated=await cache.load('publish-flush',async()=>result('publish-flush'),()=>cache.flush(),onFailure);
assert.equal(publishInvalidated,null);assert.equal(cache.peek('publish-flush'),null);
const oldObserverConsole=console.error;const observerErrors:unknown[][]=[];
try{
 console.error=(...args:unknown[])=>observerErrors.push(args);
 const observed=await cache.load('observer-throws',async()=>result('observer-throws'),publish,onFailure,()=>{throw Error('fixture observer');});
 assert.equal(observed?.id,'observer-throws');assert.equal(cache.peek('observer-throws'),observed);
 assert.equal(cache.getFailure('observer-throws'),undefined);assert.equal(observerErrors.length,1);
}finally{console.error=oldObserverConsole;}

// Failure reporting is observational, not the owner's asynchronous failure
// contract. A diagnostic exception must not turn a handled load into rejection.
const oldFailureConsole=console.error;const failureObserverErrors:unknown[][]=[];
try{
 console.error=(...args:unknown[])=>failureObserverErrors.push(args);
 const observedFailure=await cache.load('failure-observer',async()=>{throw Error('fixture source failed');},publish,()=>{throw Error('fixture failure observer');});
 assert.equal(observedFailure,null,'Source failure must resolve null even if its diagnostic observer throws');
 assert.equal(cache.getFailure('failure-observer')?.message,'fixture source failed');
 assert.equal(cache.hasPending('failure-observer'),false);assert.equal(cache.getWorkStats().outstanding,0);
 assert.equal(failureObserverErrors.length,1);
}finally{console.error=oldFailureConsole;}

// Hard admission bound protects demanded ready records and in-flight requests.
cache.flush();cache.setDemand(['x','y','z']);
await Promise.all(['x','y','z'].map(load));
assert.equal(await load('overflow'),null);assert.equal(cache.size,3);
assert.throws(()=>cache.setDemand(['a','b','c','d']),/capacity/);

// Destination reservation survives render-demand changes; does not mark records active.
cache.flush();cache.setDemand(['old']);
await load('old');const release=cache.reserve(['destination']);
time++;await load('destination');assert.equal(state('destination'),'INACTIVE');
await load('warm');await load('new');assert.ok(cache.peek('destination'));assert.equal(cache.peek('warm'),null);
cache.setDemand(['new']);assert.ok(cache.peek('destination'));
assert.throws(()=>cache.reserve(['a','b','c']),/capacity/);
release();await load('later');assert.equal(cache.peek('old'),null);
const oldRelease=cache.reserve(['destination']);cache.flush();
const newRelease=cache.reserve(['fresh']);oldRelease();
await load('fresh');assert.equal(state('fresh'),'INACTIVE');newRelease();

// Staged physical demand reserves both neighborhoods. A failure can discard
// the candidate without restoring an obsolete snapshot over a newer actor.
cache.flush();cache.setDemand(['actor']);await load('actor');
const stage=cache.stageDemand(['candidate']);await load('candidate');
assert.equal(state('actor'),'ACTIVE');assert.equal(state('candidate'),'INACTIVE');
assert.throws(()=>cache.stageDemand(['too','many']),/capacity/);
await load('optional-1');await load('optional-2');
assert.ok(cache.peek('actor'));assert.ok(cache.peek('candidate'));
stage.release();stage.release();assert.throws(()=>stage.commit(),/retired/);
assert.equal(state('actor'),'ACTIVE');
const first=cache.stageDemand(['candidate']);const competing=cache.stageDemand(['other']);
first.commit();assert.equal(state('candidate'),'ACTIVE');assert.equal(state('actor'),'INACTIVE');
assert.throws(()=>competing.commit(),/superseded/);assert.throws(()=>first.commit(),/retired/);
const obsoleteDemand=cache.stageDemand(['actor']);cache.flush();
cache.setDemand(['fresh']);await load('fresh');
assert.throws(()=>obsoleteDemand.commit(),/superseded/);obsoleteDemand.release();
assert.equal(state('fresh'),'ACTIVE');
console.log('R105 physical demand stage PASS: reservations, abandonment, competing publication, capacity and flush');

// Parsed packs are true LRU, exact capacity, and independently flush-safe.
const packs=new SectorPackCache(2);
let reads=0;
const fetchPack=(id:string)=>packs.get(id,async()=>{reads++;return {[id]:chunk(id)};});
await fetchPack('a');await fetchPack('b');await fetchPack('a');await fetchPack('c');
assert.equal(reads,3);assert.equal(packs.size,2);
await fetchPack('a');assert.equal(reads,3);await fetchPack('b');assert.equal(reads,4);
packs.invalidate('b');await fetchPack('b');assert.equal(reads,5);
const late=deferred<Record<string,NarcoChunkData>>();
const pending=packs.get('late',()=>late.promise);
await Promise.resolve();packs.flush();
const newPack=fetchPack('late');late.resolve({old:chunk('old')});
assert.equal(await pending,null);assert.ok((await newPack)?.late);assert.equal(packs.size,1);

// No GPU/DOM construction is needed to test the visibility query contract.
// Supply a deliberately visible stale child beneath a hidden parent.
const manager=Object.assign(Object.create(NarcoChunk3dManager.prototype) as object,{
 visible:false,loaded:new Map([['stale',{group:{visible:true},ownedCanals:[{}],walkableBridges:[{}],buildingRecords:[]}]]),
}) as unknown as NarcoChunk3dManager;
assert.deepEqual(manager.getVisibleCanalSegments(),[]);
assert.deepEqual(manager.getWalkableBridges(),[]);
assert.equal(manager.inspectNearestBuilding(0,0),null);
assert.equal(manager.isPointOccupied(0,0),false);

// Fake only browser event delivery. Blocked DB open resolves instead of
// hanging; an eventual connection closes, and aborted put resolves false.
const original=Object.getOwnPropertyDescriptor(globalThis,'indexedDB');
try{
 let openRequest:any,closed=0,transaction:any;
 Object.defineProperty(globalThis,'indexedDB',{configurable:true,value:{open(){openRequest={};return openRequest;}}});
 const blocked=new NarcoIndexedDb(),pendingRead=blocked.get('baseline_chunks','x');
 openRequest.onblocked();assert.equal(await pendingRead,null);
 openRequest.result={close(){closed++;}};openRequest.onsuccess();assert.equal(closed,1);
 const db=new NarcoIndexedDb(),pendingPut=db.put('baseline_chunks',{key:'x',buildId:'fixture',storedAt:0,byteSize:0,payload:chunk('x')});
 openRequest.result={close(){closed++;},transaction(){transaction={objectStore:()=>({put(){}})};return transaction;}};
 openRequest.onsuccess();await Promise.resolve();
 assert.ok(transaction);transaction.onabort();assert.equal(await pendingPut,false);
 openRequest.result.onversionchange();assert.equal(closed,2);
}finally{
 if(original)Object.defineProperty(globalThis,'indexedDB',original);else Reflect.deleteProperty(globalThis,'indexedDB');
}
console.log('Chunk RAM/sector cache race, demand, capacity, cooldown, hidden GPU queries and IndexedDB events PASS');
