/**
 * File: tests/narrow-mutual-stations.ts — narrow source coverage regression.
 * Engineering layer; owns immutable synthetic WGS84 source roads. Depends on
 * pairedCarriagewayDimensions.ts, roadDimensionPolicy.ts, localWgs84Metric.ts,
 * worldRegistryTypes.ts, node:assert/strict and node:fs. Consumer road-width-defaults.ts
 * via scripts/validateGeometry.mjs. Metres, degrees; deterministic, read-only
 * archive source comparison, no writes.
 * Contract: narrow directional coverage is counted only on common finite
 * stations; a known wider opponent need not itself qualify for width change.
 * No surveyed width, runtime topology, mesh or collision claims.
 * Knowledge consolidated-repair-working.md/core-dependencies.md; CHANGELOG.
 * Status: uncommitted M1 candidate, isolated validation.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {inferCarriagewayDimensionContext,inferNarrowCarriageways} from '../src/planet/pairedCarriagewayDimensions.ts';
import {resolveRoadDimensions} from '../src/planet/roadDimensionPolicy.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const lat=17.51,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const coord=([x,z]:readonly[number,number]):[number,number]=>[lat-z/my,lon+x/mx];
const road=(id:string,points:readonly (readonly[number,number])[]):NarcoRoad=>({id,name:'Narrow station fixture',ref:'N7',highway:'primary',width:4,bridge:false,surface:'asphalt',coords:points.map(coord)});
const a=road('a',[[0,0],[30,0]]),b=road('b',[[31.23298990116801,12.917978277795752],[11.687601655198634,7.322411143690362]]);
const before=JSON.stringify([a,b]);
const infer=(roads:readonly NarcoRoad[])=>inferCarriagewayDimensionContext(roads,lat,lon,my,mx);
// Reuse the independently measured continuation 06 common interval: A has
// 51.966%, below the 60% gate; B has 76.682%, above it. The narrow policy
// still admits each road independently and does not assume a broad width.
for(const roads of [[a,b],[b,a],[a,b].map(r=>({...r,oneway:'-1',coords:[...r.coords].reverse()}))]){
 const c=infer(roads);
 assert.deepEqual([...c.singlePassages].sort(),['b'],'narrow witness must share common finite station coverage');
 assert.deepEqual([...inferNarrowCarriageways(roads,lat,lon,my,mx)].sort(),['b']);
 assert.equal(c.legacyPairedWidths.size,0);
 assert.equal(resolveRoadDimensions(a,c.singlePassages.has('a')).widthM,8.4);
 assert.equal(resolveRoadDimensions(b,c.singlePassages.has('b')).widthM,4);
}
// Valid parallel and measured-opponent witnesses remain eligible without
// requiring the measured road to be a width-fit candidate itself.
const parallel=road('p',[[30,8],[10,8]]);
const measured:NarcoRoad={...parallel,width:7,widthEvidence:{source:'osm_width',value:'7'}};
assert.deepEqual([...infer([a,parallel]).singlePassages].sort(),['a','p']);
assert.deepEqual([...infer([a,measured]).singlePassages],['a']);
assert.equal(resolveRoadDimensions(measured,true).widthM,7);
// Opposing source subdivisions retain sufficient shared evidence, including
// a short directly supported member connected to a substantial passage.
const split=[road('a1',[[0,0],[3,0]]),road('a2',[[3,0],[30,0]]),road('p1',[[30,8],[3,8]]),road('p2',[[3,8],[0,8]])];
assert.deepEqual([...infer(split).singlePassages].sort(),['a1','a2','p1','p2']);
assert.equal(infer([split[0],split[3]]).singlePassages.size,0);
// Preserve identity/direction/physical separation negative controls.
for(const peer of [{...parallel,name:'Unrelated',ref:'N8'},{...parallel,oneway:'no'},{...parallel,coords:[...parallel.coords].reverse()},road('cross',[[15,-10],[15,10]]),road('coincident',[[30,0],[0,0]])]){
 assert.equal(infer([a,peer]).singlePassages.size,0);
}
assert.equal(JSON.stringify([a,b]),before);
console.log('Narrow common stations: A 51.966% rejected, B 76.682% retained; measured peer, split, reversal and negative controls PASS');
// Read the same actual archive identity group exercised by the existing
// road-width-defaults suite. Harness contains an exact read-only subset;
// production suite reads the complete pack. Check unchanged qualifying IDs
// across three local charts without claiming final rendered geometry.
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json','utf8')) as Record<string,{roads:NarcoRoad[]}>;
const native=pack.bz_r89_c57.roads.filter(r=>r.highway==='secondary'&&r.name.trim().toLowerCase()==='central american boulevard');
assert.equal(native.length,11);
const archivedBefore=JSON.stringify(native);
const expected=['w_1115859108','w_30753321','w_30753322','w_416690511','w_863336395','w_863336396','w_979913182'];
for(const anchor of [17.49,17.5,17.51]){
 const metric=localWgs84Metric(anchor),ids=inferNarrowCarriageways(native,anchor,lon,metric.metersPerLat,metric.metersPerLon);
 assert.deepEqual([...ids].sort(),expected);
 for(const r of native.filter(r=>ids.has(r.id)))assert.equal(resolveRoadDimensions(r,true).widthM,4);
}
assert.equal(JSON.stringify(native),archivedBefore);
console.log('Archived Central American Boulevard: 11 exact source records, 7 narrow IDs preserved across 3 chart anchors PASS');
