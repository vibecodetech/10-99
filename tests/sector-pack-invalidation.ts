/**
 * File: tests/sector-pack-invalidation.ts — transport lifecycle regression.
 * Purpose: prove per-key invalidation and stale failure isolation in production cache.
 * Responsibilities: controlled promises, replacement, admission and identity checks.
 * Non-responsibilities: HTTP, IndexedDB, GPU, geography or persistent deletion.
 * Engineering layer; depends on src/world/sectorPackCache.ts, worldRegistryTypes.ts,
 * node:assert/strict. Consumer scripts/validateGeometry.mjs. Counts, deterministic
 * microtask sequencing, no timers or IO. Failure: assertions fail the suite.
 * Knowledge hierarchical-world-streaming.md, persistence.md; CHANGELOG R98.
 * Status: candidate regression.
 */
import assert from 'node:assert/strict';
import {SectorPackCache} from '../src/world/sectorPackCache.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
type Pack=Record<string,NarcoChunkData>;
const pack=(id:string):Pack=>({[id]:{id,row:0,col:0,bounds:{minLat:0,maxLat:1,minLon:0,maxLon:1},roads:[],buildings:[],waterways:[],naturalAreas:[],pois:[]}});
function deferred(){let resolve!:(value:Pack)=>void,reject!:(error:Error)=>void;const promise=new Promise<Pack>((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
const cache=new SectorPackCache(2);
// Same-key replacement must not join a retired request or forget its outstanding lease.
const old=deferred(),replacement=deferred();
const stale=cache.get('key',()=>old.promise);await Promise.resolve();cache.invalidate('key');
const fresh=cache.get('key',()=>replacement.promise);assert.notEqual(stale,fresh);
assert.equal(cache.getWorkStats().outstanding,2);
assert.equal(await cache.get('overflow',async()=>{throw Error('must not run');}),null);
old.resolve(pack('obsolete'));assert.equal(await stale,null);
assert.equal(cache.get('key',async()=>{throw Error('lost replacement');}),fresh);
replacement.resolve(pack('current'));assert.deepEqual(await fresh,pack('current'));
assert.deepEqual(await cache.get('key',async()=>{throw Error('lost ready');}),pack('current'));
// Stale failure from an invalidated key must neither reject nor erase replacement.
const bad=deferred();const badReq=cache.get('failure',()=>bad.promise);await Promise.resolve();cache.invalidate('failure');
await cache.get('failure',async()=>pack('good'));bad.reject(Error('obsolete'));
assert.equal(await badReq,null);assert.deepEqual(await cache.get('failure',async()=>{throw Error('lost ready');}),pack('good'));
// A flushed failure is also stale; current transport errors still propagate.
const flushed=deferred();const flushedReq=cache.get('flushed',()=>flushed.promise);await Promise.resolve();cache.flush();flushed.reject(Error('obsolete generation'));
assert.equal(await flushedReq,null);await assert.rejects(cache.get('currentError',async()=>{throw Error('current error');}),/current error/);
// Invalidate before dispatch; do not invoke obsolete IO at all.
let dispatches=0;const skipped=cache.get('skip',async()=>{dispatches++;return pack('skip');});cache.invalidate('skip');
assert.equal(await skipped,null);assert.equal(dispatches,0);assert.equal(cache.getWorkStats().outstanding,0);
// A delayed verifier holding an older object cannot retire a newer ready or pending pack.
const inspected=pack('inspected');await cache.get('verified',async()=>inspected);
cache.invalidate('verified',inspected);const pendingNew=deferred();const newRead=cache.get('verified',()=>pendingNew.promise);
cache.invalidate('verified',inspected);assert.equal(cache.get('verified',async()=>{throw Error('new read retired');}),newRead);
const newer=pack('newer');pendingNew.resolve(newer);assert.equal(await newRead,newer);
cache.invalidate('verified',inspected);assert.equal(await cache.get('verified',async()=>{throw Error('new ready retired');}),newer);
cache.invalidate('verified',newer);assert.deepEqual(await cache.get('verified',async()=>pack('refetched')),pack('refetched'));
console.log('Sector-pack invalidation PASS: replacement, stale success/failure, flush failure, capacity, current error, conditional integrity identity and pre-dispatch skip');
