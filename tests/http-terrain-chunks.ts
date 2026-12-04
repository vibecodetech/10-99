/**
 * File: tests/http-terrain-chunks.ts — actual loopback static chunk object regression.
 * L2/L3; depends on node:http, node:assert/strict, httpAuthenticatedTerrainRange.ts,
 * authenticatedTerrainManifest.ts and httpTerrainChunkTransport.ts. Registered geometry suite.
 * Byte units; verifies manifest-addressed partition coexistence, cross-object reads,
 * final partial object, exact body contract, chunk corruption and deadline failure.
 * No production network/storage or physical accuracy claim; closes local server on exit.
 * R61 register, world-reconstruction.md, CHANGELOG.md. Experimental regression.
 */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {sha256Hex} from '../src/world/authenticatedTerrainManifest.ts';
import {openHttpAuthenticatedTerrainChunks} from '../src/world/httpAuthenticatedTerrainRange.ts';

const pack=Uint8Array.from({length:131072+17},(_,i)=>(i*13+(i>>16))&255);
const assets=new Map<string,Uint8Array>();
async function fixture(chunkBytes:number){
 const chunks:string[]=[],parts:Uint8Array[]=[];
 // Generate two distinct authenticated partitions of identical pack bytes.
 for(let i=0;i<pack.length;i+=chunkBytes){const part=pack.slice(i,i+chunkBytes);parts.push(part);chunks.push(await sha256Hex(part.buffer));}
 const descriptor=new TextEncoder().encode(JSON.stringify({version:1,size:pack.length,chunkBytes,packSha256:await sha256Hex(pack.buffer),chunks})).buffer;
 const sha=await sha256Hex(descriptor);
 parts.forEach((part,i)=>assets.set(`/narco-world/terrain-packs/${sha}/${i}.bin`,part));
 return {descriptor,sha};
}
const a=await fixture(65536),b=await fixture(131072);assert.notEqual(a.sha,b.sha);
let mode='valid',requests=0,rangeRequests=0;
const server=createServer((req,res)=>{
 requests++;if(req.headers.range)rangeRequests++;
 const source=assets.get(req.url??'');if(!source){res.writeHead(404).end();return;}
 // Simulate actual static hosting: full response is one small named chunk, not the pack.
 const body=source.slice();if(mode==='corrupt')body[0]^=1;
 if(mode==='missing'){res.writeHead(404).end();return;}
 if(mode==='stall')return;
 if(mode==='partial'){res.writeHead(206,{'Content-Range':`bytes 0-${body.length-1}/${pack.length}`});res.end(body);return;}
 if(mode==='oversize'){res.writeHead(200);res.write(body);res.end(Uint8Array.of(0));return;}
 if(mode==='short'){res.writeHead(200);res.end(body.subarray(0,body.length-1));return;}
 res.writeHead(200,{'Content-Length':String(body.length),'Content-Type':'application/octet-stream'});res.end(body);
});
server.listen(0,'127.0.0.1');await once(server,'listening');const address=server.address();assert.ok(address&&typeof address!=='string');
const origin=`http://127.0.0.1:${address.port}`;
const open=(f=a,timeoutMs=3000)=>openHttpAuthenticatedTerrainChunks(f.descriptor,f.sha,{origin,timeoutMs,maxCachedChunks:2});
let negatives=0;
try{
 // The logical pack is unchanged regardless of static partition and read span.
 for(const f of [a,b]){
  const source=await open(f);assert.deepEqual(new Uint8Array(await source.read(0,pack.length)),pack);
  assert.deepEqual(new Uint8Array(await source.read(65532,16)),pack.slice(65532,65548));
  assert.deepEqual(new Uint8Array(await source.read(131072,17)),pack.slice(131072));
  source.close();
 }
 // Corruption, wrong status and malformed lengths never publish cache entries.
 for(const [m,pattern] of [['missing',/200/],['partial',/200/],['oversize',/oversized/],['short',/truncated/],['corrupt',/checksum/]] as const){
  mode=m;const source=await open();await assert.rejects(source.read(0,1),pattern);negatives++;
  assert.equal(source.stats().cachedChunks,0);assert.equal(source.stats().pendingChunks,0);
  mode='valid';assert.deepEqual(new Uint8Array(await source.read(0,1)),pack.slice(0,1));source.close();
 }
 mode='stall';const s=await open(a,100);await assert.rejects(s.read(0,1),{name:'TimeoutError'});negatives++;
 assert.equal(s.stats().pendingChunks,0);s.close();
 assert.equal(rangeRequests,0);
 console.log('HTTP_TERRAIN_CHUNKS_PASS',JSON.stringify({partitions:2,objects:assets.size,negatives,requests,rangeRequests,exactReconstruction:true}));
}finally{server.closeAllConnections();await new Promise<void>((resolve,reject)=>server.close(err=>err?reject(err):resolve()));}
