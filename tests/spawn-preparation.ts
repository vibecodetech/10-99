/**
 * File: tests/spawn-preparation.ts — destination generation and load-gate regression.
 * Engineering layer; synthetic deferred loaders and injected callbacks.
 * Depends on spawnPreparation.ts and node:assert/strict; consumer package.json test:unit.
 * Units ms, chunk IDs. No world source, browser or GPU mutation. Verifies cancellation,
 * timeout, fail-fast required chunk rejection, ready-only construction and balanced leases. Actual latency remains smoke gate.
 * Knowledge operations.md, persistence.md; CHANGELOG.md v0.1.18-alpha; CI pending.
 */
import assert from 'node:assert/strict';
import {SpawnPreparation} from '../src/planet/spawnPreparation.ts';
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
assert.equal(await newer,true);resolveOld(true);
assert.equal(await old,false);assert.deepEqual(built,['new']);assert.equal(leases,0);
const no=await spawn.prepare(make('bad',async()=>false));
assert.equal(no,false);assert.equal(leases,0);assert.deepEqual(built,['new']);
assert.ok(messages.some(m=>m.includes('could not load')));
const cancelled=spawn.prepare(make('cancelled',async()=>true));spawn.cancel();
assert.equal(await cancelled,false);assert.equal(leases,0);
const timeout=await spawn.prepare(make('timeout',()=>new Promise<boolean>(()=>{})));
assert.equal(timeout,false);assert.equal(leases,0);assert.deepEqual(built,['new']);
// A failed required chunk must settle without waiting for a different hung chunk.
let finishHung!:(value:boolean)=>void;
const fast=new SpawnPreparation(1000);
const result=await Promise.race([
 fast.prepare({...make('multi',async()=>true),ids:['failed','hung'],
  load:id=>id==='failed'?Promise.resolve(false):new Promise<boolean>(resolve=>{finishHung=resolve;})}),
 new Promise<string>(resolve=>setTimeout(()=>resolve('not-fail-fast'),100)),
]);
assert.equal(result,false);assert.equal(leases,0);assert.ok(!built.includes('multi'));
finishHung(true);await wait();assert.ok(!built.includes('multi'));
// The coordinator, not the caller, owns exactly-once reservation release.
let releases=0;
const cancelledOnce=spawn.prepare({...make('once',async()=>true),reserve:()=>()=>{releases++;}});
spawn.cancel();assert.equal(await cancelledOnce,false);assert.equal(releases,1);
// Construction can synchronously trigger cancellation through a subscriber.
const superseded=await spawn.prepare({...make('reentrant',async()=>true),construct:()=>spawn.cancel()});
assert.equal(superseded,false);
console.log('Spawn reservation, cancellation, timeout and ready-only construction PASS');
