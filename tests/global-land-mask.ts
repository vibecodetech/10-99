/**
 * File: tests/global-land-mask.ts — runtime coastline index regression.
 * Checks independent source polygon labels, seams, finite bounded distance
 * and invalid-input rejection; not a survey or GPU test. Depends on
 * node:assert/strict, node:fs, globalLandMask.ts, fixture JSON.
 * Consumer validateGeometry.mjs; degrees; deterministic, read-only.
 * R179 additionally runs global-land-mask-precision.ts (independent synthetic
 * precision, distance oracle and edge-read work controls).
 * KB r178-orbit-audit.md, r179-land-query-audit.md; CHANGELOG v0.1.141-alpha baseline.
 * Status: uncommitted R179; full packed-data rerun pending.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluateLandMask} from '../src/geospatial/globalLandMask.ts';
// Preserve the existing hosted geometry entry point; run the new controls first.
import './global-land-mask-precision.ts';
const fixture=JSON.parse(readFileSync('tests/fixtures/global-land-mask-reference.json','utf8')) as {sourceGitBlobSha:string;checks:number;controls:{name:string;lat:number;lon:number;isLand:boolean}[]};
assert.equal(fixture.sourceGitBlobSha,'2d76878175b8054acd9c5a52917ee9ea59a36fc5');
assert.equal(fixture.controls.length,317);
for(const p of fixture.controls){
  const result=evaluateLandMask(p.lat,p.lon);
  assert.equal(result.isLand,p.isLand,p.name);
  assert.ok(Number.isFinite(result.signedDistDeg)&&Math.abs(result.signedDistDeg)<=4,p.name);
  assert.equal(evaluateLandMask(p.lat,p.lon+360).isLand,p.isLand,p.name+' periodic');
}
for(const lat of [-90,-80,0,65,90])assert.deepEqual(evaluateLandMask(lat,-180),evaluateLandMask(lat,180));
for(const [lat,lon] of [[NaN,0],[0,Infinity],[91,0],[-91,0]])assert.throws(()=>evaluateLandMask(lat,lon),RangeError);
console.log('Global land mask: 317 independent controls, periodicity, poles and rejection passed');
