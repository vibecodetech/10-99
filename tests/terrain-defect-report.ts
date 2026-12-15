/**
 * File: tests/terrain-defect-report.ts — native evidence/report contract.
 * Owns synthetic fixtures, no browser, network or gameplay state.
 * Depends on src/dev/terrainDefectReport.ts and node:assert/strict;
 * consumer scripts/validateGeometry.mjs. WGS84 degrees and legacy game metres.
 * Checks detached immutable snapshots, invalid input and proposal-only status.
 * R213 candidate; KB terrain-admin-workflow.md, next cumulative changelog.
 */
import assert from 'node:assert/strict';
import type {SurfaceCollisionSample} from '../src/types.ts';
import {captureTerrainEvidence,createTerrainDefectReport} from '../src/dev/terrainDefectReport.ts';

const source={coord:{latDeg:17.5,lonDeg:-88.2,altMeters:3},terrainElevationM:1.4,provenance:'fixture',sampledAtMs:1000};
const snapshot=captureTerrainEvidence(source);
source.coord.latDeg=30;
assert.equal(snapshot.focus.latDeg,17.5);
assert.equal(snapshot.surface,null);
assert.equal(snapshot.datum,'legacy-game-asl');
assert.ok(Object.isFrozen(snapshot.focus));
const report=createTerrainDefectReport(snapshot,{category:'false-water',note:'  Dry ground is wet  ',proposal:{deltaM:2,radiusM:10}},2000);
assert.equal(report.note,'Dry ground is wet');
assert.equal(report.authorizesTerrainMutation,false);
assert.deepEqual(report.proposal,{deltaM:2,radiusM:10});
assert.equal(createTerrainDefectReport(snapshot,{category:'collision',note:'Missing support'},2000).proposal,null);
for(const proposal of [{deltaM:0,radiusM:5},{deltaM:NaN,radiusM:10},{deltaM:2,radiusM:0},{deltaM:2,radiusM:5001}]){
 assert.throws(()=>createTerrainDefectReport(snapshot,{category:'elevation',note:'Test',proposal},2000));
}
assert.throws(()=>captureTerrainEvidence({...source,coord:{...source.coord,latDeg:91}}));
assert.throws(()=>captureTerrainEvidence({...source,terrainElevationM:Infinity}));
assert.throws(()=>createTerrainDefectReport(snapshot,{category:'elevation',note:' '},2000));
assert.throws(()=>createTerrainDefectReport(snapshot,{category:'elevation',note:'x'.repeat(2001)},2000));
assert.throws(()=>createTerrainDefectReport(snapshot,{category:'elevation',note:'Test'},999));
// Real support is copied independently of missing render/collider probes.
const surface:SurfaceCollisionSample={surfaceKind:'terrain',roadName:null,elevM:2,
 visibleElevM:null,colliderElevM:null,deltaM:null,roadWidthM:null,hasCollider:false};
const detached=captureTerrainEvidence({...source,coord:{latDeg:-33,lonDeg:180,altMeters:3},surface,buildingId:'b_1'});
surface.elevM=50;
assert.equal(detached.surface?.supportElevationM,2);
assert.equal(detached.surface?.visibleElevationM,null);
assert.equal(detached.surface?.colliderElevationM,null);
assert.equal(detached.surface?.waterSurfaceElevationM,null);
assert.ok(Object.isFrozen(detached.surface));
assert.equal(createTerrainDefectReport(detached,{category:'elevation',note:'Lower terrain',proposal:{deltaM:-1,radiusM:2}},2000).proposal?.deltaM,-1);
console.log('TERRAIN_DEFECT_REPORT_PASS');
