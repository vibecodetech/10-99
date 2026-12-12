/**
 * File: tests/terrain-mutation-gate.ts — native synchronous lifecycle admission controls.
 * Engineering test; owns synthetic callbacks and assertions, no Three.js or GPU.
 * Depends on src/world/streaming/terrainMutationGate.ts and node:assert/strict.
 * Consumer scripts/validateGeometry.mjs. Units: operations/counts; no external IO.
 * Contracts: reject reentry, exact error identity, recovery, terminal idempotence.
 * KB r188-terrain-lifecycle-audit.md; CHANGELOG R190 pending; status: candidate.
 */
import assert from 'node:assert/strict';
import {TerrainMutationGate} from '../src/world/streaming/terrainMutationGate.ts';
let checks=0;
function check(action:()=>void):void { action(); checks++; }
const phases=['streaming','cleanup','presentation'] as const;
for(const phase of phases){
  const gate=new TerrainMutationGate();
  const error=Error('original failure');
  // Every phase denies each competing mutation and terminal disposal.
  assert.throws(()=>gate.run(phase,()=>{
    for(const other of phases)check(()=>assert.throws(()=>gate.run(other,()=>assert.fail('nested body')),/in progress/));
    check(()=>assert.throws(()=>gate.dispose(()=>assert.fail('nested dispose')),/in progress/));
    check(()=>assert.throws(()=>gate.assertIdle(),/in progress/));
    throw error;
  }),e=>e===error);checks++;
  // Failure must not permanently lock an otherwise recoverable owner.
  check(()=>assert.equal(gate.run(phase,()=>42),42));
  check(()=>gate.assertIdle());
}
for(const fail of [false,true]){
  const gate=new TerrainMutationGate();let disposalCount=0;const error=Error('disposal fault');
  const retire=()=>{
    disposalCount++;
    for(const phase of phases)check(()=>assert.throws(()=>gate.run(phase,()=>assert.fail('resurrection')),/cleanup in progress/));
    check(()=>assert.throws(()=>gate.dispose(()=>assert.fail('nested retire')),/cleanup in progress/));
    if(fail)throw error;
  };
  // Both successful and throwing retirement reach the terminal state exactly once.
  if(fail)check(()=>assert.throws(()=>gate.dispose(retire),e=>e===error));else check(()=>gate.dispose(retire));
  for(const phase of phases)check(()=>assert.throws(()=>gate.run(phase,()=>assert.fail('terminal body')),/disposed/));
  check(()=>assert.throws(()=>gate.assertIdle(),/disposed/));
  check(()=>gate.dispose(()=>assert.fail('second retire')));
  check(()=>assert.equal(disposalCount,1));
}
console.log(`R188 terrain mutation gate: ${checks}/${checks} PASS`);
