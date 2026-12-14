/**
 * File: tests/chunk-construction-profile.ts — deterministic CPU diagnostic controls.
 * Engineering-only fake timestamps; depends on node:assert/strict and
 * ../src/planet/chunkConstructionProfile.ts; runner scripts/validateGeometry.mjs.
 * Milliseconds and counts; verifies phase accumulation, failure, invalid clock,
 * bounded sealed state. No browser, geometry, world data or actor acceptance.
 * Knowledge r197-entry-profile-audit.md; CHANGELOG pending R199; staged.
 */
import assert from 'node:assert/strict';
import {CHUNK_CONSTRUCTION_PHASES,ChunkConstructionProfile} from '../src/planet/chunkConstructionProfile.ts';

// Repeat mesh and indexing for two chunks; every interval belongs to one phase.
const p=new ChunkConstructionProfile(100);
p.enter('demand',102);p.setReady(3);p.enter('context',105);p.enter('topology',110);
p.enter('signature',130);p.enter('retention',140);p.setRetained(1);
p.enter('mesh',142);p.builtOne();p.enter('accounting',172);p.enter('index',174);
p.indexedOne();p.enter('mesh',184);p.builtOne();p.enter('accounting',224);
p.enter('index',227);p.indexedOne();p.enter('attachment',242);
p.enter('publication',244);p.enter('cleanup',247);
const r=p.finish('returned',250);
assert.deepEqual(r,{outcome:'returned',timingValid:true,elapsedMs:150,readyChunks:3,
 retainedChunks:1,builtChunks:2,indexedChunks:2,phaseMs:{prefetch:2,demand:3,context:5,
 topology:20,signature:10,retention:2,mesh:70,accounting:5,index:25,attachment:2,publication:3,cleanup:3}});
// Sealed output cannot be mutated through retained profiler calls.
p.enter('mesh',999);p.builtOne();p.setReady(999);assert.equal(p.finish('failed',1000),r);
assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.phaseMs));
// Partial failed build still attributes work; it must never imply actor readiness.
const failed=new ChunkConstructionProfile(0);failed.setReady(2);failed.enter('mesh',4);
failed.builtOne();failed.enter('cleanup',24);const f=failed.finish('failed',29);
assert.equal(f.outcome,'failed');assert.equal(f.phaseMs.mesh,20);assert.equal(f.builtChunks,1);
assert.equal(f.indexedChunks,0);assert.equal(f.elapsedMs,29);
// Invalid/nonmonotonic clocks are diagnostic failures, not physics exceptions.
for(const bad of [NaN,Infinity,-1,9]){const invalid=new ChunkConstructionProfile(10);
 invalid.enter('mesh',bad);assert.equal(invalid.finish('returned',12).timingValid,false);}
const invalidStart=new ChunkConstructionProfile(NaN);assert.equal(invalidStart.finish('failed',10).timingValid,false);
// Repeated transitions retain fixed phase storage independent of work count.
const many=new ChunkConstructionProfile(0);let time=0;
for(let i=0;i<10000;i++){many.enter('mesh',time++);many.enter('index',time++);}
const b=many.finish('returned',time);assert.equal(b.elapsedMs,20000);
assert.equal(b.phaseMs.mesh,10000);assert.equal(b.phaseMs.index,10000);
assert.deepEqual(Object.keys(b.phaseMs),[...CHUNK_CONSTRUCTION_PHASES]);
console.log(JSON.stringify({status:'PASS',phaseCount:CHUNK_CONSTRUCTION_PHASES.length,transitions:20000,invalidClockControls:5,partialFailure:true,sealed:true}));
