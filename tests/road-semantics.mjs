/** File: tests/road-semantics.mjs
 * Purpose: test explicit width and lane provenance; construction-only pure fixtures.
 * Depends on scripts/narco/roadSemantics.mjs; consumer scripts/validateGeometry.mjs.
 * No IO; metres; failure throws; no source mutation. Status: validation pending.
 * Knowledge: artifacts/dump-truck.md. Non-responsibility: real-world survey.
 */
import assert from 'node:assert/strict';
import {roadSemantics} from '../scripts/narco/roadSemantics.mjs';
assert.deepEqual(roadSemantics({width:'4.2 m',lanes:'1',oneway:'yes',junction:'roundabout'},9.5),{width:4.2,widthEvidence:{source:'osm_width',value:'4.2 m'},lanes:1,oneway:'yes',junction:'roundabout'});
assert.equal(roadSemantics({lanes:'2'},9.5).width,7);
assert.equal(roadSemantics({width:'12 ft'},6).width,6);
assert.equal(roadSemantics({lanes:'2;3'},6).width,6);
console.log('Road semantics provenance fixtures verified');
