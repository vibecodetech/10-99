import assert from 'node:assert/strict';
import {buildingHeight} from '../scripts/narco/buildingHeight.mjs';
assert.deepEqual(buildingHeight({height:'30 ft'}), {height:9.14,heightEvidence:{source:'osm_height',value:'30 ft'}});
assert.equal(buildingHeight({height:'9m'}).height,9);
assert.equal(buildingHeight({height:'10-20'}).heightEvidence.source,'type_estimate');
assert.equal(buildingHeight({'building:levels':'2'}).heightEvidence.source,'osm_levels_estimate');
assert.equal(buildingHeight({building:'hospital'}).heightEvidence.source,'type_estimate');
console.log('Building height provenance and units verified');
