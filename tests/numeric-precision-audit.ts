/**
 * File: tests/numeric-precision-audit.ts — diagnostic precision witnesses.
 * L3/engineering test; reads committed coordinate and geometry contracts.
 * Depends on floatingOrigin, civilGroundAssemblyCodec, three. No world writes.
 * Units ECEF metres, local metres; IEEE binary64/binary32 comparison.
 * Verifies known narrowing and correct CPU arithmetic; not renderer acceptance.
 * Knowledge: artifacts/numeric-precision-audit.md, R112 register.
 * Status: diagnostic fixture, expected known violations retained explicitly.
 */
import assert from 'node:assert/strict';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {groundLocal} from '../src/planet/civilGroundAssemblyCodec.ts';
import {Vector3} from 'three';

// Test CPU rebase at both Earth and lunar distances without pretending a Moon exists.
for(const anchor of [6378137,384400000]){
 const origin=new FloatingOrigin();origin.setOrigin({x:anchor,y:0,z:0});
 const target={x:anchor+0.01,y:0,z:0};
 const local=origin.ecefToLocal(target,new Vector3());
 assert(Math.abs(local.x-.01)<1e-7);assert.deepEqual(origin.localToEcef(local),target);
 assert.equal(Math.fround(target.x)-Math.fround(anchor),0);
 console.log(JSON.stringify({anchorM:anchor,requestedDisplacementM:.01,cpuLocalM:local.x,absoluteFloat32DisplacementM:Math.fround(target.x)-Math.fround(anchor)}));
}
// The production civil decoder currently narrows even before physical packing.
const chart={lat:17.5,lon:-88.2,my:110700,mx:106200,radiusM:6378137};
const geo=[17.5,-88.2+123.456789/chart.mx,2.123456789] as const;
const expected=(geo[1]-chart.lon)*chart.mx;
const actual=groundLocal(geo,chart);
assert.equal(actual.x,Math.fround(expected));assert.notEqual(actual.x,expected);
console.log(JSON.stringify({civilExpectedM:expected,civilActualM:actual.x,absoluteErrorM:Math.abs(actual.x-expected),status:'KNOWN_PRECISION_VIOLATION'}));
