/**
 * File: tests/http-terrain-range.ts — local HTTP transport and integrity regression.
 * L2/L3 test; depends on node:http, node:assert/strict, httpAuthenticatedTerrainRange.ts,
 * httpTerrainRangeTransport.ts and authenticatedTerrainManifest.ts; registered in validateGeometry.mjs.
 * Owns isolated ephemeral loopback server and synthetic bytes only; no production network,
 * source writes or external geographical API. Units bytes/ms. Exercises actual Fetch streaming,
 * exact range response validation, cancellation/deadline, digest rejection, dedup and recovery.
 * Explicit failures, always closes server. No browser/deployed-server performance claims.
 * Tests/knowledge: R61 register, world-reconstruction.md, CHANGELOG.md. Experimental regression.
 */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {sha256Hex} from '../src/world/authenticatedTerrainManifest.ts';
import {openHttpAuthenticatedTerrainRange} from '../src/world/httpAuthenticatedTerrainRange.ts';
import {fetchExactTerrainBytes} from '../src/world/terrainHttpRequest.ts';
import {createHttpTerrainRangeTransport} from '../src/world/httpTerrainRangeTransport.ts';

const chunk=65536,pack=Uint8Array.from({length:chunk*2+17},(_,i)=>(i*31+(i>>16))&255);
const hashes=[];for(let i=0;i<pack.length;i+=chunk)hashes.push(await sha256Hex(pack.slice(i,i+chunk).buffer));
const descriptor=new TextEncoder().encode(JSON.stringify({version:1,size:pack.length,chunkBytes:chunk,packSha256:await sha256Hex(pack.buffer),chunks:hashes})).buffer;
const digest=await sha256Hex(descriptor);
let mode='valid',calls=0,redirects=0,abandoned=0;
const server=createServer((req,res)=>{
 // Deliberately generate malformed HTTP replies as well as exact byte ranges.
 if(req.url==='/redirect-target'){redirects++;res.end('unexpected');return;}
 calls++;const selected=mode;
 const match=/^bytes=(\d+)-(\d+)$/.exec(req.headers.range??'');
 if(req.method!=='GET'||req.url!=='/narco-world/test/terrain.rhe2'||!match){res.writeHead(400).end();return;}
 const start=Number(match[1]),end=Number(match[2]),body=pack.slice(start,end+1);
 const headers:Record<string,string>={'Content-Range':`bytes ${start}-${end}/${pack.length}`,'Content-Type':'application/octet-stream'};
 // Track aborted incomplete responses, not ordinary successful connection closure.
 res.on('close',()=>{if(!res.writableFinished)abandoned++;});
 if(selected==='redirect'){res.writeHead(302,{Location:'/redirect-target'}).end();return;}
 if(selected==='full'){res.writeHead(200,{'Content-Length':String(pack.length)});res.write(pack.subarray(0,1024));return;}
 if(selected==='status'){res.writeHead(416).end();return;}
 if(selected==='wrong-start')headers['Content-Range']=`bytes ${start+1}-${end}/${pack.length}`;
 if(selected==='wrong-total')headers['Content-Range']=`bytes ${start}-${end}/${pack.length+1}`;
 if(selected==='wildcard')headers['Content-Range']=`bytes ${start}-${end}/*`;
 if(selected==='missing-range')delete headers['Content-Range'];
 if(selected==='encoding')headers['Content-Encoding']='gzip';
 if(selected==='bad-length')headers['Content-Length']=String(body.length+1);
 if(selected==='corrupt')body[0]^=1;
 // Withhold headers or body to exercise deadline and cancellation at both phases.
 if(selected==='stalled-headers')return;
 res.writeHead(206,headers);
 if(selected==='stalled-body'){res.write(body.subarray(0,1));return;}
 if(selected==='oversize'){res.write(body);res.end(Uint8Array.of(1));return;}
 if(selected==='short'){res.end(body.subarray(0,body.length-1));return;}
 res.end(body);
});
server.listen(0,'127.0.0.1');await once(server,'listening');
const address=server.address();assert.ok(address&&typeof address!=='string');
const origin=`http://127.0.0.1:${address.port}`,path='/narco-world/test/terrain.rhe2';
const open=(timeoutMs=3000)=>openHttpAuthenticatedTerrainRange(descriptor,digest,path,{origin,timeoutMs,maxCachedChunks:2,maxPendingChunks:2});
let negative=0;
try{
 // Origin and path validation must occur before network access.
 for(const bad of ['https://example.com/narco-world/a','//host/narco-world/a','/other/a','/narco-world/../a','/narco-world/%2e%2e/a','/narco-world/a?x=1','/narco-world/a#b','/narco-world//a','/narco-world/a\\b']){
  await assert.rejects(openHttpAuthenticatedTerrainRange(descriptor,digest,bad,{origin}),/asset path/);negative++;
 }
 await assert.rejects(openHttpAuthenticatedTerrainRange(descriptor,'0'.repeat(64),path,{origin}),/checksum/);negative++;
 for(const badOrigin of [origin+'/','file:///tmp','https://user@host','https://host/path']){
  assert.throws(()=>createHttpTerrainRangeTransport(path,badOrigin,pack.length));negative++;
 }
 // R62: exported helper rejects inconsistent extents before any network access.
 for(const [range,expected,length] of [
  ['bytes=0-1',`bytes 1-1/${pack.length}`,2],['bytes=0-1',`bytes 0-1/${pack.length}`,1],
  ['bytes=1-0',`bytes 1-0/${pack.length}`,1],['bytes=0-1','bytes 0-1/1',2],
  ['bytes=0-1','bytes 0-1/*',2],['bytes=00-1',`bytes 00-1/${pack.length}`,2],
  ['bytes=0-1','bytes 0-1/536870913',2],['bytes=0-1,2-3',`bytes 0-1/${pack.length}`,2]
 ] as const){
  await assert.rejects(fetchExactTerrainBytes(origin+path,length,3000,new AbortController().signal,206,range,expected),/invalid HTTP request contract/);negative++;
 }
 assert.equal(calls,0);
 const source=await open();
 const result=await Promise.all(Array.from({length:20},()=>source.read(10,100)));
 assert.equal(calls,1);for(const b of result)assert.deepEqual(new Uint8Array(b),pack.slice(10,110));
 assert.deepEqual(new Uint8Array(await source.read(chunk-3,20)),pack.slice(chunk-3,chunk+17));
 assert.deepEqual(new Uint8Array(await source.read(chunk*2,17)),pack.slice(chunk*2));
 assert.ok(source.stats().cachedBytes<=2*chunk);source.close();
 // Every invalid response must leave the cache empty and allow a later correct retry.
 for(const [m,pattern] of [['full',/206/],['status',/206/],['wrong-start',/Content-Range/],['wrong-total',/Content-Range/],['wildcard',/Content-Range/],['missing-range',/Content-Range/],['encoding',/transformed/],['bad-length',/Content-Length/],['oversize',/oversized/],['short',/truncated/],['corrupt',/checksum/],['redirect',/fetch failed/]] as const){
  mode=m;const s=await open();await assert.rejects(s.read(0,1),pattern);negative++;
  assert.equal(s.stats().cachedChunks,0);assert.equal(s.stats().pendingChunks,0);
  mode='valid';assert.deepEqual(new Uint8Array(await s.read(0,2)),pack.slice(0,2));s.close();
 }
 assert.equal(redirects,0);
 // Deadlines and caller aborts both release real cooperative transport resources.
 for(const m of ['stalled-headers','stalled-body']){
  mode=m;const s=await open(100);await assert.rejects(s.read(0,1),{name:'TimeoutError'});negative++;
  assert.equal(s.stats().pendingChunks,0);assert.equal(s.stats().cachedChunks,0);
  mode='valid';assert.deepEqual(new Uint8Array(await s.read(0,1)),pack.slice(0,1));s.close();
 }
 mode='stalled-body';const pending=await open(),controller=new AbortController();
 const before=calls,waiting=pending.read(0,1,controller.signal);
 // Wait for the real request to arrive, then abort without cancelling unrelated readers.
 for(let i=0;i<100&&calls===before;i++)await delay(5);
 assert.equal(calls,before+1);controller.abort();await assert.rejects(waiting,{name:'AbortError'});negative++;
 for(let i=0;i<100&&pending.stats().pendingChunks;i++)await delay(5);
 assert.equal(pending.stats().pendingChunks,0);assert.equal(pending.stats().cachedChunks,0);
 mode='valid';assert.deepEqual(new Uint8Array(await pending.read(chunk,2)),pack.slice(chunk,chunk+2));pending.close();
 assert.equal(redirects,0);
 console.log('HTTP_TERRAIN_RANGE_PASS',JSON.stringify({negative,requests:calls,redirectTargetRequests:redirects,sharedReaders:20,abandonedResponses:abandoned,packBytes:pack.length,cacheBudget:chunk*2}));
}finally{
 // Explicitly close intentionally stalled sockets; no test daemon remains running.
 server.closeAllConnections();await new Promise<void>((resolve,reject)=>server.close(err=>err?reject(err):resolve()));
}
