/**
 * File: tests/civil-native-occupancy.ts — finite physical prop clearance fixture.
 * Node assert; dependencies nativeGroundClearance.ts, chunkPhysicalOccupancy.ts,
 * civilGroundAssemblyCodec.ts, civilPhysicalMesh.ts, civilPhysicalBuffer.ts.
 * Consumer staged geometry runner. Local metres/WGS84. Confirm actual wider
 * or narrower native footprints, holes, finite ends, clearance radius and
 * unchanged building/water/legacy fallback. Synthetic, not Belize survey.
 */
import assert from 'node:assert/strict';
import {buildCivilPhysicalMesh} from '../src/planet/civilPhysicalMesh.ts';
import {packCivilPhysicalMesh} from '../src/planet/civilPhysicalBuffer.ts';
import {createNativeGroundClearance} from '../src/planet/nativeGroundClearance.ts';
import {isChunkPointOccupied,type ChunkOccupancyInput} from '../src/planet/chunkPhysicalOccupancy.ts';
const chart={lat:17.5042,lon:-88.1966,my:111000,mx:106200,radiusM:6371008.8};
const p=(x:number,z:number)=>({x,z});
const rect=(a:number,b:number,c:number,d:number)=>[p(a,c),p(a,d),p(b,d),p(b,c)];
const cell=(ring:ReturnType<typeof rect>)=>({sourceId:'native',role:'road' as const,material:'asphalt',wallMaterial:null,ring,heightAt:()=>1});
const mesh=buildCivilPhysicalMesh([cell(rect(0,20,0,6)),cell(rect(0,20,14,20))],()=>1);
const batch=packCivilPhysicalMesh(mesh,chart),clear=createNativeGroundClearance(batch.strips.flatMap(s=>s.triangles),chart);
assert.equal(clear(19,3,0),false);assert.equal(clear(10,10,2.4),true);assert.equal(clear(10,10,4.1),false);
assert.equal(clear(21,3,.5),true);assert.equal(clear(21,3,1.1),false);
assert.equal(clear(22,8,2),true);assert.equal(clear(22,8,3),false);
assert.throws(()=>clear(1,2,-1),/Invalid native ground clearance query/);
const geo=(x:number,z:number)=>[chart.lat-z/chart.my,chart.lon+x/chart.mx] as const;
const entry:ChunkOccupancyInput={data:{bounds:{minLat:17.49,maxLat:17.52,minLon:-88.21,maxLon:-88.18},roads:[{width:6,coords:[geo(0,10),geo(20,10)]}],waterways:[]},anchorLat:chart.lat,anchorLon:chart.lon,metersPerLat:chart.my,metersPerLon:chart.mx,buildingClear:()=>true};
const occupied=(e:ChunkOccupancyInput,x:number,z:number)=>isChunkPointOccupied(e,...geo(x,z),chart.my,chart.mx);
// Old narrow centerline would allow vegetation on the new outer road while
// blocking a real native opening. Native triangle clearance reverses both.
assert.equal(occupied(entry,10,1),false);assert.equal(occupied(entry,10,10),true);
const native={...entry,nativeGroundClear:clear};assert.equal(occupied(native,10,1),true);assert.equal(occupied(native,10,10),false);
assert.equal(occupied({...native,buildingClear:()=>false},10,10),true);
assert.equal(occupied({...native,data:{...native.data,waterways:[{width:2,coords:[geo(0,10),geo(20,10)]}]}},10,10),true);
assert.equal(occupied(native,10,10000),false);
console.log('Native occupancy PASS: actual pavement extent, true opening, finite corners and radius, legacy road/building/water controls');
