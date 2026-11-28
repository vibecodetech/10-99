/**
 * File: tests/deferred-chunk-mirror.ts — optional mirror lifecycle regression.
 * Engineering layer; injected callbacks, no browser or permanent data.
 * Tests deferred start, stale generation, failed/rejected write and stalled IO.
 * Consumer package.json test:unit; knowledge persistence.md; v0.1.21-alpha.
 */
import assert from 'node:assert/strict';
import {deferChunkMirror} from '../src/world/deferredChunkMirror.ts';
const tick=()=>new Promise<void>(r=>setTimeout(r,10));
let writes=0,warnings=0,current=true;
deferChunkMirror(()=>current,async()=>{writes++;return true;},()=>warnings++);
assert.equal(writes,0);await tick();assert.equal(writes,1);assert.equal(warnings,0);
deferChunkMirror(()=>current,async()=>{writes++;return true;},()=>warnings++);current=false;
await tick();assert.equal(writes,1);current=true;
deferChunkMirror(()=>current,async()=>false,()=>warnings++);
deferChunkMirror(()=>current,async()=>{throw Error('mirror unavailable');},()=>warnings++);
deferChunkMirror(()=>current,()=>new Promise<boolean>(()=>{}),()=>warnings++);
await tick();assert.equal(warnings,2);
console.log('Deferred verified chunk mirror lifecycle PASS');
