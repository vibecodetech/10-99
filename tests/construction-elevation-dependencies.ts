/**
 * File: tests/construction-elevation-dependencies.ts — exact sampling and invalidation.
 * Engineering regression, synthetic WGS84/local metre source, no IO or mutation of L2.
 * Depends on node:assert/strict, constructionElevationMemo.ts,
 * constructionElevationTrace.ts, chunkBuildingBuilder.ts, chunkCorridorTopology.ts,
 * chunkResidencyPlan.ts, worldRegistryTypes.ts. Consumer scripts/validateGeometry.mjs.
 * Invariants: exact coordinate/revision caching, bounded overflow, no stale
 * off-centre dependencies, production building samples captured. No timing,
 * browser or real-world acceptance claim. R190 verifies bounded LRU eviction,
 * repeated samples after saturation, and revision invalidation. KB r190-entry-performance-audit.md.
 * CHANGELOG v0.1.33 / v0.1.145-alpha; CI pending.
 */
import assert from 'node:assert/strict';
import {RevisionElevationMemo} from '../src/planet/constructionElevationMemo.ts';
import {createConstructionElevationTrace,elevationTraceChanged} from '../src/planet/constructionElevationTrace.ts';
import {buildChunkBuildingsGeometry} from '../src/planet/chunkBuildingBuilder.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {ResidentCorridorCache} from '../src/planet/residentCorridorCache.ts';
import {chunkAssetSignature} from '../src/planet/chunkResidencyPlan.ts';
import type {NarcoChunkData,NarcoBuilding} from '../src/world/worldRegistryTypes.ts';
let rev=0,calls=0,delta=0;
const source={getElevationRevision:()=>rev,sampleElevation:(lat:number,lon:number)=>{calls++;return lat+lon+delta;}};
const memo=new RevisionElevationMemo(source,2);
assert.equal(memo.sampleElevation(1,2),3);assert.equal(memo.sampleElevation(1,2),3);assert.equal(calls,1);
memo.sampleElevation(1,2.00000001);assert.equal(calls,2);
// Once saturated, evict only the least recently used exact derived sample.
// Repeated new coordinates must now hit rather than permanently bypassing cache.
memo.sampleElevation(2,3);memo.sampleElevation(2,3);assert.equal(calls,3);assert.equal(memo.size,2);
memo.sampleElevation(1,2.00000001);assert.equal(calls,3);
memo.sampleElevation(3,4);assert.equal(calls,4);assert.equal(memo.size,2);
memo.sampleElevation(1,2.00000001);assert.equal(calls,4,'recent hit survives eviction');
memo.sampleElevation(2,3);assert.equal(calls,5,'least recent key is resampled exactly');
rev++;delta=.1;assert.equal(memo.sampleElevation(1,2),3.1);assert.equal(memo.size,1);
memo.clear();assert.equal(memo.size,0);
assert.throws(()=>memo.sampleElevation(NaN,2));
// A bounded trace must invalidate conservatively rather than silently drop an
// untracked dependency and report the old physical geometry valid.
const limited=createConstructionElevationTrace(memo,1);
limited.sampleElevation(1,2);limited.sampleElevation(1,2);limited.sampleElevation(2,3);
const overflow=limited.finish();assert.equal(overflow.samples.length,1);assert.ok(overflow.overflow);
assert.ok(elevationTraceChanged(overflow,memo));assert.throws(()=>limited.finish());
// Real builder fixture: vary only one actually sampled off-centre point,
// leaving the legacy centre-only signature untouched.
const lat=17.5,lon=-88.2,my=111132,mx=106100;
const geo=(e:number,s:number):[number,number]=>[lat-s/my,lon+e/mx];
const bounds={minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01};
const building:NarcoBuilding={id:'fixture',name:'Fixture',kind:'retail',height:4.3,
 heightEvidence:{source:'osm_levels_estimate',value:'1'},roofShape:'flat',center:[lat,lon],
 footprint:[geo(-10,-8),geo(-10,8),geo(10,8),geo(10,-8)]};
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds,roads:[],buildings:[building],waterways:[],naturalAreas:[],pois:[]};
let altered:readonly[number,number]|undefined;
const terrain=new RevisionElevationMemo({getElevationRevision:()=>rev,sampleElevation:(a,b)=>altered&&a===altered[0]&&b===altered[1]?1.8:1.5});
const trace=createConstructionElevationTrace(terrain);
const output=buildChunkBuildingsGeometry(chunk,lat,lon,my,mx,trace);
const captured=trace.finish();
assert.ok(output.inspectRecords.length);
assert.ok(captured.samples.length>1,'production construction must sample beyond centre');
const off=captured.samples.find(([a,b])=>a!==lat||b!==lon);assert.ok(off);
const owners=new Map<string,string>();
const signature=()=>chunkAssetSignature(chunk,resolveChunkCorridorTopology(chunk,lat,lon,my,mx,terrain),owners,owners,owners,terrain);
const before=signature();rev++;
assert.equal(elevationTraceChanged(captured,terrain),false);
altered=[off[0],off[1]];rev++;
assert.equal(signature(),before,'legacy centre signature deliberately cannot see changed sample');
assert.equal(elevationTraceChanged(captured,terrain),true);
// A sealed trace remains fixed if a retained projection calls its recorder.
trace.record(lat+.001,lon,8);assert.ok(!captured.samples.some(([a])=>a===lat+.001));
console.log('Exact bounded elevation memo and production construction dependency invalidation PASS');

 // Actual topology cache: source identity changes and exact sampled terrain
 // changes invalidate; membership changes and unrelated revisions do not.
 const cache=new ResidentCorridorCache();
 const road={id:'road-cache',name:'Road',ref:'',highway:'residential',surface:'concrete',bridge:false,width:5,coords:[geo(-20,0),geo(20,0)]};
 const resident:NarcoChunkData={...chunk,roads:[road],buildings:[]};
 let value=2,count=0;
 const sampler={sampleElevation:()=>{count++;return value;}};
 const first=cache.resolve(resident,1,sampler),callsFirst=count;
 assert.ok(first.roads.length&&callsFirst>0);
 assert.equal(cache.resolve(resident,1,sampler),first);
 assert.equal(count,callsFirst,'unchanged resident topology performs zero new samples');
 const neighbor={...resident,id:'neighbor'};
 cache.resolve(neighbor,1,sampler);
 const beforeNeighbor=count;
 cache.retain(new Set([resident.id]));
 assert.equal(cache.size,1);
 assert.equal(cache.resolve(resident,1,sampler),first);
 assert.equal(count,beforeNeighbor,'neighbor removal must not rebuild retained topology');
 assert.equal(cache.resolve(resident,2,sampler),first,'unrelated elevation revision preserves topology');
 value=2.5;
 const changed=cache.resolve(resident,3,sampler);
 assert.notEqual(changed,first,'changed sampled elevation must rebuild');
 assert.ok(changed.roads[0].pts[0].rawElev>first.roads[0].pts[0].rawElev);
 assert.notEqual(cache.resolve({...resident},3,sampler),changed,'new source identity invalidates');
 cache.clear();assert.equal(cache.size,0);
 console.log('Resident corridor topology reuse, exact invalidation and eviction PASS');
