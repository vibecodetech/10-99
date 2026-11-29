/**
 * File: tests/road-surface-appearance.ts — road appearance and physical geometry parity.
 * Synthetic test; depends on chunkRoadBuilder.ts, roadSurfaceAppearance.ts,
 * localWgs84Metric.ts, worldRegistryTypes.ts, node:assert/strict.
 * Consumer scripts/validateGeometry.mjs; WGS84 degrees and local SI metres.
 * No IO, survey or browser claims. Failures propagate via assertion.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.42; validation pending.
 */
import assert from 'node:assert/strict';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {isExplicitUnpavedRoad} from '../src/planet/roadSurfaceAppearance.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const lat=17.5,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const road:NarcoRoad={id:'fixture',name:'Fixture Road',highway:'primary',ref:'',bridge:false,width:6,
 widthEvidence:{source:'osm_width',value:'6'},surface:'asphalt',coords:[[lat,lon],[lat-40/my,lon]]};
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds:{minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01},roads:[],buildings:[],waterways:[],naturalAreas:[],pois:[]};
const build=(surface:string)=>buildChunkRoadsGeometry({...chunk,roads:[{...road,surface}]},lat,lon,my,mx,{sampleElevation:()=>3});
const paved=build('asphalt'),dirt=build('dirt');
assert.ok(paved.asphalt);assert.equal(paved.unpaved,null);
assert.ok(dirt.unpaved);assert.equal(dirt.asphalt,null);
assert.ok(paved.laneWhite||paved.laneYellow);
assert.equal(dirt.laneWhite,null);assert.equal(dirt.laneYellow,null);
// Same actual emitted triangles and exact support, not simply identical metadata.
assert.deepEqual(Array.from(dirt.unpaved.getAttribute('position').array),Array.from(paved.asphalt.getAttribute('position').array));
assert.deepEqual(dirt.strips,paved.strips);
assert.ok(dirt.strips.some(s=>s.kind==='road'&&s.roadWidthM===6&&s.triangles?.length===2));
for(const surface of ['gravel','compacted','earth','sand','unpaved'])assert.ok(isExplicitUnpavedRoad({surface}));
for(const surface of ['asphalt','concrete','','unknown','asphalt;gravel'])assert.equal(isExplicitUnpavedRoad({surface}),false);
for(const g of [paved.asphalt,paved.curb,paved.laneWhite,paved.laneYellow,dirt.unpaved,dirt.curb])g?.dispose();
console.log('Unpaved road geometry, source classification, marking suppression and support parity PASS');
