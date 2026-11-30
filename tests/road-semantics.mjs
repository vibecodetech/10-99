/**
 * File: tests/road-semantics.mjs — width/sidewalk/marker source evidence.
 * Depends on roadSemantics.mjs, sourceLength.mjs, waterwayWidth.mjs,
 * sourceMilepost.mjs. Consumer validateGeometry.mjs; SI metres, no IO.
 * Deterministic positive/negative fixtures, failure throws; no survey claim.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.43; validation pending.
 */
import assert from 'node:assert/strict';
import {roadSemantics} from '../scripts/narco/roadSemantics.mjs';
import {parseSourceLengthMeters} from '../scripts/narco/sourceLength.mjs';
import {waterwayWidth} from '../scripts/narco/waterwayWidth.mjs';
import {sourceMilepost} from '../scripts/narco/sourceMilepost.mjs';
assert.deepEqual(roadSemantics({width:'4.2 m',lanes:'1',oneway:'yes',junction:'roundabout'},9.5),{width:4.2,widthEvidence:{source:'osm_width',value:'4.2 m'},lanes:1,oneway:'yes',junction:'roundabout'});
assert.equal(roadSemantics({lanes:'2'},9.5).width,7);
assert.ok(Math.abs(roadSemantics({width:'12 ft'},6).width-3.6576)<1e-12);
assert.equal(roadSemantics({width:'12 ft'},6).widthEvidence.source,'osm_width');
assert.ok(Math.abs(roadSemantics({width:`12' 6"`},6).width-3.81)<1e-12);
assert.equal(roadSemantics({width:'12-14 ft'},6).width,6);
assert.equal(roadSemantics({width:'12 ft 15 in'},6).width,6);
assert.ok(Math.abs(parseSourceLengthMeters('1 mile')-1609.344)<1e-12);
assert.ok(Math.abs(parseSourceLengthMeters('1 yd')-.9144)<1e-12);
assert.equal(parseSourceLengthMeters('~12 ft'),null);assert.equal(parseSourceLengthMeters('0'),null);
assert.ok(Math.abs(waterwayWidth({width:'10 ft'}).width-3.048)<1e-12);
assert.equal(roadSemantics({lanes:'2;3'},6).width,6);
assert.equal(roadSemantics({sidewalk:'separate','sidewalk:left':'yes'},6).sidewalkLeft,'yes');
assert.equal(sourceMilepost({highway:'milestone',distance:'92'}),null);
assert.equal(sourceMilepost({highway:'milestone',name:'Mile 92',distance:'88 mi'}),null);
assert.equal(sourceMilepost({highway:'milestone',name:'Mile 92',direction:'90'}).facingDeg,90);
assert.equal(sourceMilepost({highway:'milestone',distance:'92 mi'}).mile,92);
console.log('Road semantics and milepost provenance fixtures verified');

// v0.1.50 class-aware lane estimates and source service subtype.
assert.equal(roadSemantics({highway:'primary',lanes:'2'},9.5).width,7.2);
assert.equal(roadSemantics({highway:'residential',lanes:'2'},9.5).width,20*.3048);
assert.equal(roadSemantics({highway:'service',service:'alley'},10*.3048).service,'alley');
