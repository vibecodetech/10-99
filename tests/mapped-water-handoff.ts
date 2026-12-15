/**
 * File: tests/mapped-water-handoff.ts — pure resident water ownership regression.
 * L3 policy verification; no renderer, source acquisition, hydrology or IO.
 * Dependencies: node:assert/strict, src/geospatial/urbanTerrainPolicy.ts.
 * Consumer: package.json test:unit. WGS84 degrees and metres; deterministic.
 * Tests boundaries, retirement, independent camera/patch owners, invalid admission.
 * Failure: assertion exits nonzero. KB artifacts/r228-handoff-audit.md.
 * Status: staged CPU policy regression; no GPU or new coverage claim.
 */
import assert from 'node:assert/strict';
import {resolveMappedWaterHandoff} from '../src/geospatial/urbanTerrainPolicy.ts';
const mapped={latDeg:17.5,lonDeg:-88.2};
const unmapped=[{latDeg:0,lonDeg:0},{latDeg:89.9,lonDeg:180},{latDeg:-90,lonDeg:-180},
 {latDeg:17.46499,lonDeg:-88.2},{latDeg:17.54001,lonDeg:-88.2},
 {latDeg:17.5,lonDeg:-88.25501},{latDeg:17.5,lonDeg:-88.16499}];
let controls=0;
// Real coverage edges and planetary extremes must not displace a resident owner.
for(const outside of unmapped){
 assert.equal(resolveMappedWaterHandoff({radius:289.2,anchor:mapped},outside),true);controls++;
 assert.equal(resolveMappedWaterHandoff({radius:289.2,anchor:outside},mapped),false);controls++;
 for(const radius of [0,0.5,1]){
  assert.equal(resolveMappedWaterHandoff({radius,anchor:mapped},outside),false);controls++;
  assert.equal(resolveMappedWaterHandoff({radius,anchor:outside},mapped),true);controls++;
 }
}
// A missing anchor is legal only for a retired cutout, independent of stale metadata.
assert.equal(resolveMappedWaterHandoff({radius:0},mapped),true);controls++;
assert.equal(resolveMappedWaterHandoff({radius:1,anchor:{latDeg:NaN,lonDeg:NaN}},mapped),true);controls++;
let rejected=0;
for(const radius of [NaN,Infinity,-Infinity,-1]){
 assert.throws(()=>resolveMappedWaterHandoff({radius,anchor:mapped},mapped),/Invalid water handoff cutout radius/);rejected++;
}
for(const anchor of [undefined,{latDeg:NaN,lonDeg:0},{latDeg:91,lonDeg:0},{latDeg:0,lonDeg:181},{latDeg:0,lonDeg:Infinity}]){
 assert.throws(()=>resolveMappedWaterHandoff({radius:2,anchor},mapped),/Invalid water handoff anchor/);rejected++;
}
assert.throws(()=>resolveMappedWaterHandoff({radius:0},{latDeg:0,lonDeg:NaN}),/Invalid water handoff anchor/);rejected++;
console.log(`Mapped water handoff PASS: ${controls} controls, ${rejected} rejected inputs`);
