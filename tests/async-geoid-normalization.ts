/**
 * File: tests/async-geoid-normalization.ts — authenticated GTX/GUG1 and async height regression.
 * Depends on node:assert, authenticatedTerrainRange.ts, authenticatedTerrainManifest.ts,
 * geoidUndulationGrid.ts, asyncGeoidUndulationGrid.ts, asyncEllipsoidalTerrainSampler.ts.
 * Consumer scripts/validateGeometry.mjs. Independently encoded synthetic grids, metres/degrees.
 * Owns no production data, transport deployment or physical accuracy claims. Deterministic.
 * Covers batch locality, bounded cancellation and exact scalar parity, pole/seam, sentinel, corrupt data, admission, cancellation and null coverage.
 * R60–R63 register, geodesy-physics.md, world-reconstruction.md. Experimental research regression.
 */
import assert from 'node:assert/strict';
import {openAuthenticatedTerrainRange} from '../src/world/authenticatedTerrainRange.ts';
import {sha256Hex} from '../src/world/authenticatedTerrainManifest.ts';
import {openGeoidUndulationGrid,type GeoidGridReview} from '../src/world/geoidUndulationGrid.ts';
import {openAsyncGeoidUndulationGrid} from '../src/world/asyncGeoidUndulationGrid.ts';
import {createAsyncEllipsoidalTerrainSampler} from '../src/world/asyncEllipsoidalTerrainSampler.ts';
const chunk=65536,rows=181,cols=360;
// Independent native grid fixtures include two origins, both encodings and a real sentinel collision.
function fixture(complete:boolean,west:number){
 const h=complete?44:40,o=complete?4:0,b=new ArrayBuffer(h+4*rows*cols),v=new DataView(b);
 if(complete)v.setUint32(0,0x47554731);
 v.setFloat64(o,-90);v.setFloat64(o+8,west);v.setFloat64(o+16,1);v.setFloat64(o+24,1);v.setInt32(o+32,rows);v.setInt32(o+36,cols);
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)v.setFloat32(h+4*(r*cols+c),r===0?-20:r===rows-1?30:complete&&r===90&&c===10?Math.fround(-88.8888):r/4+c/10);
 return b;
}
async function admit(b:ArrayBuffer){
 const hashes:string[]=[];for(let i=0;i<b.byteLength;i+=chunk)hashes.push(await sha256Hex(b.slice(i,i+chunk)));
 const packSha256=await sha256Hex(b),manifest=new TextEncoder().encode(JSON.stringify({version:1,size:b.byteLength,chunkBytes:chunk,packSha256,chunks:hashes})).buffer;
 let reads=0;const source=await openAuthenticatedTerrainRange(manifest,await sha256Hex(manifest),async(o,n)=>{reads++;return b.slice(o,o+n);},2,2);
 const review:GeoidGridReview={verticalDatum:'EPSG:3855',horizontalCrs:'EPSG:4326',unit:'m',direction:'ellipsoid-minus-geoid',gridSha256:packSha256,sourceSha256:'a'.repeat(64),sourceUri:'fixture',attribution:'fixture'};
 return {source,review,reads:()=>reads};
}
let parity=0,normalized=0,negative=0;
const meta={horizontalCrs:'EPSG:4326',verticalDatum:'EPSG:3855',verticalUnit:'m',surfaceKind:'DTM',admission:'research-only'} as const;
for(const [complete,west] of [[false,-180],[true,0]] as const){
 const b=fixture(complete,west),{source,review,reads}=await admit(b),sync=await openGeoidUndulationGrid(b,review),grid=await openAsyncGeoidUndulationGrid(source,review);
 assert.equal(reads(),2); // first and final chunks contain complete polar rows
 const terrain=createAsyncEllipsoidalTerrainSampler({meta,sample:async()=>42},grid);
 for(let lat=-90;lat<=90;lat+=3)for(let lon=-180;lon<=180;lon+=7.25){
  const expected=sync.sample(lat,lon);assert.equal(await grid.sample(lat,lon),expected);parity++;
  assert.equal(await terrain.sample(lat,lon),42+expected);normalized++;
 }
 for(const lat of [-90,-89.999,0,89.999,90])assert.equal(await grid.sample(lat,-180),await grid.sample(lat,180));
 if(complete)assert.equal(await grid.sample(0,10),Math.fround(-88.8888));
 const before=reads();assert.equal(await createAsyncEllipsoidalTerrainSampler({meta,sample:async()=>null},grid).sample(0,10),null);assert.equal(reads(),before);
 const cancelled=new AbortController();cancelled.abort();await assert.rejects(grid.sample(0,0,cancelled.signal),{name:'AbortError'});negative++;
 await assert.rejects(grid.sample(NaN,0),/invalid geographic query/);negative++;
 await assert.rejects(openAsyncGeoidUndulationGrid(source,{...review,gridSha256:'0'.repeat(64)}),/matching authenticated pack/);negative++;
 await assert.rejects(openAsyncGeoidUndulationGrid({...source},review),/matching authenticated pack/);negative++;
 assert.throws(()=>createAsyncEllipsoidalTerrainSampler({meta:{...meta,verticalDatum:'EPSG:5773'},sample:async()=>0},grid),/matching reviewed geoid/);negative++;
 assert.throws(()=>createAsyncEllipsoidalTerrainSampler({meta,sample:async()=>0},{...grid}),/matching reviewed geoid/);negative++;
 assert.throws(()=>createAsyncEllipsoidalTerrainSampler({meta:{...meta,verticalDatum:'EPSG:4979'},sample:async()=>0},grid),/twice/);negative++;
 await assert.rejects(createAsyncEllipsoidalTerrainSampler({meta,sample:async()=>Infinity},grid).sample(0,0),/nonfinite source/);negative++;
 source.close();await assert.rejects(grid.sample(0,0),{name:'AbortError'});negative++;
}
// Authenticated but semantically invalid source bytes must not become a valid queried value.
for(const [row,col,value] of [[0,1,7],[90,10,NaN],[90,10,Math.fround(-88.8888)]] as const){
 const b=fixture(false,-180);new DataView(b).setFloat32(40+4*(row*cols+col),value);
 const {source,review}=await admit(b);
 if(row===0)await assert.rejects(openAsyncGeoidUndulationGrid(source,review),/longitude-dependent pole/);
 else{const g=await openAsyncGeoidUndulationGrid(source,review);await assert.rejects(g.sample(0,-170),/invalid undulation/);}
 source.close();negative++;
}
console.log('ASYNC_GEOID_NORMALIZATION_PASS',JSON.stringify({parity,normalized,negative,fixtures:2,cacheBudgetBytes:2*chunk}));

// Alternating widely separated latitude bands creates repeatable authenticated cache churn.
const batchBytes=fixture(true,0),scalarFixture=await admit(batchBytes),batchFixture=await admit(batchBytes);
const scalarGrid=await openAsyncGeoidUndulationGrid(scalarFixture.source,scalarFixture.review),batchGrid=await openAsyncGeoidUndulationGrid(batchFixture.source,batchFixture.review);
const batchQueries=Array.from({length:600},(_,i)=>[[-80,-25,25,80][i%4]+(i%7)*0.01,(i*13)%360-180] as const);
const expected:number[]=[];for(const [lat,lon] of batchQueries)expected.push(await scalarGrid.sample(lat,lon));
const scalarReads=scalarFixture.reads(),batchBefore=batchFixture.reads();
assert.deepEqual(await batchGrid.sampleBatch(batchQueries),expected);const batchReads=batchFixture.reads()-batchBefore;
assert.ok(batchReads<scalarReads-2,`Expected locality benefit: ${batchReads} vs ${scalarReads-2}`);
assert.deepEqual(await batchGrid.sampleBatch([...batchQueries].reverse()),[...expected].reverse());
const beforeInvalid=batchFixture.reads();await assert.rejects(batchGrid.sampleBatch([[0,0],[NaN,1]]),/invalid batch query/);
await assert.rejects(batchGrid.sampleBatch(Array.from({length:8193},()=>[0,0] as const)),/oversized/);assert.equal(batchFixture.reads(),beforeInvalid);
// Snapshot accessor-backed coordinates once before asynchronous reads.
let latReads=0;const query=[0,10];Object.defineProperty(query,0,{get:()=>latReads++===0?0:NaN});
assert.deepEqual(await batchGrid.sampleBatch([query as [number,number]]),[await batchGrid.sample(0,10)]);assert.equal(latReads,1);
const abortBatch=new AbortController();const pendingBatch=batchGrid.sampleBatch(batchQueries,abortBatch.signal);
await assert.rejects(batchGrid.sampleBatch([[0,0]]),/active batch/);abortBatch.abort();await assert.rejects(pendingBatch,{name:'AbortError'});
assert.deepEqual(await batchGrid.sampleBatch([]),[]);
assert.equal((await batchGrid.sampleBatch(Array.from({length:8192},()=>[0,10] as const))).length,8192);
// Batch normalization uses the admitted source's batch method, skips nulls and restores original order.
let batchCalls=0,scalarCalls=0;
const heightSource={meta,sample:async()=>{scalarCalls++;return 42;},sampleBatch:async(q:readonly (readonly [number,number])[])=>{batchCalls++;return q.map(([lat])=>lat===-25?null:42);}};
const normalizedBatch=createAsyncEllipsoidalTerrainSampler(heightSource,batchGrid);
const normalizedQueries=[[0,10],[-25,0],[91,0],[80,-180],[80,180]] as const;
const normalizedExpected=[42+await batchGrid.sample(0,10),null,null,42+await batchGrid.sample(80,-180),42+await batchGrid.sample(80,180)];
assert.deepEqual(await normalizedBatch.sampleBatch(normalizedQueries),normalizedExpected);assert.equal(batchCalls,1);assert.equal(scalarCalls,0);
const scalarOnly=createAsyncEllipsoidalTerrainSampler({meta,sample:async()=>42},batchGrid);
assert.deepEqual(await scalarOnly.sampleBatch([[0,10],[91,0]]),[normalizedExpected[0],null]);
const nullBefore=batchFixture.reads();assert.deepEqual(await createAsyncEllipsoidalTerrainSampler({meta,sample:async()=>null},batchGrid).sampleBatch([[0,0],[20,20]]),[null,null]);assert.equal(batchFixture.reads(),nullBefore);
await assert.rejects(createAsyncEllipsoidalTerrainSampler({...heightSource,sampleBatch:async()=>[]},batchGrid).sampleBatch([[0,0]]),/invalid source batch result/);
await assert.rejects(createAsyncEllipsoidalTerrainSampler({...heightSource,sampleBatch:async()=>[Infinity]},batchGrid).sampleBatch([[0,0]]),/nonfinite source/);
scalarFixture.source.close();batchFixture.source.close();
console.log('R63_GEOID_BATCH_PASS',JSON.stringify({queries:batchQueries.length,reverse:batchQueries.length,scalarPayloadReads:scalarReads-2,batchPayloadReads:batchReads,maxBatch:8192,normalizationControls:9}));
