/**
 * File: scripts/narco/replayPublisherTerrainBoundary.mts — original publisher seam replay.
 * L2 research; checks independent controls from auditPublisherTerrainBoundary.py against
 * native synchronous and authenticated asynchronous RHE2 readers. Depends on
 * localReferenceTerrainSources.mts, node:crypto/assert/path, authenticatedTerrainRange.ts,
 * terrainStreamingBudget.ts, asyncMaskedRegionalHeightfieldMosaic.ts and
 * maskedRegionalHeightfieldMosaic.ts. No source authority, physical collision,
 * external fetch, extrapolation or source mutation. WGS84 degrees and EGM2008 metres.
 * Uses bounded local authenticated range adapters, verifies hashes and drains reservations.
 * Explicit failure on missing/incorrect numerical controls, source contract or budget.
 * R83 actual publisher data, world-reconstruction.md and register. Experimental.
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {resolve,dirname} from 'node:path';
import {verifiedJson,verifiedPack} from './localReferenceTerrainSources.mts';
import {createMaskedRegionalHeightfieldMosaic} from '../../src/world/maskedRegionalHeightfieldMosaic.ts';
import {createAsyncMaskedRegionalHeightfieldMosaic} from '../../src/world/asyncMaskedRegionalHeightfieldMosaic.ts';
import {openAuthenticatedTerrainRange,type AuthenticatedTerrainRange} from '../../src/world/authenticatedTerrainRange.ts';
import {createTerrainStreamingBudget} from '../../src/world/terrainStreamingBudget.ts';
type Control=[number,number,number|null];
type Entry={pack:string;packSha256:string;sourceSha256:string;productId:string};
type Review={schema:1;status:string;sourceKind:string;entries:Entry[];seam:Control[];interior:Control[];polar:Control[]};
const [input,sha]=process.argv.slice(2);assert.equal(process.argv.length,4);
const r=verifiedJson<Review>(input,sha,16*1024*1024);assert.equal(r.schema,1);assert.equal(r.status,'research-only');assert.equal(r.sourceKind,'DSM');assert.equal(r.entries.length,3);
const handles:ReturnType<typeof verifiedPack>[]=[],auth:AuthenticatedTerrainRange[]=[];
const MiB=1024*1024,budget=createTerrainStreamingBudget({maxReaders:8,maxCacheBytes:64*MiB,maxActiveReads:8,maxReadBytes:16*MiB,maxActiveChunks:4,maxQueuedChunks:64,maxInFlightBytes:8*MiB});
let reads=0,bytes=0,maximum=0,valid=0,missing=0;
try{
 for(const e of r.entries){
  const h=verifiedPack(resolve(dirname(input),e.pack),e.packSha256);handles.push(h);
  const m=h.reader.meta;assert.equal(m.sourceSha256,e.sourceSha256);assert.equal(m.productId,e.productId);assert.equal(m.surfaceKind,'DSM');assert.equal(m.verticalDatum,'EPSG:3855');
  const chunks:string[]=[],full=createHash('sha256');
  for(let off=0;off<h.range.size;off+=MiB){const chunk=Buffer.from(h.range.read(off,Math.min(MiB,h.range.size-off)));full.update(chunk);chunks.push(createHash('sha256').update(chunk).digest('hex'));}
  assert.equal(full.digest('hex'),e.packSha256);
  const manifest=new TextEncoder().encode(JSON.stringify({version:1,size:h.range.size,chunkBytes:MiB,packSha256:e.packSha256,chunks})).buffer;
  auth.push(await openAuthenticatedTerrainRange(manifest,createHash('sha256').update(new Uint8Array(manifest)).digest('hex'),async(off,len,signal)=>{signal.throwIfAborted();reads++;bytes+=len;return h.range.read(off,len);},4,4,budget));
 }
 const sync=createMaskedRegionalHeightfieldMosaic(handles.slice(0,2).map(x=>x.range)),reverse=createMaskedRegionalHeightfieldMosaic([handles[1].range,handles[0].range]);
 const async=await createAsyncMaskedRegionalHeightfieldMosaic(auth.slice(0,2),budget);
 // High-latitude source is deliberately a separate native lattice, not mixed with midlatitude grids.
 const polarSync=handles[2].reader,polarAsync=await createAsyncMaskedRegionalHeightfieldMosaic([auth[2]],budget);
 for(const [controls,s,a] of [[r.seam,sync,async],[r.interior,sync,async],[r.polar,polarSync,polarAsync]] as const){
  assert.ok(Array.isArray(controls)&&controls.length>0&&controls.length<=100000);
  for(let start=0;start<controls.length;start+=8192){
   const batch=controls.slice(start,start+8192),q=batch.map(([lat,lon])=>[lat,lon] as const),values=await a.sampleBatch(q);
   for(let j=0;j<batch.length;j++){
    const [lat,lon,expected]=batch[j];assert.ok(Number.isFinite(lat)&&Number.isFinite(lon)&&(expected===null||Number.isFinite(expected)));
    const actual=s.sample(lat,lon);assert.equal(values[j],actual,'authenticated parity');if(s===sync)assert.equal(reverse.sample(lat,lon),actual,'source order parity');
    if(expected===null){assert.equal(actual,null);missing++;}else{assert.ok(actual!==null);const error=Math.abs(actual-expected);assert.ok(error<=1e-6,`native publisher control error ${error}`);maximum=Math.max(maximum,error);valid++;}
   }
  }
 }
 for(const h of handles)h.verify();
}finally{for(const a of auth)a.close();for(const h of handles.reverse())h.close();}
assert.ok(Object.values(budget.stats()).every(n=>n===0),'streaming reservation drain');
console.log(JSON.stringify({seamControls:r.seam.length,interiorControls:r.interior.length,polarControls:r.polar.length,valid,missing,maxErrorM:maximum,authenticatedParity:true,sourceOrderParity:true,localReads:reads,localBytes:bytes,resourceDrain:true}));
