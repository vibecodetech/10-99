/**
 * File: tests/civil-source-evidence.mjs — construction evidence regressions.
 * Engineering tests only; depends on node:assert/strict, civilSourceEvidence.mjs,
 * civilSourceCoverage.mjs. Future consumer scripts/validateGeometry.mjs.
 * Native WGS84 degrees, synthetic tagged OSM records, deterministic no IO.
 * Assertions fail explicitly. Fixtures do not establish surveyed Belize
 * geometry, full PBF integration, actual source coverage or browser behavior.
 * Knowledge world-reconstruction.md; staged repair, no release bump.
 */
import assert from 'node:assert/strict';
import {captureCivilNode, captureCivilWay, markingEvidence, roadSourceGeometry} from '../scripts/narco/civilSourceEvidence.mjs';
import {sourceCoverageCells} from '../scripts/narco/civilSourceCoverage.mjs';

// Marked, unmarked, unknown and contradictory tags must not be conflated.
const lat = 17.5042107, lon = -88.1966123;
const cross = captureCivilNode(101, lat, lon, {highway:'crossing','crossing:markings':'zebra','crossing:island':'yes',tactile_paving:'yes'});
assert.deepEqual(cross.coordinates, [[lat, lon]]);
assert.deepEqual(cross.roles, ['crossing', 'island_presence']);
assert.equal(cross.marking, 'marked');
assert.equal(cross.tags.tactile_paving, 'yes');
assert.equal(cross.sourceId, '101');
assert.equal(markingEvidence({crossing:'uncontrolled'}), 'unknown');
assert.equal(markingEvidence({crossing:'traffic_signals'}), 'unknown');
assert.equal(markingEvidence({crossing:'unmarked'}), 'unmarked');
assert.equal(markingEvidence({'crossing:markings':'no',crossing:'zebra'}), 'conflict');
assert.equal(markingEvidence({'crossing:markings':'unrecognized',crossing:'zebra'}), 'unknown');
assert.equal(captureCivilNode(102,lat,lon,{highway:'crossing',crossing:'no'}).roles[0], 'crossing_restriction');
assert.equal(captureCivilNode(103,lat,lon,{barrier:'kerb',kerb:'lowered','kerb:height':'0.03'}).tags['kerb:height'], '0.03');
assert.equal(captureCivilNode(104,lat,lon,{highway:'traffic_signals'}), null);
assert.throws(()=>captureCivilNode(Number.MAX_SAFE_INTEGER+1,lat,lon,{highway:'crossing'}),/Unsafe OSM source ID/);
assert.throws(()=>captureCivilNode(105,NaN,lon,{highway:'crossing'}),/Invalid OSM native coordinate/);

// A dedicated path through a refuge is not a polygon or vehicle opening.
const coords = new Map([[1,[0.5,0.5]],[2,[0.5,3.5]],[3,[3.5,3.5]],[4,[3.5,0.5]],[5,[0.5,1.5]]]);
const way = captureCivilWay(201,[1,2],coords,{highway:'footway',footway:'traffic_island'});
assert.equal(way.geometryKind,'line');
assert.deepEqual(way.roles,['refuge_path']);
assert.deepEqual(way.nodeRefs,['1','2']);
const island = captureCivilWay(202,[1,2,3,4,1],coords,{'area:highway':'traffic_island'});
assert.equal(island.geometryKind,'area');
assert.deepEqual(island.roles,['island_area']);
const pavement = captureCivilWay(203,[1,2,3,4,1],coords,{'area:highway':'primary',surface:'asphalt'});
assert.deepEqual(pavement.roles,['pavement_area']);
assert.equal(captureCivilWay(204,[1,2,3,4,1],coords,{highway:'primary',junction:'roundabout'}),null);
assert.equal(captureCivilWay(205,[1,2,3],coords,{'area:highway':'traffic_island'}).geometryKind,'incomplete');
assert.equal(captureCivilWay(206,[1,5,2,1],coords,{'area:highway':'traffic_island'}).geometryKind,'incomplete');
const broken = captureCivilWay(207,[1,99,2],coords,{highway:'footway',footway:'crossing'});
assert.equal(broken.geometryKind,'incomplete');
assert.deepEqual(broken.coordinates,[[0.5,0.5],null,[0.5,3.5]]);
assert.throws(()=>roadSourceGeometry(208,[1,99,2],coords),/Disconnected source road reference run/);
assert.deepEqual(roadSourceGeometry(209,[99,1,2,98],coords),{coords:[[0.5,0.5],[0.5,3.5]],sourceNodeIds:['1','2'],sourceGeometryComplete:false});
assert.equal(roadSourceGeometry(210,[1,2],coords).sourceGeometryComplete,true);

// Grid coverage must include chunks crossed without a source vertex.
const grid={minLat:0,maxLat:4,minLon:0,maxLon:4,size:1};
assert.deepEqual(sourceCoverageCells(way.coordinates,grid),[[0,0],[0,1],[0,2],[0,3]]);
assert.deepEqual(sourceCoverageCells(broken.coordinates,grid,'incomplete'),[[0,0],[0,3]]);
assert.equal(sourceCoverageCells(island.coordinates,grid,'area').length,16);
assert.deepEqual(sourceCoverageCells([[1,1],[1,3]],grid),[[0,0],[0,1],[0,2],[0,3],[1,0],[1,1],[1,2],[1,3]]);
assert.deepEqual(sourceCoverageCells([[-1,0.5],[5,0.5]],grid),[[0,0],[1,0],[2,0],[3,0],[4,0]]);
assert.deepEqual(sourceCoverageCells([[0.2,0.2],[3.8,3.8]],grid),[[0,0],[0,1],[1,0],[1,1],[1,2],[2,1],[2,2],[2,3],[3,2],[3,3]]);
assert.throws(()=>sourceCoverageCells([[NaN,0]],grid),/Invalid coverage coordinate/);
assert.throws(()=>sourceCoverageCells([[0,0],[1,1]],{...grid,size:0}),/Invalid source chunk grid/);
console.log('Civil source evidence and finite chunk coverage fixtures PASS');

// Persisted semantic evidence is checked independently of byte hashes.
const {validateCivilChunkEvidence,validateCivilRegionEvidence}=await import('../scripts/narco/civilSourceValidation.mjs');
const seen=new Map();
const chunk={id:'fixture-a',roads:[{id:'w_210',...roadSourceGeometry(210,[1,2],coords)}],civilFeatures:[cross,way,island,broken]};
validateCivilChunkEvidence(chunk,{civilFeatures:4},seen);
validateCivilChunkEvidence({...chunk,id:'fixture-b'},{civilFeatures:4},seen);
assert.equal(seen.size,4,'Cross-chunk copies must not multiply source identity');
const region={datasetId:'fixture',counts:{civilSourceRecords:4,civilIncompleteRecords:1,civilUnlocatedRecords:0,roadPartialWays:0},chunks:{a:{civilFeatures:4},b:{civilFeatures:4}}};
validateCivilRegionEvidence(region,seen);
assert.throws(()=>validateCivilRegionEvidence({...region,counts:{...region.counts,civilSourceRecords:8}},seen),/unique source count mismatch/);
assert.throws(()=>validateCivilChunkEvidence(chunk,{civilFeatures:3},new Map()),/Civil chunk count mismatch/);
assert.throws(()=>validateCivilChunkEvidence({...chunk,civilFeatures:[{...cross,marking:'unmarked'}]},{civilFeatures:1},new Map()),/marking\/source mismatch/);
assert.throws(()=>validateCivilChunkEvidence({...chunk,civilFeatures:[cross,cross]},{civilFeatures:2},new Map()),/Duplicate civil ID/);
assert.throws(()=>validateCivilChunkEvidence({...chunk,civilFeatures:[{...cross,coordinates:[[lat+.000001,lon]]}]},{civilFeatures:1},seen),/Conflicting duplicate/);
assert.throws(()=>validateCivilChunkEvidence({...chunk,roads:[{...chunk.roads[0],sourceNodeIds:['1']}]},{civilFeatures:4},new Map()),/Invalid road native reference contract/);
assert.throws(()=>validateCivilChunkEvidence({...chunk,civilFeatures:[{...island,geometryKind:'line'}]},{civilFeatures:1},new Map()),/area role\/geometry mismatch/);
validateCivilChunkEvidence({id:'legacy',roads:[]},{},new Map());
validateCivilRegionEvidence({datasetId:'legacy',counts:{},chunks:{}},new Map());
console.log('Civil persisted evidence validation fixtures PASS');
