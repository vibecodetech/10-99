/**
 * File: tests/world-streaming-leases.ts — production L3 admission stress regression.
 * Purpose: reproduce abandoned request growth and prove bounded recovery.
 * Responsibilities: real chunk and sector cache controls, stale dispatch, failure,
 * deduplication, ready/demand protection, nested pack fallback and lease validation.
 * Non-responsibilities: browser fetch timing, byte accounting, terrain geometry,
 * persistent storage or GPU acceptance. Engineering layer; owns synthetic promises.
 * Depends on src/world/streaming/workLeasePool.ts, chunkRamCache.ts,
 * sectorPackCache.ts, worldRegistryTypes.ts, node:assert/strict.
 * Consumer: scripts/validateGeometry.mjs. Units: operation counts, injected ms.
 * Deterministic controlled settlement, no network or disk writes. Fail on assertion.
 * Knowledge hierarchical-world-streaming.md, persistence.md; GOV-005; CHANGELOG R97.
 * Status: candidate regression.
 */
import assert from 'node:assert/strict';
import {ChunkRamCache,type ChunkLoadResult} from '../src/world/chunkRamCache.ts';
import {SectorPackCache} from '../src/world/sectorPackCache.ts';
import {WorkLeasePool} from '../src/world/streaming/workLeasePool.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

const chunk=(id:string):NarcoChunkData=>({id,row:0,col:0,bounds:{minLat:0,maxLat:1,minLon:0,maxLon:1},roads:[],buildings:[],waterways:[],naturalAreas:[],pois:[]});
const result=(id:string):ChunkLoadResult=>({data:chunk(id),source:'narco-repo'});
const pack=(id:string)=>({[id]:chunk(id)});
const deferred=<T>()=>{
 let resolve!:(value:T)=>void,reject!:(reason:Error)=>void;
 const promise=new Promise<T>((res,rej)=>{resolve=res;reject=rej;});
 return {promise,resolve,reject};
};

// A release is single-owner and idempotent, even at a saturated boundary.
for(const invalid of [0,-1,NaN,Infinity,1.5,Number.MAX_SAFE_INTEGER+1])assert.throws(()=>new WorkLeasePool(invalid),/capacity/);
const pool=new WorkLeasePool(2);
const a=pool.tryAcquire(),b=pool.tryAcquire();
assert.ok(a);assert.ok(b);assert.equal(pool.tryAcquire(),null);a();a();
assert.equal(pool.stats().outstanding,1);
const c=pool.tryAcquire()!;b();b();assert.equal(pool.stats().outstanding,1);c();
assert.deepEqual(pool.stats(),{capacity:2,outstanding:0,peakOutstanding:2,denied:1});
assert.ok(Object.isFrozen(pool.stats()));

// Run the identical 20-generation baseline reproduction with noncooperative IO.
// No work is resolved until all attempted flushes complete.
const chunks=new ChunkRamCache(3),packs=new SectorPackCache(2);
let chunkStarts=0,packStarts=0,published=0,failures=0;
const chunkJobs:{id:string;job:ReturnType<typeof deferred<ChunkLoadResult>>}[]=[];
const packJobs:{id:string;job:ReturnType<typeof deferred<Record<string,NarcoChunkData>>>}[]=[];
const pending:Promise<unknown>[]=[];
for(let i=0;i<20;i++){
 const id=String(i);
 pending.push(chunks.load(id,()=>{chunkStarts++;const job=deferred<ChunkLoadResult>();chunkJobs.push({id,job});return job.promise;},()=>published++,()=>failures++));
 pending.push(packs.get(id,()=>{packStarts++;const job=deferred<Record<string,NarcoChunkData>>();packJobs.push({id,job});return job.promise;}));
 // Dispatch then invalidate without resolving the actual read.
 await Promise.resolve();chunks.flush();packs.flush();
 assert.ok(chunks.getWorkStats().outstanding<=3);assert.ok(packs.getWorkStats().outstanding<=2);
 assert.equal(chunks.size,0);assert.equal(packs.size,0);
}
assert.equal(chunkStarts,3);assert.equal(packStarts,2);
assert.deepEqual(chunks.getWorkStats(),{capacity:3,outstanding:3,peakOutstanding:3,denied:17});
assert.deepEqual(packs.getWorkStats(),{capacity:2,outstanding:2,peakOutstanding:2,denied:18});
// Old success and failure must both release their own lease, never publish.
chunkJobs[0].job.reject(Error('abandoned chunk'));for(const {id,job} of chunkJobs.slice(1))job.resolve(result(id));
for(const {id,job} of packJobs)job.resolve(pack(id));
assert.ok((await Promise.all(pending)).every(v=>v===null));
assert.equal(chunks.getWorkStats().outstanding,0);assert.equal(packs.getWorkStats().outstanding,0);
assert.equal(published,0);assert.equal(failures,0);

// Invalidated before microtask dispatch: no network/IDB loader invocation.
let skipped=0;
const beforeChunk=chunks.load('skip',async()=>{skipped++;return result('skip');},()=>published++,()=>failures++);
const beforePack=packs.get('skip',async()=>{skipped++;return pack('skip');});
chunks.flush();packs.flush();assert.equal(await beforeChunk,null);assert.equal(await beforePack,null);assert.equal(skipped,0);
assert.equal(chunks.getWorkStats().outstanding,0);assert.equal(packs.getWorkStats().outstanding,0);

// Shared pack requests must deduplicate at capacity; ready hits also bypass new admission.
await packs.get('ready',async()=>pack('ready'));
const p1=deferred<Record<string,NarcoChunkData>>(),p2=deferred<Record<string,NarcoChunkData>>();
const r1=packs.get('p1',()=>p1.promise),r2=packs.get('p2',()=>p2.promise);
assert.equal(packs.get('p1',async()=>{throw Error('duplicate');}),r1);
assert.ok((await packs.get('ready',async()=>{throw Error('ready hit');}))?.ready);
assert.equal(await packs.get('overflow',async()=>{throw Error('overflow loader');}),null);
// A chunk can fall back to an independent direct read when its optional pack is denied.
const nested=await chunks.load('nested',async()=>{
 const optional=await packs.get('unavailable',async()=>{throw Error('overflow loader');});
 assert.equal(optional,null);return result('nested');
},()=>published++,()=>failures++);
assert.equal(nested?.id,'nested');
p1.resolve(pack('p1'));p2.resolve(pack('p2'));await Promise.all([r1,r2]);
assert.equal(packs.size,2);assert.equal(packs.getWorkStats().outstanding,0);

// Synchronous exceptions and asynchronous rejected reads release capacity.
assert.equal(await chunks.load('bad',()=>{throw Error('bad chunk');},()=>published++,()=>failures++),null);
assert.equal(chunks.getWorkStats().outstanding,0);assert.equal(failures,1);
await assert.rejects(packs.get('bad',()=>{throw Error('bad pack');}),/bad pack/);
await assert.rejects(packs.get('bad',async()=>{throw Error('rejected pack');}),/rejected pack/);
assert.equal(packs.getWorkStats().outstanding,0);

// A denied new read cannot evict a ready record in a new generation.
const limited=new ChunkRamCache(2);const old=deferred<ChunkLoadResult>();
const abandoned=limited.load('abandoned',()=>old.promise,()=>{},()=>{});await Promise.resolve();limited.flush();
await limited.load('safe',async()=>result('safe'),()=>{},()=>{});limited.setDemand(['safe']);
const fresh=deferred<ChunkLoadResult>();const current=limited.load('fresh',()=>fresh.promise,()=>{},()=>{});
assert.equal(await limited.load('blocked',async()=>{throw Error('denied loader');},()=>{},()=>{}),null);
assert.ok(limited.peek('safe'));assert.equal(limited.getWorkStats().outstanding,2);
assert.equal(limited.load('fresh',async()=>{throw Error('duplicate');},()=>{},()=>{}),current);
old.resolve(result('abandoned'));assert.equal(await abandoned,null);
fresh.resolve(result('fresh'));assert.equal((await current)?.id,'fresh');assert.equal(limited.getWorkStats().outstanding,0);
assert.ok(limited.peek('safe'));assert.ok(limited.peek('fresh'));
console.log(JSON.stringify({status:'PASS',generations:20,chunkLimit:3,packLimit:2,chunkStarts,packStarts,initialDenied:{chunks:17,packs:18},stalePublications:0,preDispatchSkipped:2,settlementRecovery:true,nestedFallback:true,demandProtection:true}));
