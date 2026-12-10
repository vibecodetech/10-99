/**
 * File: tests/hydrology-metric-scale.ts — physical hydrology index regression.
 * Purpose: exercise actual public coastline/waterway queries with local
 * independent metre references, seam and high-latitude candidate discovery.
 * Responsibilities: directed side, finite extent, physical search radius,
 * wide channel coverage, duplicate-free sparse index, negative controls.
 * Non-responsibilities: real survey, complete global polar arcs, mesh acceptance.
 * Layer: engineering synthetic fixtures; no permanent data or external IO.
 * Depends on: src/world/narcoHydrology.ts, hydrologySegmentGrid.ts,
 * src/planet/localTerrainFrame.ts, src/world/worldRegistryTypes.ts, node:assert.
 * Consumers: scripts/validateGeometry.mjs. Units: degrees and metres.
 * Determinism: fixed source fixtures, explicit reference tolerances.
 * Failure: assertions fail CI. Knowledge: geodesy-physics.md; CHANGELOG.md.
 * Status: implementation CI pending.
 */
import assert from 'node:assert/strict';
import {NarcoHydrologyIndex} from '../src/world/narcoHydrology.ts';
import {HydrologySegmentGrid} from '../src/world/hydrologySegmentGrid.ts';
import {LocalTerrainFrame} from '../src/planet/localTerrainFrame.ts';
import type {NarcoOverviewData,NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const empty=(coastlines:NarcoOverviewData['coastlines'],waterways:NarcoOverviewData['waterways']):NarcoOverviewData=>({
 bounds:{minLat:-90,maxLat:90,minLon:-180,maxLon:180},
 highways:[],waterways,coastlines,reefs:[],peaks:[],settlements:[]
});
// At the equator the physical east projection of the 0.0001° meridian
// is independently a*sin(delta), approximately 11.131949 m.
const equator=new NarcoHydrologyIndex();
equator.ingestOverview(empty([[[-.001,.0001],[.001,.0001]]],[
 {kind:'canal',name:'Synthetic equator canal',coords:[[-.001,.0001],[.001,.0001]]}
]));
const expected=6378137*Math.sin(.0001*Math.PI/180);
const coast=equator.queryCoastline(0,0,20)!;
assert.ok(coast&&Math.abs(coast.signedLandDistM-expected)<.00001);
assert.equal(equator.queryCoastline(0,0,10),null);
assert.ok(equator.queryCoastline(0,.0002,20)!.signedLandDistM<0);
assert.ok(Math.abs(equator.queryWaterway(0,0,20)!.distM-expected)<.00001);
assert.equal(equator.queryWaterway(0,0,10),null);
// Finite endpoints, rather than an infinite supporting line, control distance.
assert.equal(equator.queryCoastline(.002,.0001,40),null);
for(const [lat,lon] of [[89.8,45],[-89.8,-45],[0,179.9999]]){
 const frame=new LocalTerrainFrame(lat,lon);
 const tuple=(e:number,s:number):[number,number]=>{
  const p=frame.coordinate(e,s);return [p.latDeg,p.lonDeg];
 };
 // Both endpoints are precisely 40 m east in an independent terrain chart.
 // At 89.8°, the old fixed 3x3 cell window misses the channel completely.
 const line=[tuple(40,20),tuple(40,-20)];
 const index=new NarcoHydrologyIndex();
 index.ingestOverview(empty([line],[{kind:'river',name:'Synthetic river '+lat,coords:line}]));
 const q=index.queryCoastline(lat,lon,50)!;
 assert.ok(q&&Math.abs(q.signedLandDistM-40)<.0001);
 assert.equal(index.queryCoastline(lat,lon,39),null);
 const water=index.queryWaterway(lat,lon,50)!;
 assert.ok(water&&Math.abs(water.distM-40)<.0001);
 // A seam-crossing angular chord must be indexed only near the seam.
 const grid=new HydrologySegmentGrid<string>();
 grid.insert(lat,179.999,lat,-179.999,'seam');
 assert.deepEqual([...grid.nearby(lat,180,500)],['seam']);
 assert.deepEqual([...grid.nearby(lat,0,20)],[]);
 // Explicit source width overrides the default query radius. This fixture
 // uses the real chunk ingestion path; unrelated chunk fields are unused.
 const wide=new NarcoHydrologyIndex();
 wide.ingestChunk({waterways:[{id:'synthetic_wide',kind:'river',name:'Synthetic wide river',
  width:100,widthEvidence:{source:'osm_width',value:'100'},coords:line}]} as NarcoChunkData);
 const inside=wide.queryWaterway(lat,lon,1)!;
 assert.ok(inside&&inside.halfWidthM===50&&Math.abs(inside.distM-40)<.0001);
}
assert.throws(()=>equator.queryCoastline(91,0),RangeError);
assert.throws(()=>equator.queryWaterway(0,0,-1),RangeError);
console.log('Hydrology physical finite chords, directed coast, high-latitude radius, seam and wide channel PASS; real survey and global topology remain open.');

// Repeated samples in one physical cell envelope reuse the immutable candidate
// array. Different envelopes and subsequent hydration must not reuse stale data.
const cache=new HydrologySegmentGrid<string>();
cache.insert(17.495,-88.187,17.496,-88.187,'a');
const first=cache.nearby(17.4955,-88.187,55);
assert.deepEqual(first,['a']);
assert.equal(cache.nearby(17.49551,-88.18701,55),first);
assert.ok(Object.isFrozen(first));
cache.insert(17.495,-88.187,17.496,-88.187,'b');
const second=cache.nearby(17.4955,-88.187,55);
assert.notEqual(second,first);assert.deepEqual(second,['a','b']);
assert.deepEqual(first,['a']);
const emptyBefore=cache.nearby(0,0,55);assert.deepEqual(emptyBefore,[]);
cache.insert(0,0,0,.0001,'new');
assert.deepEqual(cache.nearby(0,0,55),['new']);
// Dense lists are not truncated to fit the cache budget.
const dense=new HydrologySegmentGrid<number>();
for(let i=0;i<32769;i++)dense.insert(0,0,0,.0001,i);
const all=dense.nearby(0,0,55);
assert.equal(all.length,32769);assert.equal(all.at(-1),32768);
assert.notEqual(dense.nearby(0,0,55),all);
console.log('Hydrology candidate reuse, hydration invalidation and oversized envelope coverage PASS');
