/**
 * File: tests/async-terrain-chunk-frontier.ts — independent authenticated batch locality regression.
 * L2/L3 research tests; owns deterministic byte fixtures, independent scalar/analytic
 * controls, read counts, split Float32, corruption, cancellation and dependency order checks.
 * Depends on asyncMaskedRegionalHeightfield.ts, maskedRegionalHeightfield.ts,
 * authenticatedTerrainRange.ts, authenticatedTerrainManifest.ts, terrainStreamingBudget.ts,
 * asyncNativeTerrainBatch.ts; consumed by scripts/validateGeometry.mjs.
 * Bytes, native row/col, WGS84 degrees, metres; no external I/O or production assets.
 * Uses real SHA256 admission and one shared budget per reader; all sources closed on exit.
 * Explicit assertions; R65 register, world-reconstruction.md, CHANGELOG.md. Experimental.
 */
import assert from 'node:assert/strict';
import {openAuthenticatedTerrainRange} from '../src/world/authenticatedTerrainRange.ts';
import {sha256Hex} from '../src/world/authenticatedTerrainManifest.ts';
import {openAsyncMaskedRegionalHeightfield} from '../src/world/asyncMaskedRegionalHeightfield.ts';
import {openMaskedRegionalHeightfield,type MaskedHeightfieldMeta} from '../src/world/maskedRegionalHeightfield.ts';
import {createTerrainStreamingBudget} from '../src/world/terrainStreamingBudget.ts';
import {sampleAsyncNativeTerrainBatch} from '../src/world/asyncNativeTerrainBatch.ts';
const chunk=65536,w=257,h=259,tile=128,step=1/1024,north=17,west=-90;
const expected=(r:number,c:number)=>100+r*.5-c*.25;
const empty={readers:0,reservedCacheBytes:0,activeReads:0,reservedReadBytes:0,activeChunks:0,queuedChunks:0,reservedInFlightBytes:0};
const budget=()=>createTerrainStreamingBudget({maxReaders:1,maxCacheBytes:2*chunk,maxActiveReads:8,maxReadBytes:16*chunk,maxActiveChunks:1,maxQueuedChunks:2,maxInFlightBytes:2*chunk});
/** Independent tile iteration and deliberately misaligned payload start. */
const m:MaskedHeightfieldMeta={version:2,width:w,height:h,bounds:[north-(h-1)*step,north,west,west+(w-1)*step],tileCells:tile,encoding:'float32-masked-le',maxErrorM:.01,surfaceKind:'DTM',horizontalCrs:'EPSG:4326',verticalDatum:'EPSG:3855',verticalUnit:'m',verticalUnitEvidence:'band-tag',sourceRegistration:'Area',verticalDatumEvidence:'raster-tag',sourceSha256:'a'.repeat(64),sourceName:'frontier.tif',sourceUri:'fixture:frontier',attribution:'synthetic',productId:'frontier-v1',admission:'research-only'};
let header=new TextEncoder().encode(JSON.stringify(m));
while((8+header.length)%4!==1){header=new TextEncoder().encode(new TextDecoder().decode(header)+' ');}
const bytes=new ArrayBuffer(8+header.length+4*w*h),view=new DataView(bytes);
view.setUint32(0,0x52484532);view.setUint32(4,header.length,true);new Uint8Array(bytes,8,header.length).set(header);
let offset=8+header.length;const split:[number,number][]=[];
for(let y=0;y<h;y+=tile)for(let x=0;x<w;x+=tile)for(let r=y;r<Math.min(y+tile,h);r++)for(let c=x;c<Math.min(x+tile,w);c++){
 if(offset%chunk>chunk-4)split.push([north-r*step,west+c*step]);
 if(r===128&&c===128)view.setUint32(offset,0x7fc00000,true);else view.setFloat32(offset,expected(r,c),true);
 offset+=4;
}
assert.equal(offset,bytes.byteLength);assert.ok(split.length>=4);
const chunks:string[]=[];for(let i=0;i<bytes.byteLength;i+=chunk)chunks.push(await sha256Hex(bytes.slice(i,i+chunk)));
const descriptor=new TextEncoder().encode(JSON.stringify({version:1,size:bytes.byteLength,chunkBytes:chunk,packSha256:await sha256Hex(bytes),chunks})).buffer,hash=await sha256Hex(descriptor);
const sync=openMaskedRegionalHeightfield({size:bytes.byteLength,read:(o,n)=>bytes.slice(o,o+n)});
const queries:[number,number][]=[];
// Alternate distant locations and sample across both tile axes and partial edges.
for(let i=0;i<600;i++){
 const r=(i%4>=2?220:1)+(i%15)*.25,c=(i%2?220:1)+(i%13)*.25;
 queries.push([north-r*step,west+c*step]);
}
for(const r of [0,126.5,127,127.5,128,128.5,255.5,258])for(const c of [0,126.5,127,127.5,128,128.5,255.5,256])queries.push([north-r*step,west+c*step]);
queries.push(...split,[north+.1,west]);
const truth=queries.map(q=>sync.sample(...q));
/** Fresh reader for each benchmark, including initialization I/O. */
async function run(batch:boolean){
 const b=budget();let reads=0;const range=await openAuthenticatedTerrainRange(descriptor,hash,async(o,n)=>{reads++;return bytes.slice(o,o+n);},2,2,b);
 try{
  const terrain=await openAsyncMaskedRegionalHeightfield(range),values=[];
  if(batch)values.push(...await terrain.sampleBatch(queries));else for(const q of queries)values.push(await terrain.sample(...q));
  assert.deepEqual(values,truth);const count=reads;
  if(batch){assert.deepEqual(await terrain.sampleBatch([...queries].reverse()),[...truth].reverse());assert.deepEqual(await terrain.sampleBatch(new Array(8192).fill(queries[0])),new Array(8192).fill(truth[0]));}
  assert.ok(range.stats().cachedBytes<=2*chunk);return count;
 }finally{range.close();assert.deepEqual(b.stats(),empty);}
}
const scalarReads=await run(false),batchReads=await run(true);assert.ok(batchReads<scalarReads/10,JSON.stringify({scalarReads,batchReads}));
// Each query must short-circuit before decoding a later corrupt or missing corner.
let calls=0;const missing=await sampleAsyncNativeTerrainBatch(1,[{index:0,native:[.5,.5]}],(r,c)=>r*2+c,async(r,c)=>{calls++;assert.deepEqual([r,c],[0,0]);return null;},()=>{});
assert.deepEqual(missing,[null]);assert.equal(calls,1);
// The helper must preserve dependency order even if later corners have lower chunk keys.
const order:string[]=[];const exact=await sampleAsyncNativeTerrainBatch(1,[{index:0,native:[.5,.5]}],(r,c)=>4-r*2-c,async(r,c)=>{order.push(`${r}:${c}`);return r*2+c;},()=>{});
assert.deepEqual(order,['0:0','0:1','1:0','1:1']);assert.deepEqual(exact,[1.5]);
await assert.rejects(sampleAsyncNativeTerrainBatch(1,[{index:1,native:[0,0]}],()=>0,async()=>0,()=>{}),RangeError);
await assert.rejects(sampleAsyncNativeTerrainBatch(1,[{index:0,native:[0,0]}],()=>NaN,async()=>0,()=>{}),RangeError);
// A real authenticated corrupt chunk must reject the batch; a subsequent retry succeeds.
const b=budget();let corrupt=true,abort:AbortController|undefined;const source=await openAuthenticatedTerrainRange(descriptor,hash,async(o,n)=>{
 const v=bytes.slice(o,o+n);if(o>0&&corrupt)new Uint8Array(v)[0]^=1;if(o>0&&abort)abort.abort();return v;
},2,2,b);
try{
 const terrain=await openAsyncMaskedRegionalHeightfield(source),q=[north-250*step,west+250*step] as const;
 await assert.rejects(terrain.sampleBatch([q]),/checksum/);corrupt=false;abort=new AbortController();
 await assert.rejects(terrain.sampleBatch([q],abort.signal),{name:'AbortError'});abort=undefined;
 for(let i=0;i<100&&source.stats().pendingChunks;i++)await new Promise<void>(r=>setTimeout(r,1));
 assert.deepEqual(await terrain.sampleBatch([q]),[expected(250,250)]);
}finally{source.close();assert.deepEqual(b.stats(),empty);}
console.log('ASYNC_TERRAIN_CHUNK_FRONTIER_PASS',JSON.stringify({queries:queries.length,splitNodes:split.length,scalarReads,batchReads,reverseParity:queries.length,maxBatch:8192,dependencyOrder:true,corruptionCancellationRetry:true,sharedBudgetDrain:true}));
