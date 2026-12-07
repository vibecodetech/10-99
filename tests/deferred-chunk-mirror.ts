/**
 * File: tests/deferred-chunk-mirror.ts — optional mirror lifecycle regression.
 * Engineering layer; owns controlled timers, cache records and stalled writes.
 * Depends on src/world/deferredChunkMirror.ts, src/world/chunkRamCache.ts,
 * src/world/worldRegistryTypes.ts, node:assert/strict, node:fs. Consumer test:unit.
 * Purpose: actual read-cache and mirror admission integration; no browser storage
 * or permanent data. Invariant: read readiness never waits for optional copies,
 * admitted callbacks remain charged through settlement, stale dispatch skips IO.
 * Units: counts; deterministic injected dispatch/clock. No external IO except
 * reading wiring source. Failure: assertion/nonzero exit. Knowledge persistence.md,
 * hierarchical-world-streaming.md; GOV-005; CHANGELOG R99. Status: CPU regression.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DeferredChunkMirror,type MirrorFailure} from '../src/world/deferredChunkMirror.ts';
import {ChunkRamCache} from '../src/world/chunkRamCache.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

// Inject the task queue, while using the real asynchronous promise lifecycle.
const tasks:(()=>void)[]=[];
const mirror=new DeferredChunkMirror(3,task=>tasks.push(task));
const tick=()=>new Promise<void>(resolve=>setImmediate(resolve));
const dispatch=async()=>{tasks.splice(0).forEach(task=>task());await tick();};
let writes=0,current=true;
const reasons:MirrorFailure[]=[];
const warn=(reason:MirrorFailure)=>reasons.push(reason);
const write=async()=>{writes++;return true;};
assert.throws(()=>new DeferredChunkMirror(0),/capacity/);
assert.equal(mirror.schedule(()=>current,write,warn),true);
assert.equal(writes,0);assert.equal(mirror.getWorkStats().outstanding,1);
await dispatch();assert.equal(writes,1);assert.equal(mirror.getWorkStats().outstanding,0);
// Invalidation before dispatch and in the gap before the actual write microtask.
mirror.schedule(()=>current,write,warn);current=false;await dispatch();
assert.equal(writes,1);assert.equal(mirror.getWorkStats().outstanding,0);
current=true;mirror.schedule(()=>current,write,warn);tasks.shift()!();current=false;
await tick();assert.equal(writes,1);assert.equal(mirror.getWorkStats().outstanding,0);
current=true;
// False results, rejected promises and synchronous failure release admission.
mirror.schedule(()=>true,async()=>false,warn);
mirror.schedule(()=>true,async()=>{throw Error('mirror rejected');},warn);
mirror.schedule(()=>true,()=>{throw Error('mirror threw');},warn);
assert.equal(mirror.schedule(()=>true,write,warn),false);
await dispatch();assert.equal(mirror.getWorkStats().outstanding,0);
assert.equal(reasons.filter(x=>x==='write-failed').length,3);
assert.equal(reasons.filter(x=>x==='capacity').length,1);
const failedDispatch=new DeferredChunkMirror(1,()=>{throw Error('timer unavailable');});
assert.equal(failedDispatch.schedule(()=>true,write,warn),false);
assert.equal(failedDispatch.getWorkStats().outstanding,0);assert.equal(reasons.at(-1),'dispatch-failed');

// Repeat R98's 64-read reproduction with the actual cache and mirror classes.
const queue:(()=>void)[]=[];
const bounded=new DeferredChunkMirror(3,task=>queue.push(task));
let time=0,starts=0,settles=0,denials=0;
const finishes:(()=>void)[]=[];
const cache=new ChunkRamCache(3,0,()=>++time);
function chunk(id:string):NarcoChunkData{
 return {id,row:0,col:0,bounds:{minLat:0,maxLat:1,minLon:0,maxLon:1},roads:[],buildings:[],waterways:[],naturalAreas:[],pois:[]};
}
const load=async(id:string)=>{
 const data=chunk(id);
 const result=await cache.load(id,async isCurrent=>{
  bounded.schedule(isCurrent,()=>new Promise<boolean>(resolve=>{
   starts++;finishes.push(()=>{settles++;resolve(true);});
  }),reason=>{assert.equal(reason,'capacity');denials++;});
  return {data,source:'narco-repo'};
 },()=>{},()=>assert.fail('Verified read failed'));
 // Even saturated/stalled optional storage cannot block verified RAM admission.
 assert.equal(result,data);assert.equal(cache.getWorkStats().outstanding,0);
 queue.splice(0).forEach(task=>task());await tick();
};
for(let i=0;i<64;i++){
 await load(`fixture-${i}`);
 assert.ok(cache.size<=3);assert.ok(bounded.getWorkStats().outstanding<=3);
}
assert.equal(starts,3);assert.equal(denials,61);assert.equal(bounded.getWorkStats().peakOutstanding,3);
// Repeated flushes do not reclaim active write leases or allow new backlog.
for(let i=0;i<20;i++){cache.flush();await load(`flush-${i}`);}
assert.equal(starts,3);assert.equal(denials,81);assert.equal(bounded.getWorkStats().outstanding,3);
finishes.shift()!();await tick();assert.equal(bounded.getWorkStats().outstanding,2);
await load('recovered');assert.equal(starts,4);assert.equal(bounded.getWorkStats().outstanding,3);
finishes.splice(0).forEach(finish=>finish());await tick();
assert.equal(settles,4);assert.equal(bounded.getWorkStats().outstanding,0);
// Verify the actual repository composition and visible developer diagnostic wiring.
const repo=readFileSync(new URL('../src/world/narcoWorldRepo.ts',import.meta.url),'utf8');
const ui=readFileSync(new URL('../src/ui/worldBuildTab.ts',import.meta.url),'utf8');
assert.match(repo,/mirror = new DeferredChunkMirror\(12\)/);
assert.match(repo,/this\.mirror\.schedule\(current,/);
assert.match(repo,/mirrorWork:this\.mirror\.getWorkStats\(\)/);
assert.match(ui,/stats\.mirrorWork\.outstanding/);
console.log(JSON.stringify({status:'PASS',reads:64,residentLimit:3,mirrorLimit:3,initialStarts:3,initialDenials:61,flushes:20,flushDenials:20,settlementRecovery:true,staleDispatchChecks:2,failureControls:4,verifiedReadIndependence:true}));
