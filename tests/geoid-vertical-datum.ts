/**
 * File: tests/geoid-vertical-datum.ts — reviewed geoid and height normalization regression.
 * L2 research fixture; depends on node:assert, Web Crypto, ../src/world/geoidUndulationGrid.ts,
 * ellipsoidalTerrainSampler.ts and ../src/geodesy/wgs84.ts. Consumer scripts/validateGeometry.mjs.
 * Builds independent synthetic GTX bytes (not a real model), signed heights, polar and periodic
 * interpolation references; checks hash, immutability, missing-data and datum rejection.
 * WGS84 degrees, metres. Deterministic assertions; no fetch/production assets or survey claims.
 * Knowledge world-reconstruction.md, geodesy-physics.md, R56 register, CHANGELOG.md.
 * R58: GUG1 distinguishes a valid numeric collision from legacy GTX NoData.
 * R57: verify exact review snapshot, accessor-backed datum and metadata isolation.
 * Status: experimental offline regression; real EGM96 PROJ replay is separate evidence.
 */
import assert from 'node:assert/strict';
import {openGeoidUndulationGrid,type GeoidGridReview} from '../src/world/geoidUndulationGrid.ts';
import {createEllipsoidalTerrainSampler,type TerrainVerticalSource} from '../src/world/ellipsoidalTerrainSampler.ts';
import {geodeticToEcef,ecefToGeodetic} from '../src/geodesy/wgs84.ts';

// The fixture is an arbitrary signed periodic surface, not EGM96/2008 model data.
const gridValues=[[-12,-12,-12,-12],[1,2,-3,4],[8,8,8,8]];
const fixture=(west=-180):ArrayBuffer=>{
 const buffer=new ArrayBuffer(40+3*4*4),v=new DataView(buffer);
 v.setFloat64(0,-90);v.setFloat64(8,west);v.setFloat64(16,90);v.setFloat64(24,90);v.setInt32(32,3);v.setInt32(36,4);
 for(let r=0;r<3;r++)for(let c=0;c<4;c++)v.setFloat32(40+4*(r*4+c),gridValues[r][c]);
 return buffer;
};
const review=async(b:ArrayBuffer,datum:GeoidGridReview['verticalDatum']='EPSG:5773'):Promise<GeoidGridReview>=>{
 const sha=Buffer.from(await crypto.subtle.digest('SHA-256',b)).toString('hex');
 return {verticalDatum:datum,horizontalCrs:'EPSG:4326',unit:'m',direction:'ellipsoid-minus-geoid',gridSha256:sha,sourceSha256:sha,sourceUri:'fixture:synthetic-geoid',attribution:'Synthetic test, not a geoid model'};
};
const source:TerrainVerticalSource={horizontalCrs:'EPSG:4326',verticalDatum:'EPSG:5773',verticalUnit:'m',surfaceKind:'DTM',admission:'research-only'};
let queries=0,normalized=0,negative=0;
for(const west of [-180,0]){
 const b=fixture(west),r=await review(b),g=await openGeoidUndulationGrid(b,r);
 // Mutating original bytes and the caller's descriptor must not alter admitted state.
 new DataView(b).setFloat32(40,-999);
 (r as {sourceUri:string}).sourceUri='mutated';
 assert.equal(g.review.sourceUri,'fixture:synthetic-geoid');
 // Independent weighted sum uses longitude periodicity and explicit native node coordinates.
 for(let i=0;i<=24;i++)for(let j=0;j<=48;j++){
  const lat=-90+180*i/24,lon=-180+360*j/48;
  const u=(lon-west+360)%360/90,v=(lat+90)/90,c=Math.floor(u),row=Math.floor(v),fx=u-c,fy=v-row;
  let expected=0;
  for(const [y,x,w] of [[row,c,(1-fx)*(1-fy)],[row,(c+1)%4,fx*(1-fy)],[row+1,c,(1-fx)*fy],[row+1,(c+1)%4,fx*fy]])if(w>0)expected+=w*gridValues[y][x];
  const N=g.sample(lat,lon);assert.ok(Math.abs(N-expected)<1e-12);queries++;
  for(const H of [-20,0,100]){
   const a=createEllipsoidalTerrainSampler({meta:source,sample:()=>H},g),h=a.sample(lat,lon);
   assert.ok(h!==null&&Math.abs(h-(H+expected))<1e-12);assert.equal(a.verticalDatum,'EPSG:4979');
   // ECEF receives ellipsoid height exactly once, with no change to lat/lon.
   const e=geodeticToEcef(lat,lon,h!);const result=ecefToGeodetic(e.x,e.y,e.z);
   assert.ok(Math.abs(result.altMeters-h!)<1e-6);normalized++;
  }
 }
 assert.equal(g.sample(0,-180),g.sample(0,180));
 assert.equal(g.sample(-90,-180),-12);assert.equal(g.sample(90,180),8);
 for(const q of [[NaN,0],[0,Infinity],[91,0],[0,-181]]){assert.throws(()=>g.sample(q[0],q[1]),RangeError);negative++;}
}
const b=fixture(),r=await review(b),g=await openGeoidUndulationGrid(b,r);
// Genuine terrain holes must never become a geoid elevation, even at zero height.
const missing=createEllipsoidalTerrainSampler({meta:source,sample:()=>null},g);assert.equal(missing.sample(0,0),null);
assert.equal(createEllipsoidalTerrainSampler({...source,verticalDatum:'EPSG:4979',sample:()=>0}).sample(0,0),0);
assert.equal(createEllipsoidalTerrainSampler({meta:source,sample:()=>0},g).sample(0,0),-3);
const egm2008=await openGeoidUndulationGrid(b,await review(b,'EPSG:3855'));
assert.equal(createEllipsoidalTerrainSampler({...source,verticalDatum:'EPSG:3855',sample:()=>1},egm2008).sample(0,0),-2);
// Invalid datum/units/kind, model mismatch, double conversion and nonfinite heights.
for(const call of [
 ()=>createEllipsoidalTerrainSampler({meta:source,sample:()=>0}),
 ()=>createEllipsoidalTerrainSampler({meta:source,sample:()=>0},{...g}),
 ()=>createEllipsoidalTerrainSampler({...source,verticalDatum:'EPSG:3855',sample:()=>0},g),
 ()=>createEllipsoidalTerrainSampler({...source,verticalDatum:'EPSG:4979',sample:()=>0},g),
 ()=>createEllipsoidalTerrainSampler({...source,verticalDatum:'unknown',sample:()=>0},g),
 ()=>createEllipsoidalTerrainSampler({...source,verticalUnit:undefined,sample:()=>0},g),
 ()=>createEllipsoidalTerrainSampler({...source,horizontalCrs:'EPSG:3857',sample:()=>0},g),
 ()=>createEllipsoidalTerrainSampler({...source,surfaceKind:'bathymetry',sample:()=>0},g),
 ()=>createEllipsoidalTerrainSampler({meta:source,sample:()=>NaN},g).sample(0,0),
 ()=>createEllipsoidalTerrainSampler({meta:source,sample:()=>0},g).sample(NaN,0),
]){assert.throws(call,RangeError);negative++;}
// Corrupt byte sequences are hashed correctly here to isolate structural validation.
for(const edit of [
 (v:DataView)=>v.setFloat64(0,-89),
 (v:DataView)=>v.setFloat64(8,1),
 (v:DataView)=>v.setFloat64(24,45),
 (v:DataView)=>v.setInt32(36,0),
 (v:DataView)=>v.setFloat32(40,NaN),
 (v:DataView)=>v.setFloat32(40,Infinity),
 (v:DataView)=>v.setFloat32(40,-88.8888),
 (v:DataView)=>v.setFloat32(40,-1001),
 (v:DataView)=>v.setFloat32(44,-11),
]){const bad=fixture();edit(new DataView(bad));const validHash=await review(bad);await assert.rejects(()=>openGeoidUndulationGrid(bad,validHash),RangeError);negative++;}
await assert.rejects(()=>openGeoidUndulationGrid(b,{...r,gridSha256:'0'.repeat(64)}),RangeError);negative++;
await assert.rejects(()=>openGeoidUndulationGrid(b.slice(0,-1),r),RangeError);negative++;
await assert.rejects(()=>openGeoidUndulationGrid(b,{...r,sourceSha256:'invalid'}),RangeError);negative++;
// The metadata actually stored must be exactly the metadata validated.
// An accessor is read only once, not once during admission and again at copy.
let datumReads=0;
const changingReview={...r,get verticalDatum():GeoidGridReview['verticalDatum']{return ++datumReads===1?'EPSG:5773':'EPSG:3855';}};
const stable=await openGeoidUndulationGrid(b,changingReview);
assert.equal(datumReads,1);assert.equal(stable.review.verticalDatum,'EPSG:5773');
assert.throws(()=>createEllipsoidalTerrainSampler({...source,verticalDatum:'EPSG:3855',sample:()=>0},stable),RangeError);negative++;
// Inherited fields are read into the explicit snapshot, not silently discarded.
const inherited=Object.create(r) as GeoidGridReview;
assert.deepEqual((await openGeoidUndulationGrid(b,inherited)).review,r);
// Freeze only the required provenance fields, not unrelated caller state.
const extras={...r,mutableNote:{text:'unreviewed'}};
const clean=await openGeoidUndulationGrid(b,extras);
assert.equal(Object.hasOwn(clean.review,'mutableNote'),false);
// A finite value equal to the legacy GTX sentinel is valid only in the
// separate complete-data encoding; all other structural checks still apply.
const collision=fixture();new DataView(collision).setFloat32(40+4*6,-88.8888);
const collisionReview=await review(collision);
await assert.rejects(()=>openGeoidUndulationGrid(collision,collisionReview),RangeError);negative++;
const complete=new Uint8Array(collision.byteLength+4);complete.set([71,85,71,49]);complete.set(new Uint8Array(collision),4);
const completeGrid=await openGeoidUndulationGrid(complete.buffer,await review(complete.buffer));
assert.equal(completeGrid.sample(0,0),Math.fround(-88.8888));
const invalid=complete.slice();new DataView(invalid.buffer).setFloat32(44+4*6,NaN);
const invalidReview=await review(invalid.buffer);await assert.rejects(()=>openGeoidUndulationGrid(invalid.buffer,invalidReview),RangeError);negative++;

console.log('GEOID_VERTICAL_DATUM_PASS',JSON.stringify({queries,normalized,negative,charts:2,missing:1,identity:1,reviewSnapshotControls:3}));

// R59: admission and retained source metadata must be the same captured values.
let sourceKindReads=0,methodReads=0;
const mutableMeta={...source,verticalDatum:'EPSG:4979',get surfaceKind(){return ++sourceKindReads===1?'DTM' as const:'bathymetry' as const;}};
const captured=createEllipsoidalTerrainSampler({meta:mutableMeta,get sample(){methodReads++;return ()=>42;}});
assert.equal(captured.surfaceKind,'DTM');assert.equal(captured.sample(0,0),42);
assert.equal(sourceKindReads,1);assert.equal(methodReads,1);
console.log('R59_TERRAIN_SOURCE_SNAPSHOT_PASS');
