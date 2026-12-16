/**
 * File: tests/pocket-snapshot-numbers.ts — JSON numeric fidelity controls.
 * Depends on node:assert/strict, src/pocket/pocketSnapshotNumbers.ts; package.json test:unit.
 * Owns synthetic finite/nonfinite fixtures, not Three.js or WebGL acceptance. Caller units.
 * Deterministic, no storage or network; failures throw. Knowledge: artifacts/r255-export-recovery.md.
 * Status: R255 implemented.
 * Audit, ADR and tests: 10-99/knowledge/project_engineering_reference/artifacts/r255-release.md
 * Release history: CHANGELOG.md. Synchronous per-call checks throw on contract violation.
 */
import assert from 'node:assert/strict';
import {assertExactJsonNumbers,assertFiniteNumbers} from '../src/pocket/pocketSnapshotNumbers.ts';
// Reproduce the hosted normal-vector failure using actual JSON and Float32 conversion.
const original=new Float32Array([0,1,0,-0,1,0,Math.fround(.123456789),-1e-30]);
const restored=new Float32Array(JSON.parse(JSON.stringify(Array.from(original))));
assert.throws(()=>assert.deepEqual(Array.from(original),Array.from(restored)));
assertExactJsonNumbers(original,restored,'normal');
assertExactJsonNumbers([-0,0],[0,-0],'zero');
assertExactJsonNumbers([Number.MIN_VALUE,Number.MAX_VALUE],[Number.MIN_VALUE,Number.MAX_VALUE],'finite extremes');
// No tolerance: one ULP, altered length, changed index or corrupt payload must still fail.
for(const [a,b] of [[[1],[1+Number.EPSILON]],[[1],[1,0]],[[0],[1]],[[NaN],[NaN]],[[Infinity],[Infinity]],[[-Infinity],[-Infinity]],[[1],[NaN]],[[1],[Infinity]],[[1],[0]]] as const){
  assert.throws(()=>assertExactJsonNumbers(a,b,'negative control'));
}
for(const bad of [NaN,Infinity,-Infinity])assert.throws(()=>assertFiniteNumbers([1,bad],'buffer'),/nonfinite component 1/);
assertFiniteNumbers(original,'buffer');
assert.throws(()=>assertExactJsonNumbers([1],[null as unknown as number],'null'),/nonfinite/);
console.log('Pocket snapshot numeric PASS: JSON signed-zero reproduction; exact nonzero comparison; 13 invalid controls');
