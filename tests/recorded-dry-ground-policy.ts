/**
 * File: tests/recorded-dry-ground-policy.ts — owner-evidence mask/height parity.
 * Depends on observedDryTerrain.ts, node:assert/strict. Consumer validateGeometry.mjs.
 * Deterministic unit fixture on existing provisional owner-evidence bounds;
 * WGS84 degrees and game ASL metres, dimensionless land mask. No DEM, survey,
 * hydrology integration or visual acceptance. Staged, notes/continuation.md.
 */
import assert from 'node:assert/strict';
import {applyObservedDryGround,observedDryGround,observedDryTerrain} from '../src/geospatial/observedDryTerrain.ts';
const north=[17.5118,-88.2051] as const,south=[17.5071,-88.2049] as const;
for(const p of [north,south]){
 assert.equal(observedDryGround(...p),true);
 assert.deepEqual(applyObservedDryGround(...p,-2,-.5),{elevation:.4,landMask:.06,changed:true});
 // Root regression: a positive unchanged elevation must not retain a wet mask.
 assert.deepEqual(applyObservedDryGround(...p,1,-.5),{elevation:1,landMask:.06,changed:true});
 assert.deepEqual(applyObservedDryGround(...p,2,.7),{elevation:2,landMask:.7,changed:false});
 assert.equal(observedDryTerrain(...p,-2),.4);assert.equal(observedDryTerrain(...p,2),2);
}
// Preserve samples outside the existing evidence bounds, including a known creek
// location. Full channel precedence is tested separately in the actual world suite.
const creek=[17.4954,-88.187] as const;
assert.equal(observedDryGround(...creek),false);
assert.deepEqual(applyObservedDryGround(...creek,-2,-.5),{elevation:-2,landMask:-.5,changed:false});
assert.throws(()=>applyObservedDryGround(NaN,0,1,1),/Invalid dry-ground coordinate/);
assert.throws(()=>applyObservedDryGround(...north,NaN,1),/Invalid dry-ground state/);
console.log('Recorded dry-ground policy PASS: unchanged heights clear contradictory mask, existing bounds and creek negative control retained');
