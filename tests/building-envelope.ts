/** Verify source total height is preserved outside procedural archetype bounds. */
import assert from 'node:assert/strict';
import {fitBuildingEnvelope,fitLevelEstimatedBuildingEnvelope} from '../src/planet/buildingEnvelope.ts';
for (const height of [0.8, 2.4, 5.4, 42, 100, 350]) {
  const e = fitBuildingEnvelope(height, 42, 0.6, 3.4);
  assert.ok(e.wallM > 0);
  assert.ok(Math.abs(e.wallM + e.plinthM + e.roofM - height) < 1e-9);
}
assert.deepEqual(fitBuildingEnvelope(null, 5.4, 0.6, 3.4), {wallM:5.4,plinthM:0.6,roofM:3.4});
console.log('Building envelope tests passed');

// A count-derived estimate is not a measured total. Preserve the nominal
// occupied storey height, roof and plinth budget without resizing source XY.
for(const [levels,nominal,plinth,roof] of [[1,3.15,.7,2.2],[2,3.15,.7,2.2],[6,3.55,.36,.58],[12,3.55,.36,.58]] as const){
  const estimate=levels*3.4;
  const before=fitBuildingEnvelope(estimate,estimate,plinth,roof,levels*2.65);
  const after=fitLevelEstimatedBuildingEnvelope(estimate,levels,nominal,plinth,roof);
  assert.ok(after.wallM>=levels*nominal-1e-9);
  assert.equal(after.plinthM,plinth);assert.equal(after.roofM,roof);
  assert.ok(after.wallM+after.plinthM+after.roofM>=estimate-1e-9);
  // Explicitly measured contradictory totals still remain exactly measured.
  const measured=fitBuildingEnvelope(estimate,estimate,plinth,roof,levels*2.65);
  assert.ok(Math.abs(measured.wallM+measured.plinthM+measured.roofM-estimate)<1e-9);
  console.log('LEVEL_ENVELOPE',JSON.stringify({levels,nominal,beforeWallPerStorey:before.wallM/levels,afterWallPerStorey:after.wallM/levels,afterTotal:after.wallM+after.plinthM+after.roofM}));
}
const ambiguous=fitLevelEstimatedBuildingEnvelope(5.1,1.5,3.15,.7,2.2);
assert.deepEqual(ambiguous,fitBuildingEnvelope(5.1,5.1,.7,2.2,2.65));
console.log('R31 inferred integer-storey height and measured envelope controls PASS');
