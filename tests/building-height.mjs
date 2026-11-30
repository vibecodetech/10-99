/**
 * File: tests/building-height.mjs — source dimensional conversion and evidence.
 * Depends on scripts/narco/buildingHeight.mjs; consumer package.json test:unit.
 * SI metres, deterministic synthetic fixtures, no survey or IO.
 * Fail on assertion; CHANGELOG v0.1.43; knowledge world-reconstruction.md.
 */
import assert from 'node:assert/strict';
import {buildingHeight} from '../scripts/narco/buildingHeight.mjs';
assert.ok(Math.abs(buildingHeight({height:'30 ft'}).height-9.144)<1e-12);
assert.deepEqual(buildingHeight({height:'30 ft'}).heightEvidence,{source:'osm_height',value:'30 ft'});
assert.ok(Math.abs(buildingHeight({height:`30' 6"`}).height-9.2964)<1e-12);
assert.equal(buildingHeight({height:'9m'}).height,9);
assert.equal(buildingHeight({height:'10-20'}).heightEvidence.source,'type_estimate');
assert.equal(buildingHeight({'building:levels':'2'}).heightEvidence.source,'osm_levels_estimate');
assert.equal(buildingHeight({building:'hospital'}).heightEvidence.source,'type_estimate');
const b=buildingHeight({height:'60 ft','building:levels':'6'});
assert.ok(Math.abs(b.height-18.288)<1e-12);assert.equal(b.reportedLevels,6);assert.equal(b.heightEvidence.source,'osm_height');
console.log('Building height provenance, units and independent storeys verified');
