/**
 * File: scripts/narco/localReferenceTerrainSources.mts — verified offline sources.
 * L2 research; owns hash-verified local RHE2 handles and native readers.
 * Depends on node:fs/crypto/assert, src/world/maskedRegionalHeightfield.ts,
 * maskedRegionalHeightfieldMosaic.ts, geoidUndulationGrid.ts. Consumer
 * replayTerrainReferenceObservations.mts and replayPublisherTerrainBoundary.mts.
 * WGS84 degrees, source metres. Explicit per-pack hash anchors, no live HTTP,
 * source selection, datum inference, world mutation or runtime cache. Pack reads
 * use the same open descriptor hashed before/after replay; 400 MB pack extent,
 * 1 MiB hash buffer and bounded reader cache, 160 MB geoid snapshot. Rejection
 * on invalid extent/hash; no descriptors escape unverified. R83 register and
 * world-reconstruction.md. Experimental offline only.
 */
import {lstatSync,openSync,readSync,closeSync,fstatSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {openMaskedRegionalHeightfield,type TerrainRangeSource} from '../../src/world/maskedRegionalHeightfield.ts';

/** Capture exact bytes once before comparing hashes; no check/use reread. */
export function verifiedBytes(path:string,sha:string,limit:number):Buffer{
 assert.match(sha,/^[a-f0-9]{64}$/);assert.ok(lstatSync(path).isFile()&&!lstatSync(path).isSymbolicLink());const fd=openSync(path,'r');
 try{const size=fstatSync(fd).size;assert.ok(size>0&&size<=limit,'source extent');const b=Buffer.alloc(size);
  let offset=0;while(offset<size){const n=readSync(fd,b,offset,size-offset,offset);assert.ok(n>0,'short source read');offset+=n;}
  assert.equal(fstatSync(fd).size,size);assert.equal(createHash('sha256').update(b).digest('hex'),sha,'source hash mismatch');return b;
 }finally{closeSync(fd);}
}
export function verifiedJson<T>(path:string,sha:string,limit:number):T{return JSON.parse(verifiedBytes(path,sha,limit).toString('utf8')) as T;}
/** Stream pack identity from the same descriptor used for subsequent native ranges. */
export function verifiedPack(path:string,sha:string){
 assert.match(sha,/^[0-9a-f]{64}$/);assert.ok(lstatSync(path).isFile()&&!lstatSync(path).isSymbolicLink());
 const fd=openSync(path,'r');
 try{
  const size=fstatSync(fd).size;assert.ok(size>8&&size<=400_065_544);
  const verify=()=>{
   assert.equal(fstatSync(fd).size,size);const hash=createHash('sha256'),buffer=Buffer.alloc(1024*1024);
   for(let offset=0;offset<size;){const n=Math.min(buffer.length,size-offset);assert.equal(readSync(fd,buffer,0,n,offset),n);hash.update(buffer.subarray(0,n));offset+=n;}
   assert.equal(hash.digest('hex'),sha,'pack hash mismatch');
  };
  verify();
  const range:TerrainRangeSource={size,read(offset,length){assert.ok(Number.isSafeInteger(offset)&&Number.isSafeInteger(length)&&offset>=0&&length>0&&offset+length<=size);const b=new ArrayBuffer(length);assert.equal(readSync(fd,new Uint8Array(b),0,length,offset),length);return b;}};
  return {range,reader:openMaskedRegionalHeightfield(range,16),verify,close:()=>closeSync(fd)};
 }catch(error){closeSync(fd);throw error;}
}
