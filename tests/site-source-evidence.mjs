/**
 * File: tests/site-source-evidence.mjs — source architecture and hydrology retention.
 * Construction-time synthetic OSM fixtures; depends on siteSourceEvidence.mjs,
 * siteRelationEvidence.mjs and siteSourceValidation.mjs. Consumer validateGeometry.mjs.
 * WGS84 source degrees; no physical survey, game runtime or data acquisition.
 * Deterministic assertions; fail on incomplete inventory or altered source semantics.
 * Knowledge notes/continuation.md. Status: staged fixture.
 */
import assert from 'node:assert/strict';
import {captureSiteNode,captureSiteWay,siteCoverage} from '../scripts/narco/siteSourceEvidence.mjs';
import {createSiteRelationCollector} from '../scripts/narco/siteRelationEvidence.mjs';
import {validateSiteRecord,validateSiteChunkEvidence,validateSiteRegionEvidence} from '../scripts/narco/siteSourceValidation.mjs';
const coords=new Map([[1,[0,0]],[2,[0,10]],[3,[10,10]],[4,[10,0]],[5,[3,3]],[6,[3,7]],[7,[7,7]],[8,[7,3]],[9,[1,1]]]);
// Preserve independent height/roof/storey/material tags. No guessed relationship
// between the outline and a part, and no replacement of unknown measurements.
const outline=captureSiteWay(101,[1,2,3,4,1],coords,{building:'hotel',height:'20 m','building:levels':'6','roof:height':'2','building:material':'concrete'});
const part=captureSiteWay(102,[5,6,7,8,5],coords,{'building:part':'yes',min_height:'4','building:levels':'2','building:min_level':'1'});
assert.equal(outline.geometryKind,'area');assert.equal(outline.tags['roof:height'],'2');
assert.deepEqual(part.roles,['building_part']);assert.equal(part.tags.min_height,'4');
const entrance=captureSiteNode(2,0,10,{entrance:'main',door:'hinged',width:'1.2',level:'0',wheelchair:'yes'});
assert.deepEqual(entrance.roles,['entrance','door']);assert.deepEqual(entrance.nodeRefs,['2']);
assert.equal(captureSiteNode(9,1,1,{entrance:'no'}).roles[0],'entrance_restriction');
const elevator=captureSiteNode(9,1,1,{highway:'elevator',level:'0;1;2;3;4;5'});
assert.equal(elevator.geometryKind,'point');assert.equal(elevator.tags.level,'0;1;2;3;4;5');
const stairs=captureSiteWay(103,[5,6],coords,{highway:'steps',level:'0;1',step_count:'12'});
assert.equal(stairs.geometryKind,'line');assert.equal(stairs.tags.step_count,'12');
const room=captureSiteWay(104,[5,6,7,8,5],coords,{indoor:'room',level:'1'});
assert.equal(room.geometryKind,'area');
const broken=captureSiteWay(105,[1,2,99,4,1],coords,{building:'yes'});
const open=captureSiteWay(106,[1,2,3,4],coords,{building:'yes'});
assert.equal(broken.geometryKind,'incomplete');assert.equal(broken.coordinates[2],null);assert.equal(open.geometryKind,'incomplete');
assert.equal(captureSiteWay(107,[1,2,3,4,1],coords,{building:'no'}),null);
// A nonzero-area self-crossing outline must not pass the legacy solid gate.
const malformed=new Map([[1,[0,0]],[2,[4,4]],[3,[0,4]],[4,[3,0]]]);
assert.equal(captureSiteWay(110,[1,2,3,4,1],malformed,{building:'yes'}).geometryKind,'incomplete');
const reversing=new Map([[1,[0,0]],[2,[0,4]],[3,[0,2]],[4,[4,2]],[5,[4,0]]]);
assert.equal(captureSiteWay(111,[1,2,3,4,5,1],reversing,{building:'yes'}).geometryKind,'incomplete');
// Native water and wetland semantics are independent. Neither claims a stage.
const water=captureSiteWay(108,[1,2,3,4,1],coords,{natural:'water',water:'canal'});
const wetland=captureSiteWay(109,[5,6,7,8,5],coords,{natural:'wetland',wetland:'marsh'});
assert.deepEqual(water.roles,['water_area']);assert.deepEqual(wetland.roles,['wetland']);
// Untagged ways form water boundaries; a building relation retains explicit
// outline/part/node membership rather than combining volumes or guessing floors.
const collector=createSiteRelationCollector();
collector.onRelation(201,[{type:'way',ref:101,role:'outline'},{type:'way',ref:102,role:'part'},{type:'node',ref:2,role:'entrance'}],{type:'building'});
collector.onRelation(202,[{type:'way',ref:301,role:'outer'},{type:'way',ref:302,role:'outer'},{type:'way',ref:303,role:'inner'}],{type:'multipolygon',natural:'water',water:'pond'});
collector.onRelation(203,[{type:'relation',ref:201,role:'building'}],{type:'level',level:'1'});
collector.onRelation(204,[{type:'way',ref:999,role:'outer'}],{type:'multipolygon',building:'yes'});
for(const [id,refs,tags] of [[101,[1,2,3,4,1],outline.tags],[102,[5,6,7,8,5],part.tags],[301,[1,2,3],{}],[302,[1,4,3],{}],[303,[5,6,7,8,5],{}]])collector.onWay(id,refs,tags,coords);
const [building,pond,level,missing]=collector.records(coords);
assert.equal(building.geometryKind,'relationship');assert.equal(building.relation.issue,null);assert.deepEqual(building.relation.members.map(m=>m.role),['outline','part','entrance']);
assert.equal(pond.geometryKind,'multipolygon');assert.deepEqual(pond.relation.rings.map(r=>r.role),['outer','inner']);assert.equal(pond.relation.rings[0].coordinates.length,5);
assert.equal(level.geometryKind,'relationship');assert.match(level.relation.issue,/unresolved/);
assert.equal(missing.geometryKind,'incomplete');assert.match(missing.relation.issue,/missing/);
const grid={minLat:0,maxLat:10,minLon:0,maxLon:10,size:5};
assert.ok(siteCoverage(pond,grid).some(([r,c])=>r===1&&c===1));assert.deepEqual(siteCoverage(missing,grid),[]);
const located=[outline,part,entrance,elevator,stairs,room,broken,open,water,wetland,building,pond];
for(const r of [...located,level,missing])validateSiteRecord(r);
const chunk={id:'site-a',siteFeatures:located},seen=new Map();
validateSiteChunkEvidence(chunk,{siteFeatures:located.length},seen);
validateSiteChunkEvidence({...chunk,id:'site-b'},{siteFeatures:located.length},seen);
const region={datasetId:'fixture',counts:{siteSourceRecords:located.length,siteIncompleteRecords:2,siteUnlocatedRecords:2,buildingIncompleteOutlines:2},chunks:{a:{siteFeatures:located.length},b:{siteFeatures:located.length}}};
validateSiteRegionEvidence(region,seen);
assert.throws(()=>validateSiteRecord({...water,roles:['wetland']}),/geometry\/semantics mismatch/);
const altered=structuredClone(pond);altered.relation.rings[0].coordinates[0][0]+=.5;assert.throws(()=>validateSiteRecord(altered),/geometry\/semantics mismatch/);
assert.throws(()=>validateSiteChunkEvidence({...chunk,siteFeatures:[outline,outline]},{siteFeatures:2},new Map()),/Duplicate/);
assert.throws(()=>validateSiteChunkEvidence({...chunk,siteFeatures:[{...outline,tags:{...outline.tags,height:'30 m'}}]},{siteFeatures:1},seen),/Conflicting/);
assert.throws(()=>validateSiteRegionEvidence({...region,counts:{...region.counts,siteSourceRecords:99}},seen),/inventory mismatch/);
validateSiteChunkEvidence({id:'legacy'},{},new Map());validateSiteRegionEvidence({datasetId:'legacy',counts:{},chunks:{}},new Map());
console.log('Native architecture/water source evidence PASS: original parts, entrances, indoor levels, wetland distinction, relation holes and negative controls');
