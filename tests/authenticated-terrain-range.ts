/**
 * File: tests/authenticated-terrain-range.ts — authenticated byte ranges and async RHE2.
 * L2/L3 independent synthetic fixture; depends on node:assert/strict, Web Crypto,
 * authenticatedTerrainRange.ts, authenticatedTerrainManifest.ts, asyncMaskedRegionalHeightfield.ts,
 * maskedRegionalHeightfield.ts; consumed by scripts/validateGeometry.mjs.
 * Bytes, WGS84 degrees, source-datum metres. Controls deterministic transport, integrity,
 * dedup, waiter cancellation, saturation, eviction, partial final chunks and native parity.
 * No network, production assets, GPU or physical accuracy claims. R59 register, CHANGELOG.md.
 * Experimental regression; actual regional replay is separate.
 */
import assert from 'node:assert/strict';
import {openAuthenticatedTerrainRange,type TerrainRangeTransport} from '../src/world/authenticatedTerrainRange.ts';
import {sha256Hex} from '../src/world/authenticatedTerrainManifest.ts';
import {openAsyncMaskedRegionalHeightfield} from '../src/world/asyncMaskedRegionalHeightfield.ts';
import {openMaskedRegionalHeightfield,type MaskedHeightfieldMeta} from '../src/world/maskedRegionalHeightfield.ts';
const chunk=65536;
// Independent descriptor generator hashes each exact immutable chunk.
async function descriptor(bytes:ArrayBuffer){
 const chunks:string[]=[];
 for(let i=0;i<bytes.byteLength;i+=chunk)chunks.push(await sha256Hex(bytes.slice(i,i+chunk)));
 const data=new TextEncoder().encode(JSON.stringify({version:1,size:bytes.byteLength,chunkBytes:chunk,packSha256:await sha256Hex(bytes),chunks})).buffer;
 return {data,hash:await sha256Hex(data)};
}
const bytes=Uint8Array.from({length:3*chunk+17},(_,i)=>(i*23+Math.floor(i/chunk))%256).buffer;
const d=await descriptor(bytes);let calls=0;
const transport:TerrainRangeTransport=async(o,n)=>{calls++;return bytes.slice(o,o+n);};
const source=await openAuthenticatedTerrainRange(d.data,d.hash,transport,2,2);
// Concurrent overlapping reads share one verified chunk; callers cannot mutate cache.
const outputs=await Promise.all(Array.from({length:20},()=>source.read(10,100)));
assert.equal(calls,1);for(const b of outputs)assert.deepEqual(b,bytes.slice(10,110));
new Uint8Array(outputs[0]).fill(0);assert.deepEqual(await source.read(10,100),bytes.slice(10,110));assert.equal(calls,1);
assert.deepEqual(await source.read(chunk-3,chunk+11),bytes.slice(chunk-3,2*chunk+8));
assert.equal(source.stats().cachedBytes,2*chunk);assert.equal(calls,3);
assert.deepEqual(await source.read(3*chunk,17),bytes.slice(3*chunk));assert.equal(source.stats().cachedBytes,chunk+17);
await source.read(0,1);assert.equal(calls,5);assert.ok(source.stats().cachedBytes<=2*chunk);
// Admission and corruption are explicit errors, never returned as zero or missing bytes.
await assert.rejects(openAuthenticatedTerrainRange(d.data,'0'.repeat(64),transport),/checksum/);
const badManifest=new TextEncoder().encode(JSON.stringify({version:1,size:chunk,chunkBytes:chunk,packSha256:'0'.repeat(64),chunks:[]})).buffer;
await assert.rejects(openAuthenticatedTerrainRange(badManifest,await sha256Hex(badManifest),transport),/unsupported/);
let bad=true;
const corrupted=await openAuthenticatedTerrainRange(d.data,d.hash,async(o,n)=>{const b=bytes.slice(o,o+n);if(bad)new Uint8Array(b)[0]^=1;return b;});
await assert.rejects(corrupted.read(0,1),/checksum/);assert.equal(corrupted.stats().cachedChunks,0);assert.equal(corrupted.stats().pendingChunks,0);
bad=false;assert.deepEqual(await corrupted.read(0,1),bytes.slice(0,1));
const short=await openAuthenticatedTerrainRange(d.data,d.hash,async(o,n)=>bytes.slice(o,o+n-1));
await assert.rejects(short.read(0,1),/short/);
for(const [o,n] of [[-1,1],[0,0],[bytes.byteLength,1],[NaN,1],[0,4*1024*1024+1]])await assert.rejects(source.read(o,n),RangeError);
// Controlled pending transport: cancellation must not poison a shared read, and
// repeated cancelled callers must not accumulate callbacks on a stuck transport.
let release!:()=>void,heldCalls=0,closedSignal:AbortSignal|undefined;
const held=await openAuthenticatedTerrainRange(d.data,d.hash,async(o,n,s)=>{heldCalls++;closedSignal=s;await new Promise<void>(r=>{release=r;});return bytes.slice(o,o+n);},1,1);
const keep=held.read(0,2);await Promise.resolve();assert.equal(heldCalls,1);
for(let i=0;i<64;i++){
 const controller=new AbortController(),p=held.read(1,2,controller.signal);controller.abort();await assert.rejects(p,{name:'AbortError'});
 assert.equal(held.stats().waitingReaders,1);assert.equal(held.stats().activeReads,1);
}
await assert.rejects(held.read(chunk,1),/pending chunk budget/);assert.equal(held.stats().pendingChunks,1);
const extra=Array.from({length:31},()=>held.read(0,1));
await assert.rejects(held.read(0,1),/active read budget/);assert.equal(held.stats().waitingReaders,32);
release();assert.deepEqual(await keep,bytes.slice(0,2));await Promise.all(extra);assert.equal(heldCalls,1);
const heldAgain=held.read(chunk,1);await Promise.resolve();held.close();await assert.rejects(heldAgain,{name:'AbortError'});
assert.equal(closedSignal?.aborted,true);assert.equal(held.stats().cachedChunks,0);assert.equal(held.stats().waitingReaders,0);
release();await new Promise(r=>setImmediate(r));assert.equal(held.stats().pendingChunks,0);assert.equal(held.stats().cachedChunks,0);
await assert.rejects(held.read(0,1),{name:'AbortError'});
// R60: a cancelled sole reader must stop a cooperative transport; never hold the budget forever.
let abandonedSignal:AbortSignal|undefined,orphanCalls=0;
const orphan=await openAuthenticatedTerrainRange(d.data,d.hash,async(o,n,s)=>{
 orphanCalls++;if(o!==0)return bytes.slice(o,o+n);abandonedSignal=s;
 return new Promise<ArrayBuffer>((_,reject)=>s.addEventListener('abort',()=>reject(s.reason),{once:true}));
},1,1);
const sole=new AbortController(),soleRead=orphan.read(0,1,sole.signal);await Promise.resolve();sole.abort();
await assert.rejects(soleRead,{name:'AbortError'});assert.equal(abandonedSignal?.aborted,true);
await new Promise(r=>setImmediate(r));assert.equal(orphan.stats().pendingChunks,0);
assert.deepEqual(await orphan.read(chunk,1),bytes.slice(chunk,chunk+1));assert.equal(orphanCalls,2);orphan.close();
// Abandonment before the transport microtask starts must not start any transport.
let neverCalls=0;const never=await openAuthenticatedTerrainRange(d.data,d.hash,async(o,n)=>{neverCalls++;return bytes.slice(o,o+n);});
const early=new AbortController(),earlyRead=never.read(0,1,early.signal);early.abort();await assert.rejects(earlyRead,{name:'AbortError'});
await new Promise(r=>setImmediate(r));assert.equal(neverCalls,0);assert.equal(never.stats().pendingChunks,0);never.close();
console.log('R60_ORPHAN_TRANSPORT_PASS');
// Native RHE2 fixture is encoded independently in tile order with partial tile edges.
const width=193,height=97,tileCells=32;
const meta:MaskedHeightfieldMeta={version:2,width,height,tileCells,bounds:[-1,1,20,22],encoding:'float32-masked-le',maxErrorM:.001,surfaceKind:'DTM',horizontalCrs:'EPSG:4326',verticalDatum:'EPSG:3855',verticalUnit:'m',verticalUnitEvidence:'band-tag',sourceRegistration:'Point',verticalDatumEvidence:'raster-tag',sourceSha256:'a'.repeat(64),sourceName:'synthetic',sourceUri:'fixture',attribution:'fixture',productId:'test',admission:'research-only'};
const header=new TextEncoder().encode(JSON.stringify(meta)),pack=new ArrayBuffer(8+header.length+4*width*height),v=new DataView(pack);
v.setUint32(0,0x52484532);v.setUint32(4,header.length,true);new Uint8Array(pack,8,header.length).set(header);
let offset=8+header.length;
for(let y=0;y<height;y+=tileCells)for(let x=0;x<width;x+=tileCells)for(let r=y;r<Math.min(y+tileCells,height);r++)for(let c=x;c<Math.min(x+tileCells,width);c++){
 if(r===32&&c===32)v.setUint32(offset,0x7fc00000,true);else v.setFloat32(offset,r*10+c-100,true);offset+=4;
}
const pd=await descriptor(pack),verified=await openAuthenticatedTerrainRange(pd.data,pd.hash,async(o,n)=>pack.slice(o,o+n),2,2);
const asyncReader=await openAsyncMaskedRegionalHeightfield(verified),sync=openMaskedRegionalHeightfield({size:pack.byteLength,read:(o,n)=>pack.slice(o,o+n)});
await assert.rejects(openAsyncMaskedRegionalHeightfield({...verified}),/authenticated range required/);
let parity=0,missing=0;
for(let r=0;r<=height-1;r+=.75)for(let c=0;c<=width-1;c+=3.25){
 const lat=1-2*r/(height-1),lon=20+2*c/(width-1);const expected=sync.sample(lat,lon),actual=await asyncReader.sample(lat,lon);
 assert.equal(actual,expected);parity++;if(actual===null)missing++;
}
assert.equal(await asyncReader.node(32,32),null);assert.equal(await asyncReader.node(32,31),sync.node(32,31));
assert.equal(await asyncReader.sample(-2,20),null);await assert.rejects(asyncReader.sample(NaN,20),RangeError);
// A batch uses the shared locality plan and returns original caller order.
const queryList=Array.from({length:400},(_,i)=>[1-2*(i%height)/(height-1),20+2*((i*17)%width)/(width-1)] as const);
assert.deepEqual(await asyncReader.sampleBatch(queryList),queryList.map(q=>sync.sample(...q)));
assert.deepEqual(await asyncReader.sampleBatch([...queryList].reverse()),queryList.map(q=>sync.sample(...q)).reverse());
await assert.rejects(asyncReader.sampleBatch([[NaN,20]]),RangeError);
await assert.rejects(asyncReader.sampleBatch(new Array(8193).fill([0,20])),RangeError);
const batchController=new AbortController(),cancelledBatch=asyncReader.sampleBatch(queryList,batchController.signal);
await assert.rejects(asyncReader.sampleBatch(queryList),/active batch budget/);batchController.abort();
await assert.rejects(cancelledBatch,{name:'AbortError'});
assert.deepEqual(await asyncReader.sampleBatch([]),[]);
verified.close();await assert.rejects(asyncReader.sample(0,21),{name:'AbortError'});
source.close();corrupted.close();short.close();
console.log('AUTHENTICATED_TERRAIN_RANGE_PASS',JSON.stringify({concurrentReaders:20,cancelledWaiters:64,activeReadLimit:32,batchQueries:800,parity,missing,transportCalls:calls,cacheBudgetBytes:2*chunk}));
