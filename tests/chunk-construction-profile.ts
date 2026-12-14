/**
 * File: tests/chunk-construction-profile.ts — deterministic CPU diagnostic controls.
 * Engineering-only fake timestamps; depends on node:assert/strict and
 * ../src/planet/chunkConstructionProfile.ts; runner scripts/validateGeometry.mjs.
 * Milliseconds and counts; verifies phase accumulation, failure, invalid clock,
 * bounded sealed state. No browser, geometry, world data or actor acceptance.
 * R200: deterministic mesh partition, repeated builders and failed cleanup.
 * Knowledge r197-entry-profile-audit.md, r200-construction-breakdown-audit.md; staged.
 */
import assert from 'node:assert/strict';
import {CHUNK_CONSTRUCTION_PHASES,CHUNK_MESH_PHASES,ChunkConstructionProfile} from '../src/planet/chunkConstructionProfile.ts';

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
 topology:20,signature:10,retention:2,mesh:70,accounting:5,index:25,attachment:2,publication:3,cleanup:3},
 meshPhaseMs:Object.fromEntries(CHUNK_MESH_PHASES.map(k=>[k,k==='setup'?70:0]))});
// Sealed output cannot be mutated through retained profiler calls.
p.enter('mesh',999);p.builtOne();p.setReady(999);assert.equal(p.finish('failed',1000),r);
assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.phaseMs)&&Object.isFrozen(r.meshPhaseMs));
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
// Explicit synthetic clock: every builder resets to setup; outer work is excluded.
const nested=new ChunkConstructionProfile(0);
nested.enterMesh('props',1);nested.enter('mesh',2);nested.enterMesh('roads',5);
nested.enterMesh('roadProjection',11);nested.enter('index',15);
nested.enterMesh('cleanup',17);nested.enter('mesh',20);nested.enterMesh('buildings',22);
nested.enterMesh('cleanup',30);const nr=nested.finish('failed',33);
assert.equal(nr.phaseMs.mesh,26);assert.equal(nr.meshPhaseMs.setup,5);
assert.equal(nr.meshPhaseMs.roads,6);assert.equal(nr.meshPhaseMs.roadProjection,4);
assert.equal(nr.meshPhaseMs.buildings,8);assert.equal(nr.meshPhaseMs.cleanup,3);
assert.equal(nr.phaseMs.index,5);assert.equal(nr.phaseMs.prefetch,2);
assert.equal(Object.values(nr.meshPhaseMs).reduce((a,b)=>a+b,0),nr.phaseMs.mesh);
nested.enterMesh('props',999);assert.equal(nested.finish('returned',1000),nr);
// Every subphase is independently charged on a bounded 15,000-step replay.
const partition=new ChunkConstructionProfile(0);partition.enter('mesh',0);
for(let i=0;i<1000;i++)for(const [j,phase] of CHUNK_MESH_PHASES.entries())
 partition.enterMesh(phase,i*CHUNK_MESH_PHASES.length+j);
const pr=partition.finish('returned',15000);
assert.deepEqual(Object.keys(pr.meshPhaseMs),[...CHUNK_MESH_PHASES]);
assert.equal(pr.phaseMs.mesh,15000);
for(const ms of Object.values(pr.meshPhaseMs))assert.equal(ms,1000);
const invalidMesh=new ChunkConstructionProfile(0);invalidMesh.enter('mesh',1);
invalidMesh.enterMesh('roads',2);invalidMesh.enterMesh('support',1);
const im=invalidMesh.finish('failed',3);assert.equal(im.timingValid,false);
assert.equal(im.meshPhaseMs.setup,1);assert.equal(im.phaseMs.mesh,1);
console.log(JSON.stringify({meshPhases:CHUNK_MESH_PHASES.length,meshTransitions:15000,status:'PASS',phaseCount:CHUNK_CONSTRUCTION_PHASES.length,transitions:20000,invalidClockControls:5,partialFailure:true,sealed:true}));
