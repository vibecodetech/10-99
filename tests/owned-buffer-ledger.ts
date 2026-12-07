/**
 * File: tests/owned-buffer-ledger.ts — L3 returned backing-store regressions.
 * Purpose: independent byte accounting across shared views, interleaving,
 * geometry indices, morphs, instances and lifecycle phase transitions.
 * Owns synthetic CPU-only Three.js fixtures; no renderer, storage or source IO.
 * Depends on three, node:assert, src/world/streaming/ownedBufferLedger.ts,
 * src/planet/chunkBufferAccounting.ts. Consumer scripts/validateGeometry.mjs.
 * Units: bytes; deterministic fixed allocations. Failure: assertion nonzero exit.
 * Does not measure actual heap/GPU reclamation; see hierarchical-world-streaming.md,
 * CHANGELOG R108 recovery. Status: executable regression.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {collectChunkBuffers} from '../src/planet/chunkBufferAccounting.ts';
import {OwnedBufferLedger} from '../src/world/streaming/ownedBufferLedger.ts';
// Shared views are charged by the complete allocation, not their lengths.
const backing=new ArrayBuffer(64),geometry=new T.BufferGeometry();
geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(backing,0,9),3));
geometry.setAttribute('normal',new T.BufferAttribute(new Float32Array(backing,12,9),3));
const interleaved=new T.InterleavedBuffer(new Float32Array(12),4);
geometry.setAttribute('uv',new T.InterleavedBufferAttribute(interleaved,2,0));
geometry.setIndex(new T.BufferAttribute(new Uint16Array(6),1));
geometry.morphAttributes.position=[new T.BufferAttribute(new Float32Array(9),3)];
const base=new T.BufferGeometry();base.setAttribute('position',new T.BufferAttribute(new Float32Array(300),3));
const material=new T.MeshBasicMaterial(),instance=new T.InstancedMesh(base,material,1);
instance.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3),3);
const group=new T.Group();group.add(instance);
const actual=collectChunkBuffers({group,geometries:[geometry,geometry],signBatches:[],debugOverlays:null});
// 64 + 48 + 12 + 36 + 64 + 12 = 236. Excludes shared base geometry.
assert.equal([...actual].reduce((n,b)=>n+b.byteLength,0),236);
const ledger=new OwnedBufferLedger<object>(),a={},b={};
ledger.set(a,'resident',actual);ledger.set(b,'staged',[backing,new ArrayBuffer(16)]);
assert.deepEqual(ledger.stats(),{stagedBytes:80,residentBytes:236,retiredBytes:0,uniqueBytes:252,peakBytes:252,owners:2});
// Classifications may overlap; unique total must not double-charge aliases.
ledger.transition(a,'retired');ledger.transition(b,'resident');
assert.equal(ledger.stats().retiredBytes,236);assert.equal(ledger.stats().uniqueBytes,252);
ledger.release(a);assert.equal(ledger.stats().uniqueBytes,80);
ledger.refresh(b,[backing]);assert.equal(ledger.stats().uniqueBytes,64);
ledger.release(b);ledger.release(b);assert.equal(ledger.stats().uniqueBytes,0);assert.equal(ledger.stats().peakBytes,252);
assert.throws(()=>ledger.transition(b,'resident'),/Missing buffer ledger owner/);
assert.throws(()=>ledger.refresh(b,[]),/Missing buffer ledger owner/);
console.log('Owned backing-store ledger and production collector PASS: 236 unique bytes, shared phase ownership, 252-byte observed peak');
