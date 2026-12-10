/**
 * File: tests/xr-entry-request.ts — managed XR request ownership regression.
 * Depends on src/planet/xrEntryRequest.ts and node:assert; consumer validateGeometry.mjs.
 * Synthetic SDK event source (not headset or renderer); tests exact identity,
 * concurrency, synchronous failure and disposal cleanup. No geographical IO.
 * Failures propagate; gameplay.md, validation.md, R102. CPU fixture only.
 */
import assert from 'node:assert/strict';
import {XrEntryRequest} from '../src/planet/xrEntryRequest.ts';
const request=new XrEntryRequest();
let starts=0,cleanups=0;
let started!:(session:object)=>void,failed!:(error:unknown)=>void;
const subscribe=(success:typeof started,failure:typeof failed)=>{
  started=success;failed=failure;return ()=>{cleanups++;};
};
// Scene callbacks can run before the SDK event reaches the request listener.
const pending=request.request(()=>{starts++;},subscribe);
assert.ok(request.ownsSession());
assert.equal(await request.request(()=>{starts++;},subscribe),false);
const session={};started(session);assert.equal(await pending,true);
assert.equal(starts,1);assert.equal(cleanups,1);
assert.ok(request.ownsSession(session));assert.ok(!request.ownsSession({}));
// Permission or transport failure releases ownership and permits retry.
const rejected=request.request(()=>{starts++;},subscribe);
failed(Error('denied'));await assert.rejects(rejected,/denied/);
assert.equal(cleanups,2);assert.ok(!request.ownsSession());
await assert.rejects(request.request(()=>{throw Error('unsupported');},subscribe),/unsupported/);
assert.equal(cleanups,3);
// A synchronous start notification must also settle exactly once.
assert.equal(await request.request(()=>started({}),subscribe),true);assert.equal(cleanups,4);
const retired=request.request(()=>{},subscribe);request.dispose();started({});failed(Error('late'));
assert.equal(await retired,false);assert.equal(cleanups,5);
assert.equal(await request.request(()=>{throw Error('disposed');},subscribe),false);
console.log('XR entry request PASS: managed identity, exclusive admission, rejection, retry, synchronous event and disposal');
