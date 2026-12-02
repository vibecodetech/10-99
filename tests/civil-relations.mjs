/**
 * File: tests/civil-relations.mjs — native relation source fixtures.
 * Depends on node assert, civilRelationEvidence.mjs, civilSourceValidation.mjs.
 * Consumer validateGeometry.mjs and checkpoint runner. Synthetic WGS84-like
 * coordinates, no actual PBF/Belize survey or acquisition. Deterministic.
 * Tests exact member assembly, disjoint coverage, incomplete records and
 * persisted relation topology checks. Knowledge notes/continuation.md.
 */
import assert from 'node:assert/strict';
import {createCivilRelationCollector,relationCoverage} from '../scripts/narco/civilRelationEvidence.mjs';
import {validateCivilChunkEvidence} from '../scripts/narco/civilSourceValidation.mjs';
const coords=new Map([[1,[.2,.2]],[2,[.2,2.8]],[3,[2.8,2.8]],[4,[2.8,.2]],[5,[1,1]],[6,[1,2]],[7,[2,2]],[8,[2,1]],[9,[.2,6.2]],[10,[.2,6.8]],[11,[.8,6.8]],[12,[.8,6.2]]]);
const tags={type:'multipolygon','area:highway':'primary',surface:'asphalt'};
const members=[{type:'way',ref:12,role:'outer'},{type:'way',ref:11,role:'outer'},{type:'way',ref:13,role:'inner'},{type:'way',ref:14,role:'outer'}];
function fixture({omit=false,extra=[],alternate=false}={}){
 const c=createCivilRelationCollector();c.onRelation(80,[...members,...extra],tags);
 c.onWay(11,[1,2,3],{},coords);
 if(!omit)c.onWay(12,alternate?[1,4,3]:[3,4,1],{},coords);
 c.onWay(13,[5,6,7,8,5],{},coords);c.onWay(14,[9,10,11,12,9],{},coords);
 return c.records()[0];
}
const r=fixture();assert.equal(r.geometryKind,'multipolygon');assert.equal(r.relation.issue,null);
assert.equal(r.relation.rings.filter(x=>x.role==='outer').length,2);assert.equal(r.relation.rings.filter(x=>x.role==='inner').length,1);
assert.deepEqual(r.relation.members.map(x=>x.ref),['12','11','13','14']);
assert.ok(r.relation.rings[0].wayRefs.includes('11')&&r.relation.rings[0].wayRefs.includes('12'));
assert.equal(fixture({alternate:true}).geometryKind,'multipolygon');
const grid={minLat:0,maxLat:4,minLon:0,maxLon:8,size:1};
const covered=relationCoverage(r,grid);assert.ok(covered.some(([a,b])=>a===1&&b===1));assert.ok(covered.some(([a,b])=>a===0&&b===6));assert.ok(!covered.some(([,b])=>b===4||b===5),'no invented connection between outer rings');
const missing=fixture({omit:true});assert.equal(missing.geometryKind,'incomplete');assert.ok(missing.relation.issue);assert.equal(missing.relation.rings.length,0);
assert.equal(fixture({extra:[{type:'relation',ref:90,role:'outer'}]}).geometryKind,'incomplete');
assert.equal(fixture({extra:[members[0]]}).geometryKind,'incomplete');
const seen=new Map();const chunk={id:'fixture',roads:[],civilFeatures:[r,missing]};
// Different source IDs for separate incomplete evidence are not fabricated: test separately.
validateCivilChunkEvidence({...chunk,civilFeatures:[r]},{civilFeatures:1},seen);
validateCivilChunkEvidence({...chunk,civilFeatures:[missing]},{civilFeatures:1},new Map());
const changed=structuredClone(r);changed.relation.rings[0].coordinates[1][0]+=.1;
assert.throws(()=>validateCivilChunkEvidence({...chunk,civilFeatures:[changed]},{civilFeatures:1},new Map()),/topology mismatch/);
// A highway=pedestrian multipolygon is area evidence without an area=yes tag.
const pedestrian=createCivilRelationCollector();
pedestrian.onRelation(81,[{type:'way',ref:14,role:'outer'}],{type:'multipolygon',highway:'pedestrian'});
pedestrian.onWay(14,[9,10,11,12,9],{},coords);
assert.equal(pedestrian.records()[0].geometryKind,'multipolygon');
assert.deepEqual(pedestrian.records()[0].roles,['pavement_area']);
assert.equal(Object.hasOwn(pedestrian.records()[0].tags,'area'),false);
console.log('Civil relation member assembly, independent coverage and persisted validation PASS');
