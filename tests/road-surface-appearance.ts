/**
 * File: tests/road-surface-appearance.ts — source surface and sidewalk geometry.
 * Depends on chunkRoadBuilder.ts, roadSurfaceAppearance.ts, localWgs84Metric.ts,
 * worldRegistryTypes.ts; consumer validateGeometry.mjs. Synthetic WGS84/SI,
 * deterministic no IO or survey. Tests exact road support across finishes and
 * explicit sidewalk positive/negative, all-unpaved junction and unknown tags.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.43; validation pending.
 */
import assert from 'node:assert/strict';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {isExplicitUnpavedRoad} from '../src/planet/roadSurfaceAppearance.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const lat=17.5,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const road:NarcoRoad={id:'fixture',name:'Fixture Road',highway:'primary',ref:'',bridge:false,width:6,widthEvidence:{source:'osm_width',value:'6'},surface:'asphalt',coords:[[lat,lon],[lat-40/my,lon]]};
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds:{minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01},roads:[],buildings:[],waterways:[],naturalAreas:[],pois:[]};
const build=(roads:NarcoRoad[])=>buildChunkRoadsGeometry({...chunk,roads},lat,lon,my,mx,{sampleElevation:()=>3});
const paved=build([road]),dirt=build([{...road,surface:'dirt'}]);
assert.ok(paved.asphalt);assert.equal(paved.unpaved,null);assert.ok(dirt.unpaved);assert.equal(dirt.asphalt,null);
assert.ok(paved.laneWhite||paved.laneYellow);assert.equal(dirt.laneWhite,null);assert.equal(dirt.laneYellow,null);
assert.deepEqual(Array.from(dirt.unpaved.getAttribute('position').array),Array.from(paved.asphalt.getAttribute('position').array));
// Preserve road support exactly; intentional removal of invented sidewalks.
assert.deepEqual(dirt.strips.filter(s=>s.kind==='road'),paved.strips.filter(s=>s.kind==='road'));
assert.equal(dirt.curb,null);assert.ok(paved.curb);
const explicit=build([{...road,surface:'dirt',sidewalk:'both'}]);
assert.deepEqual(explicit.strips,paved.strips);assert.ok(explicit.curb);
assert.equal(build([{...road,sidewalk:'separate'}]).curb,null);
const cross:NarcoRoad={...road,id:'cross',surface:'gravel',coords:[[lat,lon],[lat,lon+20/mx]]};
const junction=build([{...road,surface:'dirt'},cross]);
assert.equal(junction.asphalt,null);assert.ok(junction.unpaved);assert.ok(junction.disks.length);
assert.ok(dirt.strips.some(s=>s.kind==='road'&&s.roadWidthM===6&&s.triangles?.length===2));
for(const surface of ['gravel','compacted','earth','sand','unpaved'])assert.ok(isExplicitUnpavedRoad({surface}));
for(const surface of ['asphalt','concrete','','unknown','asphalt;gravel'])assert.equal(isExplicitUnpavedRoad({surface}),false);
for(const g of [paved.asphalt,paved.curb,paved.laneWhite,paved.laneYellow,dirt.unpaved,dirt.curb,explicit.unpaved,explicit.curb,junction.unpaved])g?.dispose();
console.log('Unpaved roads, source sidewalks, junction finish and support parity PASS');
