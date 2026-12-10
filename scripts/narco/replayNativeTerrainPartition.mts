/**
 * File: scripts/narco/replayNativeTerrainPartition.mts — independent seam replay.
 * L2 research; opens exact immutable local pack snapshots, verifies identities,
 * and compares native same-product mosaic samples to original source controls.
 * Depends on node:fs/path/crypto/assert, maskedRegionalHeightfieldMosaic.ts,
 * authenticatedTerrainRange.ts, terrainStreamingBudget.ts and asyncMaskedRegionalHeightfieldMosaic.ts.
 * Consumer auditNativeTerrainPartition.py and tests/native-terrain-partition.py.
 * WGS84 degrees and declared source-datum metres. Input descriptor and control
 * hashes are explicit external anchors. Bounded file buffers and control count;
 * forward/reversed selection and authenticated async batches must agree. No live terrain admission, datum
 * conversion, network requests or source ranking. Handles closed on all exits.
 * R80 register, world-reconstruction.md; experimental construction-only.
 */
import {openSync,closeSync,fstatSync,readSync,lstatSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,basename,join} from 'node:path';
import assert from 'node:assert/strict';
import {createMaskedRegionalHeightfieldMosaic} from '../../src/world/maskedRegionalHeightfieldMosaic.ts';
import {openMaskedRegionalHeightfield,type TerrainRangeSource} from '../../src/world/maskedRegionalHeightfield.ts';
import {openAuthenticatedTerrainRange,type AuthenticatedTerrainRange} from '../../src/world/authenticatedTerrainRange.ts';
import {createTerrainStreamingBudget} from '../../src/world/terrainStreamingBudget.ts';
import {createAsyncMaskedRegionalHeightfieldMosaic} from '../../src/world/asyncMaskedRegionalHeightfieldMosaic.ts';

type Entry={pack:string;packSha256:string;packBytes:number;sourceSha256:string;bounds:readonly number[];valid:number;missing:number};
type Manifest={schema:1;admission:'research-only';parentSourceSha256:string;productId:string;surfaceKind:string;verticalDatum:string;entries:Entry[]};
type Evidence={manifestSha256:string;parentSourceSha256:string;verifiedNodes:number;valid:number;missing:number;maxErrorM:number;controls:[number,number,number|null][]};
/** Read only bounded descriptors, then authenticate the exact bytes before parsing. */
function descriptor<T>(path:string,sha:string,limit:number):T{
 assert.match(sha,/^[0-9a-f]{64}$/);const fd=openSync(path,'r');
 try{
  const size=fstatSync(fd).size;assert.ok(size>0&&size<=limit);const raw=Buffer.alloc(size);
  assert.equal(readSync(fd,raw,0,size,0),size);assert.equal(fstatSync(fd).size,size);
  assert.equal(createHash('sha256').update(raw).digest('hex'),sha);
  return JSON.parse(raw.toString('utf8')) as T;
 }finally{closeSync(fd);}
}
/** Hash the same file descriptor used for native range queries. */
function openPack(root:string,e:Entry){
 assert.equal(basename(e.pack),e.pack);assert.ok(e.pack!=='.'&&e.pack!=='..');assert.match(e.packSha256,/^[0-9a-f]{64}$/);
 const path=join(root,e.pack);assert.ok(lstatSync(path).isFile()&&!lstatSync(path).isSymbolicLink());
 const fd=openSync(path,'r');
 try{
  const size=fstatSync(fd).size;assert.equal(size,e.packBytes);assert.ok(size>8&&size<=400_065_544);
  const verify=()=>{
   assert.equal(fstatSync(fd).size,size);const h=createHash('sha256'),buf=Buffer.alloc(1024*1024);
   for(let offset=0;offset<size;){const n=Math.min(buf.length,size-offset);assert.equal(readSync(fd,buf,0,n,offset),n);h.update(buf.subarray(0,n));offset+=n;}
   assert.equal(h.digest('hex'),e.packSha256);
  };
  verify();
  const range:TerrainRangeSource={size,read(offset,length){const b=new ArrayBuffer(length);assert.equal(readSync(fd,new Uint8Array(b),0,length,offset),length);return b;}};
  return {range,verify,close:()=>closeSync(fd)};
 }catch(error){closeSync(fd);throw error;}
}
const [manifestPath,manifestHash,evidencePath,evidenceHash]=process.argv.slice(2);
assert.equal(process.argv.length,6,'Expected manifest/hash and evidence/hash');
const m=descriptor<Manifest>(manifestPath,manifestHash,1_048_576),e=descriptor<Evidence>(evidencePath,evidenceHash,16*1024*1024);
assert.equal(m.schema,1);assert.equal(m.admission,'research-only');assert.equal(e.manifestSha256,manifestHash);assert.equal(e.parentSourceSha256,m.parentSourceSha256);
assert.ok(Array.isArray(m.entries)&&m.entries.length>=1&&m.entries.length<=64);
assert.ok(Array.isArray(e.controls)&&e.controls.length>0&&e.controls.length<=100_000);
assert.ok(Number.isFinite(e.maxErrorM)&&e.maxErrorM>=0);
/** Authenticate local file chunks against a manifest derived from the already
 * independently hash-verified pack. No live network or remote publication. */
async function replayAuthenticated(ranges:readonly TerrainRangeSource[],entries:readonly Entry[],controls:Evidence['controls'],sync:ReturnType<typeof createMaskedRegionalHeightfieldMosaic>){
 const MiB=1024*1024,budget=createTerrainStreamingBudget({maxReaders:64,maxCacheBytes:256*MiB,maxActiveReads:16,maxReadBytes:64*MiB,maxActiveChunks:4,maxQueuedChunks:64,maxInFlightBytes:16*MiB});
 const admitted:AuthenticatedTerrainRange[]=[];let reads=0,bytes=0;
 try{
  for(let i=0;i<ranges.length;i++){
   const source=ranges[i],chunks:string[]=[],full=createHash('sha256');
   for(let offset=0;offset<source.size;offset+=MiB){
    const chunk=Buffer.from(source.read(offset,Math.min(MiB,source.size-offset)));
    full.update(chunk);chunks.push(createHash('sha256').update(chunk).digest('hex'));
   }
   assert.equal(full.digest('hex'),entries[i].packSha256);
   const descriptor=new TextEncoder().encode(JSON.stringify({version:1,size:source.size,chunkBytes:MiB,packSha256:entries[i].packSha256,chunks})).buffer;
   admitted.push(await openAuthenticatedTerrainRange(descriptor,createHash('sha256').update(new Uint8Array(descriptor)).digest('hex'),async(offset,length,signal)=>{
    signal.throwIfAborted();reads++;bytes+=length;return source.read(offset,length);
   },4,4,budget));
  }
  const mosaic=await createAsyncMaskedRegionalHeightfieldMosaic(admitted,budget);
  for(let i=0;i<controls.length;i+=8192){
   const queries=controls.slice(i,i+8192).map(([lat,lon])=>[lat,lon] as const);
   const batch=await mosaic.sampleBatch(queries);
   for(let j=0;j<queries.length;j++)assert.equal(batch[j],sync.sample(...queries[j]));
  }
 }finally{for(const range of admitted)range.close();}
 assert.ok(Object.values(budget.stats()).every(n=>n===0),'authenticated range reservations not released');
 return {authenticatedControls:controls.length,localTransportReads:reads,localTransportBytes:bytes,resourceDrain:true};
}
const handles:ReturnType<typeof openPack>[]=[];
try{
 let maxEncodingError=0,total=0;
 for(const entry of m.entries){
  const h=openPack(dirname(manifestPath),entry);handles.push(h);
  const reader=openMaskedRegionalHeightfield(h.range);const meta=reader.meta;
  assert.equal(meta.sourceSha256,entry.sourceSha256);assert.equal(meta.productId,m.productId);assert.equal(meta.surfaceKind,m.surfaceKind);assert.equal(meta.verticalDatum,m.verticalDatum);assert.deepEqual(meta.bounds,entry.bounds);
  assert.equal(meta.width*meta.height,entry.valid+entry.missing);total+=meta.width*meta.height;maxEncodingError=Math.max(maxEncodingError,meta.maxErrorM);
 }
 assert.equal(total,e.verifiedNodes);assert.equal(e.valid+e.missing,total);assert.ok(e.maxErrorM<=maxEncodingError);
 let maximum=0,valid=0,missing=0;
 const ranges=handles.map(h=>h.range),a=createMaskedRegionalHeightfieldMosaic(ranges),b=createMaskedRegionalHeightfieldMosaic([...ranges].reverse());
 for(const [lat,lon,expected] of e.controls){
  assert.ok(Number.isFinite(lat)&&Number.isFinite(lon)&&(expected===null||Number.isFinite(expected)));
  const actual=a.sample(lat,lon),reverse=b.sample(lat,lon);assert.equal(reverse,actual,'source order dependence');
  if(expected===null){assert.equal(actual,null);missing++;}
  else{assert.ok(actual!==null);const error=Math.abs(actual-expected);assert.ok(error<=e.maxErrorM+1e-7,`source-relative seam error ${error} at ${lat},${lon}`);maximum=Math.max(maximum,error);valid++;}
 }
 const authenticated=await replayAuthenticated(ranges,m.entries,e.controls,a);
 for(const h of handles)h.verify();
 console.log(JSON.stringify({packs:handles.length,controls:e.controls.length,valid,missing,maxSeamErrorM:maximum,sourceOrderParity:true,overlapComparisons:a.overlapComparisons,...authenticated}));
}finally{for(const h of handles.reverse())h.close();}
