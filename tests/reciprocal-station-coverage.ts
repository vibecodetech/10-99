/**
 * File: tests/reciprocal-station-coverage.ts — common station reciprocity.
 * Engineering regression; owns local synthetic source roads. Depends on
 * node:assert/strict, pairedCarriagewayDimensions.ts, roadDimensionPolicy.ts,
 * mutualCarriagewayStations.ts,
 * localWgs84Metric.ts and worldRegistryTypes.ts. Registered by
 * tests/road-width-defaults.ts through scripts/validateGeometry.mjs.
 * WGS84 degrees and SI metres. Deterministic, no IO, source mutation,
 * rendering or survey. Exact opposing chord IDs alone cannot certify
 * nonoverlapping portions of their directional station windows.
 * Knowledge consolidated-repair-working.md/core-dependencies.md; CHANGELOG.
 * Status: uncommitted M1 candidate, isolated checks only.
 */
import assert from 'node:assert/strict';
import {intersectReciprocalStations,type StationChord,type StationWindow} from '../src/planet/mutualCarriagewayStations.ts';
import {inferCarriagewayDimensionContext} from '../src/planet/pairedCarriagewayDimensions.ts';
import {resolveRoadDimensions} from '../src/planet/roadDimensionPolicy.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const lat=17.51,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const coord=([x,z]:readonly[number,number]):[number,number]=>[lat-z/my,lon+x/mx];
const road=(id:string,points:readonly (readonly[number,number])[]):NarcoRoad=>({id,name:'Station reciprocity fixture',ref:'X3',highway:'primary',width:7,bridge:false,surface:'asphalt',coords:points.map(coord)});
const a=road('a',[[0,0],[30,0]]),b=road('b',[[31.23298990116801,12.917978277795752],[11.687601655198634,7.322411143690362]]);
const before=JSON.stringify([a,b]);
// Both independently projected intervals clear 60%, but only ~51.97% of A
// overlaps B's accepted interval in the common bisector station chart.
for(const roads of [[a,b],[b,a],[a,b].map(r=>({...r,oneway:'-1',coords:[...r.coords].reverse()}))]){
 const ctx=inferCarriagewayDimensionContext(roads,lat,lon,my,mx);
 assert.equal(ctx.legacyPairedWidths.size,0,'directional windows must share at least 60% actual station coverage');
 assert.equal(ctx.legacyPairedPeers.size,0);
 for(const r of roads)assert.equal(resolveRoadDimensions(r,false,ctx.legacyPairedWidths.has(r.id)).widthM,8.4);
}
// A genuine parallel pair with partial but sufficient overlap remains valid;
// no change to the source coverage threshold or single-passage semantics.
const parallel=road('b',[[30,8],[10,8]]);
for(const roads of [[a,parallel],[parallel,a]]){
 const ctx=inferCarriagewayDimensionContext(roads,lat,lon,my,mx);
 assert.deepEqual([...ctx.legacyPairedWidths].sort(),['a','b']);
 assert.equal(ctx.singlePassages.size,0);
}
// Independently fixed witness windows in metric coordinates: the result
// must agree on the common chart, not just admit the correct road IDs.
const ac:StationChord={a:{x:0,z:0},ux:1,uz:0,len:30,station:100};
const dx=11.687601655198634-31.23298990116801,dz=7.322411143690362-12.917978277795752,len=Math.hypot(dx,dz);
const bc:StationChord={a:{x:31.23298990116801,z:12.917978277795752},ux:dx/len,uz:dz/len,len,station:200};
const aw:StationWindow=[111.687601655198634,130],bw:StationWindow=[204.740773283736762,200+len];
const common=intersectReciprocalStations(ac,aw,bc,bw);assert.ok(common);
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
near((common[0][1]-common[0][0])/30,.5196602977391753);
near((common[1][1]-common[1][0])/len,.7668156655136847);
const swapped=intersectReciprocalStations(bc,bw,ac,aw);assert.ok(swapped);
for(let i=0;i<2;i++){near(common[0][i],swapped[1][i]);near(common[1][i],swapped[0][i]);}
// Simple exact controls for positive overlap, real gaps, touching, short
// fragments and source station offsets (no artificial reserve or snapping).
const straight:StationChord={a:{x:30,z:8},ux:-1,uz:0,len:30,station:200};
assert.deepEqual(intersectReciprocalStations(ac,[100,120],straight,[215,230]),[[100,115],[215,230]]);
assert.equal(intersectReciprocalStations(ac,[100,110],straight,[200,215]),null);
assert.equal(intersectReciprocalStations(ac,[100,115],straight,[200,215]),null);
assert.equal(intersectReciprocalStations(ac,[100,115.02],straight,[200,215]),null);
assert.throws(()=>intersectReciprocalStations(ac,[99,110],straight,[200,215]),/Invalid reciprocal/);
assert.throws(()=>intersectReciprocalStations({...ac,ux:NaN},[100,110],straight,[200,215]),/Invalid reciprocal/);
// Deterministic sweep verifies the symmetric contract, finite bounds and
// common station coincidence for varied chords/angles and source offsets.
let checked=0;
for(const angle of [-.3,-.15,0,.15,.3])for(const offset of [0,4,12,24,31])for(const span of [5,15,30]){
 const u:StationChord={a:{x:offset,z:8},ux:-Math.cos(angle),uz:-Math.sin(angle),len:span,station:300};
 const w:StationWindow=[300,300+span],v:StationWindow=[100,130];
 const pair=intersectReciprocalStations(ac,v,u,w),rev=intersectReciprocalStations(u,w,ac,v);
 assert.equal(Boolean(pair),Boolean(rev));checked++;
 if(!pair||!rev)continue;
 for(const [window,input] of [[pair[0],v],[pair[1],w]]){
  assert.ok(window[0]>=input[0]&&window[1]<=input[1]&&window[1]-window[0]>=.05);
 }
 for(let i=0;i<2;i++){near(pair[0][i],rev[1][i]);near(pair[1][i],rev[0][i]);}
 const ax=1-u.ux,az=-u.uz;
 const station=(c:StationChord,s:number)=>(c.a.x+c.ux*(s-c.station))*ax+(c.a.z+c.uz*(s-c.station))*az;
 const p=pair[0].map(s=>station(ac,s)).sort((a,b)=>a-b),q=pair[1].map(s=>station(u,s)).sort((a,b)=>a-b);
 near(p[0],q[0]);near(p[1],q[1]);
}
assert.equal(checked,75);
console.log('Shared source station intervals: 51.966% / 76.682%; 75 deterministic symmetry/bounds controls PASS');
assert.equal(JSON.stringify([a,b]),before);
console.log('Common station reciprocity: independently sufficient windows with insufficient mutual coverage rejected; parallel/order/reversal/source controls PASS');
