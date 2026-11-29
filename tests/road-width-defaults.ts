/**
 * File: tests/road-width-defaults.ts — real-world reference width policy regression.
 * Engineering layer; deterministic synthetic WGS84 and metre inputs, no survey/IO.
 * Depends on node assert, roadWidthDefaults.mjs, roadDimensionPolicy.ts,
 * chunkRoadBuilder.ts, localWgs84Metric.ts, worldRegistryTypes.ts.
 * Consumer validateGeometry.mjs. Preserve explicit widths and legacy estimates,
 * verify actual emitted top vertices against the new provisional fallback.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.50. Candidate.
 */
import assert from 'node:assert/strict';
import {fallbackRoadWidthM,fallbackLaneWidthM} from '../src/world/roadWidthDefaults.mjs';
import {resolveRoadDimensions} from '../src/planet/roadDimensionPolicy.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const ft=.3048,lat=17.5,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const source:NarcoRoad={id:'fixture',name:'Fixture',ref:'',highway:'primary',bridge:false,width:0,surface:'concrete',coords:[[lat,lon],[lat-.0002,lon]]};
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds:{minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01},roads:[],buildings:[],waterways:[],naturalAreas:[],pois:[]};
assert.equal(fallbackRoadWidthM('primary'),7.2);
assert.equal(fallbackRoadWidthM('secondary'),22*ft);
assert.equal(fallbackRoadWidthM('residential'),18*ft);
assert.equal(fallbackRoadWidthM('living_street'),14*ft);
assert.equal(fallbackRoadWidthM('service','alley'),10*ft);
assert.equal(fallbackRoadWidthM('service','driveway'),10*ft);
assert.equal(fallbackRoadWidthM('primary','','yes'),3.6);
assert.equal(fallbackLaneWidthM('primary'),3.6);
assert.equal(fallbackLaneWidthM('residential'),10*ft);
assert.equal(resolveRoadDimensions({...source,width:4,widthEvidence:{source:'osm_width',value:'4'}}).widthM,4);
assert.equal(resolveRoadDimensions({...source,width:7,widthEvidence:{source:'osm_lanes_estimate',value:'2'}}).widthM,7);
assert.equal(resolveRoadDimensions({...source,width:5}).widthM,8.4,'unclassified historical estimate retained');
for(const [road,expected] of [
 [source,7.2],
 [{...source,highway:'residential',width:6,widthEvidence:{source:'type_estimate',value:'6'} as const},18*ft],
 [{...source,highway:'service',service:'alley',width:4.2},10*ft]
] as const){
 const d=resolveRoadDimensions(road);assert.equal(d.basis,'class-default');assert.equal(d.widthM,expected);
 const built=buildChunkRoadsGeometry({...chunk,roads:[road]},lat,lon,my,mx,{sampleElevation:()=>2});
 assert.ok(built.concreteRoad);
 const pos=built.concreteRoad.getAttribute('position');
 const measured=Math.hypot(pos.getX(1)-pos.getX(0),pos.getZ(1)-pos.getZ(0));
 assert.ok(Math.abs(measured-expected)<.003,'physical top width '+measured+' expected '+expected);
 assert.ok(built.strips.some(s=>s.kind==='road'&&s.roadWidthM===expected&&s.triangles?.length===2));
 built.concreteRoad.dispose();
}
console.log('Reference-based provisional carriageway widths, source priority and physical mesh width PASS');
