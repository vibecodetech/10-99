/**
 * File: tests/spawn-preparation.ts — destination generation and load-gate regression.
 * Engineering layer; synthetic deferred loaders and injected callbacks.
 * Depends on ../src/planet/spawnPreparation.ts, ../src/world/chunkRamCache.ts,
 * ../src/world/worldRegistryTypes.ts and node:assert/strict; consumer package.json test:unit.
 * Units ms, chunk IDs. No world source, browser or GPU mutation. Verifies cancellation,
 * timeout, fail-fast required chunk rejection, ready-only construction and balanced leases. Actual latency remains smoke gate.
 * R103: reentrant release claims one unique generation; superseded cleanup cannot
 * authorize obsolete success; a one-use permit is checked after the await boundary.
 * R104: the lease and geometry publication move into the synchronous claim;
 * explicit discard, expiry, vehicle admission, failure and stale claims are tested.
 * R105: blocked timer delivery cannot admit expired loads or permits.
 * Knowledge operations.md, persistence.md, gameplay.md;
 * CHANGELOG.md R103; synthetic CPU regression, not physical browser acceptance.
 */
import assert from 'node:assert/strict';
import {SpawnPreparation,type SpawnAuthorization} from '../src/planet/spawnPreparation.ts';
import {ChunkRamCache} from '../src/world/chunkRamCache.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const wait=()=>new Promise<void>(resolve=>setTimeout(resolve,0));
let leases=0,built:string[]=[],messages:string[]=[];
const make=(id:string,load:()=>Promise<boolean>)=>({
 ids:[id],reserve:()=>{leases++;let released=false;return ()=>{if(!released){released=true;leases--;}};},
 load,construct:()=>{built.push(id);},notify:(message:string)=>messages.push(message),
});
const spawn=new SpawnPreparation(80);
let resolveOld!:(ready:boolean)=>void;
const old=spawn.prepare(make('old',()=>new Promise<boolean>(resolve=>{resolveOld=resolve;})));
await wait();assert.equal(leases,1);
const newer=spawn.prepare(make('new',async()=>true));
assert.equal((await newer)?.claim(),true);resolveOld(true);
assert.equal(await old,null);assert.deepEqual(built,['new']);assert.equal(leases,0);
const no=await spawn.prepare(make('bad',async()=>false));
assert.equal(no,null);assert.equal(leases,0);assert.deepEqual(built,['new']);
assert.ok(messages.some(m=>m.includes('could not load')));
const cancelled=spawn.prepare(make('cancelled',async()=>true));spawn.cancel();
assert.equal(await cancelled,null);assert.equal(leases,0);
const timeout=await spawn.prepare(make('timeout',()=>new Promise<boolean>(()=>{})));
assert.equal(timeout,null);assert.equal(leases,0);assert.deepEqual(built,['new']);
// A failed required chunk must settle without waiting for a different hung chunk.
let finishHung!:(value:boolean)=>void;
const fast=new SpawnPreparation(1000);
const result=await Promise.race([
 fast.prepare({...make('multi',async()=>true),ids:['failed','hung'],
  load:id=>id==='failed'?Promise.resolve(false):new Promise<boolean>(resolve=>{finishHung=resolve;})}),
 new Promise<string>(resolve=>setTimeout(()=>resolve('not-fail-fast'),100)),
]);
assert.equal(result,null);assert.equal(leases,0);assert.ok(!built.includes('multi'));
finishHung(true);await wait();assert.ok(!built.includes('multi'));
// The coordinator, not the caller, owns exactly-once reservation release.
let releases=0;
const cancelledOnce=spawn.prepare({...make('once',async()=>true),reserve:()=>()=>{releases++;}});
spawn.cancel();assert.equal(await cancelledOnce,null);assert.equal(releases,1);
// Construction can synchronously trigger cancellation through a subscriber.
const superseded=await spawn.prepare({...make('reentrant',async()=>true),construct:()=>spawn.cancel()});
assert.ok(superseded);assert.equal(superseded.claim(),false);assert.equal(leases,0);
console.log('Spawn reservation, cancellation, timeout and ready-only construction PASS');

// A release callback can synchronously enqueue a newer request while an outer
// prepare is replacing the old one. Only the last caller may construct.
const nestedGate=new SpawnPreparation(1000);
const nestedBuilt:string[]=[];
let nested!:Promise<SpawnAuthorization|null>;
const input=(id:string)=>({ids:[id],reserve:()=>()=>{},load:async()=>true,construct:()=>{nestedBuilt.push(id);},notify:()=>{}});
const firstNested=nestedGate.prepare({...input('first'),reserve:()=>()=>{nested=nestedGate.prepare(input('last'));}});
const outer=nestedGate.prepare(input('outer'));
const outcomes=await Promise.all([firstNested,outer,nested]);
assert.equal(outcomes[0],null);assert.equal(outcomes[1],null);assert.equal(outcomes[2]?.claim(),true);
assert.deepEqual(nestedBuilt,['last']);
// Successful construction is not authorization if release itself supersedes it.
const releaseGate=new SpawnPreparation(1000);
const retiredAfterBuild=await releaseGate.prepare({...input('release'),reserve:()=>()=>releaseGate.cancel()});
assert.ok(retiredAfterBuild);assert.equal(retiredAfterBuild.claim(),false);
console.log('R103 reentrant release ownership PASS');

// Even a successful preparation can be retired by a queued microtask before
// the actor's await resumes. The returned capability must then be unusable.
const asynchronousGate=new SpawnPreparation(1000);
let retired=false;
const retiring=asynchronousGate.prepare(input('async-retire'));
// A reaction already queued before the consuming await can retire the permit.
void retiring.then(()=>{retired=true;asynchronousGate.cancel();});
const obsolete=await retiring;
assert.equal(retired,true);assert.ok(obsolete);
assert.equal(obsolete.isCurrent(),false);assert.equal(obsolete.claim(),false);
assert.ok(!nestedBuilt.includes('async-retire'));
// A valid authorization is consumable once; even a later successful result
// cannot revive a previously retired capability.
const live=await asynchronousGate.prepare(input('live'));assert.ok(live);
assert.equal(live.isCurrent(),true);assert.equal(live.claim(),true);
assert.equal(live.isCurrent(),false);assert.equal(live.claim(),false);
assert.equal(obsolete.claim(),false);
const earlier=await asynchronousGate.prepare(input('earlier'));assert.ok(earlier);
const later=await asynchronousGate.prepare(input('later'));assert.ok(later);
assert.equal(earlier.claim(),false);assert.equal(later.claim(),true);
console.log('R103 actor authorization PASS: microtask retirement, one-use claim and generation replacement');

// Preparation pins data but must not mutate physical geometry until the claim.
const boundary=new SpawnPreparation(1000);
let owned=0,published=0;
const boundaryInput={ids:['physical'],reserve:()=>{owned++;return()=>{owned--;};},load:async()=>true,
 construct:()=>{assert.equal(owned,1);published++;},notify:()=>{}};
const abandoned=await boundary.prepare(boundaryInput);assert.ok(abandoned);
assert.equal(owned,1);assert.equal(published,0);
abandoned.discard();assert.equal(owned,0);assert.equal(abandoned.claim(),false);assert.equal(published,0);
const replaced=await boundary.prepare(boundaryInput);assert.ok(replaced);
const replacement=await boundary.prepare(boundaryInput);assert.ok(replacement);
replaced.discard();assert.equal(owned,1);assert.equal(replaced.claim(),false);
assert.equal(replacement.claim(()=>assert.equal(owned,1)),true);assert.equal(owned,0);assert.equal(published,1);
// Recheck physical ownership after IO, not only before a destination request.
let occupied=false;
const vehicle=await boundary.prepare({...boundaryInput,canConstruct:()=>!occupied});assert.ok(vehicle);
occupied=true;assert.equal(vehicle.claim(),false);assert.equal(owned,0);assert.equal(published,1);
const failedBuild=await boundary.prepare({...boundaryInput,construct:()=>{throw Error('fixture construction failed');}});assert.ok(failedBuild);
assert.equal(failedBuild.claim(),false);assert.equal(owned,0);assert.equal(published,1);
// Post-construction exceptions remain explicit and release the reservation once.
const propFailure=await boundary.prepare(boundaryInput);assert.ok(propFailure);
assert.throws(()=>propFailure.claim(()=>{throw Error('fixture props failed');}),/fixture props failed/);
assert.equal(owned,0);assert.equal(propFailure.claim(),false);
// An unconsumed permit cannot pin data indefinitely.
const expiryGate=new SpawnPreparation(40);
const expiring=await expiryGate.prepare(boundaryInput);assert.ok(expiring);assert.equal(owned,1);
await new Promise<void>(resolve=>setTimeout(resolve,80));
assert.equal(owned,0);assert.equal(expiring.claim(),false);
console.log('R104 destination publication boundary PASS: live lease, discard, replacement, vehicle exclusion, exception and expiry');

// A long synchronous frame can delay timer delivery. Expiry must be decided
// using monotonic time, not whether the timer callback happened to run.
const blockedTimerGate=new SpawnPreparation(150);
const blockedTimerPermit=await blockedTimerGate.prepare(boundaryInput);assert.ok(blockedTimerPermit);
const beforeBlockedClaim=published;
Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,200);
assert.equal(blockedTimerPermit.isCurrent(),false);
assert.equal(blockedTimerPermit.claim(),false,'Expired permit cannot publish before delayed timer delivery');
assert.equal(owned,0);assert.equal(published,beforeBlockedClaim);
console.log('R105 monotonic permit expiry PASS under blocked timer delivery');

// The load deadline starts before the loader callback; a synchronously blocked
// event loop must not allow a ready promise to outrun the queued deadline timer.
const slowLoadGate=new SpawnPreparation(100);
const lateLoad=await slowLoadGate.prepare({...boundaryInput,load:async()=>{
 Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,180);return true;
}});
assert.equal(lateLoad,null);assert.equal(owned,0);assert.equal(published,beforeBlockedClaim);
console.log('R105 monotonic load deadline PASS under blocked timer delivery');

// Use the actual L3 cache rather than a counting lease alone: a prepared but
// unclaimed destination must survive admission pressure without displacing the
// old actor demand. Discard makes its inactive record evictable again.
const cache=new ChunkRamCache(2);
const chunk=(id:string):NarcoChunkData=>({id,row:0,col:0,bounds:{minLat:0,maxLat:1,minLon:0,maxLon:1},roads:[],buildings:[],waterways:[],naturalAreas:[],pois:[]});
const cacheLoad=(id:string)=>cache.load(id,async()=>({data:chunk(id),source:'narco-repo'}),()=>{},()=>{});
cache.setDemand(['actor']);assert.ok(await cacheLoad('actor'));
let publications=0;
const cacheGate=new SpawnPreparation(1000);
const cacheRequest={ids:['destination'],reserve:(ids:readonly string[])=>cache.reserve(ids),load:async(id:string)=>Boolean(await cacheLoad(id)),construct:()=>{assert.ok(cache.peek('destination'));cache.setDemand(['destination']);publications++;},notify:()=>{}};
const protectedPermit=await cacheGate.prepare(cacheRequest);assert.ok(protectedPermit);
assert.equal(publications,0);assert.equal(await cacheLoad('inspection'),null);
assert.ok(cache.peek('actor'));assert.ok(cache.peek('destination'));
protectedPermit.discard();assert.ok(await cacheLoad('inspection'));
assert.ok(cache.peek('actor'));assert.equal(cache.peek('destination'),null);assert.equal(publications,0);
const claimedPermit=await cacheGate.prepare(cacheRequest);assert.ok(claimedPermit);
assert.equal(claimedPermit.claim(),true);assert.equal(publications,1);
assert.ok(await cacheLoad('next-inspection'));assert.ok(cache.peek('destination'));
console.log('R104 production ChunkRamCache integration PASS: actor demand, pinned unclaimed destination, discard eviction and claimed demand');
