/**
 * File: tests/terrain-streaming-budget.ts — multi-pack shared resource admission regression.
 * L3 test; depends on terrainStreamingBudget.ts, authenticatedTerrainRange.ts,
 * authenticatedTerrainManifest.ts and httpAuthenticatedTerrainRange.ts. Registered
 * in scripts/validateGeometry.mjs. Owns deterministic synthetic distinct packs,
 * gated transports and loopback HTTP; no production network or permanent asset writes.
 * Units bytes/counts; verifies aggregate bounds, FIFO, cancellation, corruption, drain
 * and cache isolation. Failure assertions are explicit; all readers/server closed.
 * R62–R64 register, architecture.md, CHANGELOG.md; experimental regression.
 */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createTerrainStreamingBudget} from '../src/world/terrainStreamingBudget.ts';
import {openAuthenticatedTerrainRange,openAuthenticatedTerrainRangeWithTransport,type TerrainRangeTransport} from '../src/world/authenticatedTerrainRange.ts';
import {sha256Hex} from '../src/world/authenticatedTerrainManifest.ts';
import {openHttpAuthenticatedTerrainRange,openHttpAuthenticatedTerrainChunks} from '../src/world/httpAuthenticatedTerrainRange.ts';
const chunk=65536;
const defaults={maxReaders:3,maxCacheBytes:chunk*3,maxActiveReads:4,maxReadBytes:chunk*5,maxActiveChunks:1,maxQueuedChunks:2,maxInFlightBytes:chunk*2};
const budget=createTerrainStreamingBudget(defaults);
const empty={readers:0,reservedCacheBytes:0,activeReads:0,reservedReadBytes:0,activeChunks:0,queuedChunks:0,reservedInFlightBytes:0};
const tick=()=>new Promise<void>(r=>setImmediate(r));
// Distinct fixtures prevent accidental cross-pack identity aliasing.
async function pack(seed:number){
 const bytes=Uint8Array.from({length:chunk*2+17},(_,i)=>(i+seed+(i>>16))&255);
 const chunks=[];for(let i=0;i<bytes.length;i+=chunk)chunks.push(await sha256Hex(bytes.slice(i,i+chunk).buffer));
 const data=new TextEncoder().encode(JSON.stringify({version:1,size:bytes.length,chunkBytes:chunk,packSha256:await sha256Hex(bytes.buffer),chunks})).buffer;
 return {bytes,data,hash:await sha256Hex(data)};
}
const packs=await Promise.all([pack(10),pack(20),pack(30)]);
let negative=0;
for(const bad of [{maxReaders:0},{maxCacheBytes:NaN},{maxActiveReads:257},{maxReadBytes:Infinity},{maxActiveChunks:0},{maxQueuedChunks:-1},{maxInFlightBytes:0}]){
 assert.throws(()=>createTerrainStreamingBudget({...defaults,...bad}),RangeError);negative++;
}
const immediate:TerrainRangeTransport=async(o,n)=>packs[0].bytes.slice(o,o+n).buffer;
await assert.rejects(openAuthenticatedTerrainRange(packs[0].data,packs[0].hash,immediate,1,1,{...budget}),/resource budget/);negative++;
// Admission is charged synchronously, before any asynchronous descriptor hashing.
const admission=createTerrainStreamingBudget({...defaults,maxReaders:1});
const pendingAdmission=openAuthenticatedTerrainRange(packs[0].data,packs[0].hash,immediate,1,1,admission);
assert.equal(admission.stats().readers,1);assert.equal(admission.stats().activeReads,1);
assert.equal(admission.stats().reservedReadBytes,packs[0].data.byteLength);
await assert.rejects(openAuthenticatedTerrainRange(packs[1].data,'0'.repeat(64),immediate,1,1,admission),/reader\/cache/);negative++;
const admitted=await pendingAdmission;assert.equal(admission.stats().activeReads,0);admitted.close();assert.deepEqual(admission.stats(),empty);
// Failed checksum, invalid HTTP factory and exhausted descriptor-byte budget release or avoid leases.
await assert.rejects(openAuthenticatedTerrainRange(packs[0].data,'0'.repeat(64),immediate,1,1,admission),/checksum/);negative++;
assert.deepEqual(admission.stats(),empty);
await assert.rejects(openHttpAuthenticatedTerrainRange(packs[0].data,packs[0].hash,'/wrong.bin',{origin:'http://127.0.0.1:1',budget:admission,maxCachedChunks:1}),RangeError);negative++;
assert.deepEqual(admission.stats(),empty);
const admissionBytes=createTerrainStreamingBudget({...defaults,maxReadBytes:packs[0].data.byteLength-1});
await assert.rejects(openAuthenticatedTerrainRange(packs[0].data,packs[0].hash,immediate,1,1,admissionBytes),/active read capacity/);negative++;
assert.deepEqual(admissionBytes.stats(),empty);
// HTTP admission shares the same pre-verification lease, before its transport factory runs.
const pendingHttp=openHttpAuthenticatedTerrainRange(packs[0].data,packs[0].hash,'/narco-world/range.bin',{origin:'http://127.0.0.1:1',budget:admission,maxCachedChunks:1});
assert.equal(admission.stats().readers,1);assert.equal(admission.stats().reservedReadBytes,packs[0].data.byteLength);
await assert.rejects(openHttpAuthenticatedTerrainChunks(packs[1].data,packs[1].hash,{origin:'http://127.0.0.1:1',budget:admission,maxCachedChunks:1}),/reader\/cache/);negative++;
(await pendingHttp).close();assert.deepEqual(admission.stats(),empty);
// R64: a cache-rejected reader must never invoke a caller-owned transport factory.
const noCache=createTerrainStreamingBudget({...defaults,maxCacheBytes:1});let factories=0;
await assert.rejects(openAuthenticatedTerrainRangeWithTransport(packs[0].data,packs[0].hash,()=>{factories++;return immediate;},1,1,noCache),/reader\/cache/);negative++;
assert.equal(factories,0);assert.deepEqual(noCache.stats(),empty);
// A failing factory is charged at invocation, and the lease is rolled back exactly once.
await assert.rejects(openAuthenticatedTerrainRangeWithTransport(packs[0].data,packs[0].hash,()=>{
 factories++;assert.equal(admission.stats().readers,1);assert.equal(admission.stats().reservedCacheBytes,chunk);throw new Error('factory failure');
},1,1,admission),/factory failure/);negative++;
assert.equal(factories,1);assert.deepEqual(admission.stats(),empty);
// Deliberately noncooperative transport verifies active reservation survives abandonment.
const started:string[]=[],finish=new Map<string,()=>void>();
let simultaneous=0,peak=0;
function gated(id:number):TerrainRangeTransport{
 return async(o,n)=>{
  const key=`${id}:${o}`;started.push(key);simultaneous++;peak=Math.max(peak,simultaneous);
  await new Promise<void>(r=>finish.set(key,r));simultaneous--;finish.delete(key);
  return packs[id].bytes.slice(o,o+n).buffer;
 };
}
const readers=await Promise.all(packs.map((p,i)=>openAuthenticatedTerrainRange(p.data,p.hash,gated(i),1,2,budget)));
assert.equal(budget.stats().reservedCacheBytes,chunk*3);
await assert.rejects(openAuthenticatedTerrainRange(packs[0].data,packs[0].hash,immediate,1,1,budget),/reader\/cache/);negative++;
const [a,b,c]=readers;
const controller=new AbortController();
const aa=a.read(0,10,controller.signal),bb=b.read(0,10),cc=c.read(0,10);
await tick();assert.deepEqual(started,['0:0']);assert.equal(budget.stats().activeChunks,1);assert.equal(budget.stats().queuedChunks,2);
assert.equal(budget.stats().reservedReadBytes,3*(chunk+10));assert.equal(budget.stats().reservedInFlightBytes,chunk*2);
await assert.rejects(c.read(chunk,1),/queue exhausted/);negative++;
controller.abort();await assert.rejects(aa,{name:'AbortError'});a.close();
assert.equal(budget.stats().readers,3);assert.equal(budget.stats().activeChunks,1);assert.equal(budget.stats().queuedChunks,2);
finish.get('0:0')!();await tick();assert.deepEqual(started,['0:0','1:0']);assert.equal(a.stats().cachedChunks,0);assert.equal(budget.stats().readers,2);
finish.get('1:0')!();assert.deepEqual(new Uint8Array(await bb),packs[1].bytes.slice(0,10));await tick();assert.deepEqual(started,['0:0','1:0','2:0']);
finish.get('2:0')!();assert.deepEqual(new Uint8Array(await cc),packs[2].bytes.slice(0,10));assert.equal(peak,1);
// Cancellation removes queued jobs immediately, even while another transport is held.
const active=b.read(chunk,1);const cancel=new AbortController(),queued=c.read(chunk,1,cancel.signal);await tick();assert.equal(budget.stats().queuedChunks,1);
cancel.abort();await assert.rejects(queued,{name:'AbortError'});await tick();assert.equal(budget.stats().queuedChunks,0);assert.equal(finish.has(`2:${chunk}`),false);
finish.get(`1:${chunk}`)!();await active;b.close();c.close();await tick();assert.deepEqual(budget.stats(),empty);
// Read byte limit is independent of read count and caches, including short final chunks.
const tight=createTerrainStreamingBudget({...defaults,maxReadBytes:chunk+16,maxActiveReads:1,maxCacheBytes:chunk,maxReaders:1});
const q=await openAuthenticatedTerrainRange(packs[0].data,packs[0].hash,immediate,1,1,tight);
await assert.rejects(q.read(0,17),/active read capacity/);negative++;
const good=q.read(0,16);await assert.rejects(q.read(0,1),/active read capacity/);negative++;
assert.deepEqual(new Uint8Array(await good),packs[0].bytes.slice(0,16));assert.equal(tight.stats().reservedReadBytes,0);q.close();assert.deepEqual(tight.stats(),empty);
// Independently constrain cache capacity, active read count, and in-flight bytes.
// These fixtures avoid a false pass caused by a stricter simultaneous-count limit.
const cacheOnly=createTerrainStreamingBudget({...defaults,maxReaders:3,maxCacheBytes:chunk});
const cacheLease=await openAuthenticatedTerrainRange(packs[0].data,packs[0].hash,immediate,1,1,cacheOnly);
await assert.rejects(openAuthenticatedTerrainRange(packs[1].data,packs[1].hash,gated(1),1,1,cacheOnly),/reader\/cache/);negative++;
assert.equal(cacheOnly.stats().readers,1);cacheLease.close();assert.deepEqual(cacheOnly.stats(),empty);
const byteOnly=createTerrainStreamingBudget({...defaults,maxActiveChunks:3,maxInFlightBytes:chunk*2,maxActiveReads:5});
const ba=await openAuthenticatedTerrainRange(packs[0].data,packs[0].hash,gated(0),1,2,byteOnly);
const bc=await openAuthenticatedTerrainRange(packs[2].data,packs[2].hash,gated(2),1,2,byteOnly);
const first=ba.read(0,1),second=bc.read(0,1);await tick();
assert.equal(byteOnly.stats().activeChunks,1);assert.equal(byteOnly.stats().queuedChunks,1);
assert.equal(byteOnly.stats().reservedInFlightBytes,2*chunk);
// Closing a queued reader removes its job and eventually releases its cache lease.
bc.close();await assert.rejects(second,{name:'AbortError'});await tick();assert.equal(byteOnly.stats().queuedChunks,0);assert.equal(byteOnly.stats().readers,1);
finish.get('0:0')!();await first;ba.close();assert.deepEqual(byteOnly.stats(),empty);
const countOnly=createTerrainStreamingBudget({...defaults,maxActiveReads:1,maxReadBytes:chunk*8,maxReaders:2});
const countReader=await openAuthenticatedTerrainRange(packs[0].data,packs[0].hash,gated(0),1,2,countOnly);
const countRead=countReader.read(0,1);await tick();await assert.rejects(countReader.read(0,1),/active read capacity/);negative++;
finish.get('0:0')!();await countRead;countReader.close();assert.deepEqual(countOnly.stats(),empty);
const noQueue=createTerrainStreamingBudget({...defaults,maxQueuedChunks:0});
const nq1=await openAuthenticatedTerrainRange(packs[0].data,packs[0].hash,gated(0),1,2,noQueue);
const nq2=await openAuthenticatedTerrainRange(packs[1].data,packs[1].hash,gated(1),1,2,noQueue);
const busy=nq1.read(0,1);await tick();await assert.rejects(nq2.read(0,1),/queue exhausted/);negative++;
assert.equal(noQueue.stats().queuedChunks,0);finish.get('0:0')!();await busy;nq1.close();nq2.close();assert.deepEqual(noQueue.stats(),empty);
// Verification errors release all read/chunk leases and never publish corrupt bytes.
const bad=await openAuthenticatedTerrainRange(packs[0].data,packs[0].hash,async(o,n)=>{const v=packs[0].bytes.slice(o,o+n);v[0]^=1;return v.buffer;},1,1,budget);
await assert.rejects(bad.read(0,1),/checksum/);negative++;assert.equal(bad.stats().cachedChunks,0);assert.equal(budget.stats().activeChunks,0);assert.equal(budget.stats().activeReads,0);bad.close();assert.deepEqual(budget.stats(),empty);
// Real loopback HTTP across both delivery modes shares the very same budget instance.
let requests=0,live=0,httpPeak=0,rangeHeaders=0;
const server=createServer((req,res)=>{
 requests++;live++;httpPeak=Math.max(httpPeak,live);
 let p=packs[0],start=0,end=0,status=200;
 if(req.url==='/narco-world/range.bin'){
  const match=/^bytes=(\d+)-(\d+)$/.exec(req.headers.range??'');assert.ok(match);rangeHeaders++;start=Number(match[1]);end=Number(match[2]);status=206;
 }else{
  p=packs[1];const match=new RegExp(`^/narco-world/terrain-packs/${p.hash}/(\\d+)\\.bin$`).exec(req.url??'');assert.ok(match);assert.equal(req.headers.range,undefined);start=Number(match[1])*chunk;end=Math.min(start+chunk,p.bytes.length)-1;
 }
 const body=p.bytes.slice(start,end+1);const headers:Record<string,string>={'Content-Length':String(body.length)};if(status===206)headers['Content-Range']=`bytes ${start}-${end}/${p.bytes.length}`;
 setTimeout(()=>{live--;res.writeHead(status,headers).end(body);},5);
});
server.listen(0,'127.0.0.1');await once(server,'listening');const address=server.address();assert.ok(address&&typeof address!=='string');const origin=`http://127.0.0.1:${address.port}`;
try{
 const r=await openHttpAuthenticatedTerrainRange(packs[0].data,packs[0].hash,'/narco-world/range.bin',{origin,budget,maxCachedChunks:1,maxPendingChunks:2});
 const s=await openHttpAuthenticatedTerrainChunks(packs[1].data,packs[1].hash,{origin,budget,maxCachedChunks:1,maxPendingChunks:2});
 try{
  for(const offset of [0,chunk,chunk*2]){
   const results=await Promise.all([r.read(offset,10),s.read(offset,10)]);
   for(let i=0;i<2;i++)assert.deepEqual(new Uint8Array(results[i]),packs[i].bytes.slice(offset,offset+10));
  }
  assert.equal(httpPeak,1);assert.equal(requests,6);assert.equal(rangeHeaders,3);
  assert.equal(budget.stats().reservedCacheBytes,chunk*2);
 }finally{r.close();s.close();}
 assert.deepEqual(budget.stats(),empty);
}finally{server.closeAllConnections();await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}
console.log('TERRAIN_STREAMING_BUDGET_PASS',JSON.stringify({negative,syntheticPacks:3,peakConcurrentTransport:peak,httpRequests:requests,httpPeak,rangeHeaders,final:budget.stats()}));
