/**
 * File: scripts/narco/replayTerrainSourceOverlap.mts — local overlap evidence replay.
 * L2 research; owns verified local RHE2 handles and control comparison, not
 * physical authority, source ranking, network I/O, or resampling. Depends on
 * node:fs/crypto/assert, maskedRegionalHeightfield.ts and maskedRegionalHeightfieldMosaic.ts.
 * Consumer R79 archived source controls from auditTerrainSourceOverlap.py.
 * WGS84 degrees/source datum metres; SHA256 inputs are explicit trust anchors.
 * Each input pack verified before/after replay; bounded batches and file reads.
 * Errors propagate; closes descriptors. Numerical encoding tolerance only,
 * not surveyed accuracy. R79 register, world-reconstruction.md.
 */
import {openSync,closeSync,fstatSync,readSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {openMaskedRegionalHeightfield,type TerrainRangeSource} from '../../src/world/maskedRegionalHeightfield.ts';
import {createMaskedRegionalHeightfieldMosaic} from '../../src/world/maskedRegionalHeightfieldMosaic.ts';

type Control=readonly [number,number,number|null,number|null];
/** Hash incrementally, with the same open handle used by the native reader. */
function hashFile(fd:number,size:number):string{
 const hash=createHash('sha256'),buffer=Buffer.alloc(1024*1024);
 for(let offset=0;offset<size;){
  const count=Math.min(buffer.length,size-offset),n=readSync(fd,buffer,0,count,offset);
  assert.equal(n,count);hash.update(buffer.subarray(0,n));offset+=n;
 }
 return hash.digest('hex');
}
function openSource(path:string,expected:string){
 const fd=openSync(path,'r');
 try{
  const size=fstatSync(fd).size;assert.match(expected,/^[a-f0-9]{64}$/);assert.equal(hashFile(fd,size),expected);
  const range:TerrainRangeSource={size,read(offset,length){const result=new ArrayBuffer(length);assert.equal(readSync(fd,new Uint8Array(result),0,length,offset),length);return result;}};
  return {range,verify(){assert.equal(fstatSync(fd).size,size);assert.equal(hashFile(fd,size),expected);},close(){closeSync(fd);}};
 }catch(error){closeSync(fd);throw error;}
}
const [controlsPath,referencePath,referenceHash,comparisonPath,comparisonHash]=process.argv.slice(2);
if(!controlsPath||!referencePath||!referenceHash||!comparisonPath||!comparisonHash||process.argv.length!==7)throw Error('Expected controls JSON, reference pack/hash and comparison pack/hash');
const raw=readFileSync(controlsPath);assert.ok(raw.length<=16*1024*1024,'control extent');
const report=JSON.parse(raw.toString('utf8')) as {referenceSha256:string;comparisonSha256:string;verticalDatum:string;controls:Control[]};
assert.ok(Array.isArray(report.controls)&&report.controls.length>0&&report.controls.length<=100000);
const a=openSource(referencePath,referenceHash);
try{
 const b=openSource(comparisonPath,comparisonHash);
 try{
  const ra=openMaskedRegionalHeightfield(a.range),rb=openMaskedRegionalHeightfield(b.range);
  assert.equal(ra.meta.sourceSha256,report.referenceSha256);assert.equal(rb.meta.sourceSha256,report.comparisonSha256);
  assert.equal(ra.meta.verticalDatum,report.verticalDatum);assert.equal(rb.meta.verticalDatum,report.verticalDatum);
  let maxReferenceErrorM=0,maxComparisonErrorM=0,referenceMissing=0,comparisonMissing=0;
  for(let i=0;i<report.controls.length;i+=8192){
   const rows=report.controls.slice(i,i+8192),queries=rows.map(([lat,lon])=>[lat,lon] as const);
   const aa=ra.sampleBatch(queries),bb=rb.sampleBatch(queries);
   for(let j=0;j<rows.length;j++){
    const [, ,av,bv]=rows[j];
    if(av===null){assert.equal(aa[j],null);referenceMissing++;}
    else {const actual=aa[j];assert.ok(actual!==null);const error=Math.abs(actual-av);assert.ok(error<=ra.meta.maxErrorM+1e-7);maxReferenceErrorM=Math.max(maxReferenceErrorM,error);}
    if(bv===null){assert.equal(bb[j],null);comparisonMissing++;}
    else {const actual=bb[j];assert.ok(actual!==null);const error=Math.abs(actual-bv);assert.ok(error<=rb.meta.maxErrorM+1e-7);maxComparisonErrorM=Math.max(maxComparisonErrorM,error);}
   }
  }
  // Existing mosaic admission must continue to reject different source contracts.
  // Explicit resolution tiers do not convert a DSM or a different DTM product into ground authority.
  assert.throws(()=>createMaskedRegionalHeightfieldMosaic([a.range,b.range]),/incompatible source contract/);
  assert.throws(()=>createMaskedRegionalHeightfieldMosaic([a.range,b.range],[[rb.meta.sourceSha256],[ra.meta.sourceSha256]]),/incompatible source contract/);
  a.verify();b.verify();
  console.log(JSON.stringify({controls:report.controls.length,maxReferenceErrorM,maxComparisonErrorM,referenceMissing,comparisonMissing,crossProductRejections:2}));
 }finally{b.close();}
}finally{a.close();}
