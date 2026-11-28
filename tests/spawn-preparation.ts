/**
 * File: tests/spawn-preparation.ts — destination generation and load-gate regression.
 * Engineering layer; synthetic deferred loaders and injected callbacks.
 * Depends on spawnPreparation.ts and node:assert/strict; consumer package.json test:unit.
 * Units ms, chunk IDs. No world source, browser or GPU mutation. Verifies cancellation,
 * timeout, ready-only construction and balanced leases. Actual latency remains smoke gate.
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
console.log('Spawn reservation, cancellation, timeout and ready-only construction PASS');
