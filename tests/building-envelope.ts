/**
 * File: tests/building-envelope.ts — source-height and floor-budget regressions.
 * Engineering test; pure SI metre allocations, no world writes or survey claims.
 * Depends on node:assert/strict and src/planet/buildingEnvelope.ts; consumer
 * package.json test:unit. No mesh or collision proof; native building-two-storeys.ts
 * covers the actual builder and physical traversal. Deterministic, fail on mismatch.
 * Knowledge: consolidated-repair-working.md; CHANGELOG v0.1.122-alpha.
 * Status: corrective candidate; native validation pending.
 */
import assert from 'node:assert/strict';
import {fitBuildingEnvelope,fitLevelEstimatedBuildingEnvelope,isCanonicalLevelHeightEstimate} from '../src/planet/buildingEnvelope.ts';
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

// Exact persisted estimator controls: independent whole counts and raw evidence
// must agree. Fractions, conflicting independent counts and nonmatching legacy
// totals are not permission to expand even if tagged as level estimates.
let consistent=0,ambiguousCount=0,retained=0;
for(let levels=1;levels<=300;levels++) {
  const total=Number((levels*3.4).toFixed(1));
  for(const raw of [String(levels),levels+'.0']) {
    assert.equal(isCanonicalLevelHeightEstimate(total,levels,raw),true);
    consistent++;
  }
  for(const [height,count,raw] of [[total-.4,levels,String(levels)],[total+.2,levels,String(levels)],
    [total,levels,String(levels+1)],[total,levels,levels+'e0'],[total,levels,''],
    [total,levels+.5,String(levels+.5)],[total,null,String(levels)]] as const) {
    assert.equal(isCanonicalLevelHeightEstimate(height,count,raw),false);
    ambiguousCount++;
  }
  // A measured or ambiguous total preserves its envelope and feasible minimum
  // floor budget. Recheck all counts without relaxing the previous tolerance.
  for(const height of [total-.4,total+.2]) {
    const result=fitLevelEstimatedBuildingEnvelope(height,levels,3.15,.7,.58);
    assert.ok(Math.abs(result.wallM+result.plinthM+result.roofM-height)<1e-9);
    assert.ok(result.wallM>=Math.min(levels*2.65,height*.55)-1e-9);
    retained++;
  }
}
// Reproduce the exact failed height oracle at plausible residential plinths.
// Old R31 expansion gives 7.46–7.70 m for a supplied 6.4 m flat envelope.
for(const plinth of [.58,.7,.82]) {
  const oldTotal=Math.max(2*3.15,6.4-plinth-.58)+plinth+.58;
  assert.ok(oldTotal>6.4);
  const fixed=fitLevelEstimatedBuildingEnvelope(6.4,2,3.15,plinth,.58);
  assert.ok(Math.abs(fixed.wallM+fixed.plinthM+fixed.roofM-6.4)<1e-8);
  assert.ok(fixed.wallM/2>=2.65-1e-9);
}
for(const total of [6.4,6.8,10.4]) {
  const count=total===10.4?3:2;
  const fixed=fitBuildingEnvelope(total,total,.7,.58,count*2.65);
  assert.ok(Math.abs(fixed.wallM+fixed.plinthM+fixed.roofM-total)<1e-9);
  assert.ok(fixed.wallM/count>=2.65-1e-9);
}
console.log('BUILDING_HEIGHT_EVIDENCE_PASS',JSON.stringify({consistent,ambiguousCount,retained,legacyFailureControls:3,measuredControls:3}));
