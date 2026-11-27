/** Verify source total height is preserved outside procedural archetype bounds. */
import assert from 'node:assert/strict';
import {fitBuildingEnvelope} from '../src/planet/buildingEnvelope.ts';
for (const height of [0.8, 2.4, 5.4, 42, 100, 350]) {
  const e = fitBuildingEnvelope(height, 42, 0.6, 3.4);
  assert.ok(e.wallM > 0);
  assert.ok(Math.abs(e.wallM + e.plinthM + e.roofM - height) < 1e-9);
}
assert.deepEqual(fitBuildingEnvelope(null, 5.4, 0.6, 3.4), {wallM:5.4,plinthM:0.6,roofM:3.4});
console.log('Building envelope tests passed');
