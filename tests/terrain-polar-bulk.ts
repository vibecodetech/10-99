/**
 * File: tests/terrain-polar-bulk.ts — large native polar-row admission regression.
 * L2/L3 research fixtures; owns independent encoded tile bytes, transport and assertions.
 * Depends on regionalHeightfield.ts, maskedRegionalHeightfield.ts,
 * asyncMaskedRegionalHeightfield.ts, maskedTerrainLayout.ts, maskedTerrainPolarValidation.ts,
 * authenticatedTerrainRange.ts,
 * authenticatedTerrainManifest.ts and terrainStreamingBudget.ts.
 * Consumer scripts/validateGeometry.mjs. WGS84 degrees, native metres and bytes.
 * Deterministic fixtures; no live world, publisher data or persistent writes.
 * Checks wide rows, partial tiles, corruption, cancellation and bounded I/O.
 * R78 register, world-reconstruction.md. Experimental numerical validation.
 */
import assert from 'node:assert/strict';
import {parseRegionalHeightfield} from '../src/world/regionalHeightfield.ts';
import {parseMaskedTerrainLayout} from '../src/world/maskedTerrainLayout.ts';
import {maskedPoleSpans} from '../src/world/maskedTerrainPolarValidation.ts';
import {openMaskedRegionalHeightfield} from '../src/world/maskedRegionalHeightfield.ts';
import {openAsyncMaskedRegionalHeightfield} from '../src/world/asyncMaskedRegionalHeightfield.ts';
import {openAuthenticatedTerrainRange} from '../src/world/authenticatedTerrainRange.ts';
import {sha256Hex} from '../src/world/authenticatedTerrainManifest.ts';
import {createTerrainStreamingBudget} from '../src/world/terrainStreamingBudget.ts';
const chunk=65536;
/** Encode independently using tile traversal, not engine address calculations. */
function fixture(version:1|2,width:number,height:number,tileCells:number,defect:'none'|'bias'|'mask'|'bits'|'missing'='none'){
 const meta={version,width,height,bounds:[-90,90,-180,180],tileCells,surfaceKind:'DTM',verticalDatum:'EPSG:3855',horizontalCrs:'EPSG:4326',sourceSha256:'b'.repeat(64),sourceName:'wide polar fixture',sourceUri:'fixture:wide-polar',attribution:'synthetic',admission:'research-only',...(version===1?{minHeight:0,step:1,maxErrorM:.5}:{encoding:'float32-masked-le',maxErrorM:.01,verticalUnit:'m',verticalUnitEvidence:'band-tag',sourceRegistration:'Point',verticalDatumEvidence:'raster-tag',productId:'polar-bulk-fixture'})};
 const header=new TextEncoder().encode(JSON.stringify(meta)),start=8+header.length;
 const step=tileCells,overlap=version===1?1:0,rows=Math.ceil((height-overlap)/step),cols=Math.ceil((width-overlap)/step);
 const size=start+(version===1?2*(width+cols-1)*(height+rows-1):4*width*height),bytes=new ArrayBuffer(size),v=new DataView(bytes);
 v.setUint32(0,version===1?0x52484531:0x52484532);v.setUint32(4,header.length,true);new Uint8Array(bytes,8,header.length).set(header);
 let pos=start;
 for(let tr=0;tr<rows;tr++)for(let tc=0;tc<cols;tc++)for(let r=tr*step;r<Math.min(height,tr*step+step+overlap);r++)for(let c=tc*step;c<Math.min(width,tc*step+step+overlap);c++){
  // Disturb the final interior sample of the south pole, not the meridian duplicate.
  const last=r===height-1&&c===width-2,polar=r===0||r===height-1,value=r===0?20:r===height-1?30:40;
  if(version===1){v.setUint16(pos,value+(last&&defect==='bias'?1:0),true);pos+=2;}
  else {if((polar&&defect==='missing')||(last&&defect==='mask'))v.setUint32(pos,0x7fc00000,true);else if(last&&defect==='bits')v.setUint32(pos,0x7fc00001,true);else v.setFloat32(pos,value+(last&&defect==='bias'?1:0),true);pos+=4;}
 }
 assert.equal(pos,size);return {bytes,size,read:(o:number,n:number)=>bytes.slice(o,o+n)};
}
type Fixture=ReturnType<typeof fixture>;
/** Authenticate original fixture chunks and account for all transport operations. */
async function withRange<T>(f:Fixture,run:(range:Awaited<ReturnType<typeof openAuthenticatedTerrainRange>>,calls:()=>number)=>Promise<T>,options:{abort?:AbortController;corrupt?:boolean}={}){
 const hashes:string[]=[];for(let i=0;i<f.size;i+=chunk)hashes.push(await sha256Hex(f.bytes.slice(i,i+chunk)));
 const manifest=new TextEncoder().encode(JSON.stringify({version:1,size:f.size,chunkBytes:chunk,packSha256:await sha256Hex(f.bytes),chunks:hashes})).buffer;
 const budget=createTerrainStreamingBudget({maxReaders:1,maxCacheBytes:4*chunk,maxActiveReads:2,maxReadBytes:4*chunk,maxActiveChunks:1,maxQueuedChunks:2,maxInFlightBytes:2*chunk});
 let calls=0;const range=await openAuthenticatedTerrainRange(manifest,await sha256Hex(manifest),async(o,n)=>{calls++;const b=f.read(o,n);if(o>=chunk&&options.abort)options.abort.abort();if(o>=chunk&&options.corrupt)new Uint8Array(b)[0]^=1;return b;},4,1,budget);
 try{return await run(range,()=>calls);}finally{range.close();for(let i=0;i<100&&budget.stats().readers;i++)await new Promise<void>(r=>setTimeout(r,1));assert.equal(budget.stats().readers,0);assert.equal(budget.stats().activeReads,0);}
}
let controls=0,negatives=0;
/** Compare each planned span with independent physical tile-order enumeration. */
function checkSpans(f:Fixture,width:number,height:number,cell:number){
 const start=8+new DataView(f.bytes).getUint32(4,true),layout=parseMaskedTerrainLayout(f.bytes.slice(8,start),f.size);
 let count=0;
 for(const row of [0,height-1]){
  let offset=start;
  const actual=maskedPoleSpans(layout,row);
  for(let y=0;y<height;y+=cell)for(let x=0;x<width;x+=cell){
   const th=Math.min(cell,height-y),tw=Math.min(cell,width-x);
   if(row>=y&&row<y+th){const span=actual.next().value;assert.ok(span);assert.equal(span.offset,offset+(row-y)*tw*4);assert.equal(span.length,tw*4);assert.ok(span.length<=4096);count++;controls+=3;}
   offset+=th*tw*4;
  }
  assert.equal(actual.next().done,true);assert.equal(offset,f.size);controls+=2;
 }
 return count;
}
// Exceeds the former arbitrary 16384-node limit and spans partial native tiles.
const width=32771,height=19,c=128;
const f=fixture(2,width,height,c),rhe1=parseRegionalHeightfield(fixture(1,width,height,c).bytes),sync=openMaskedRegionalHeightfield(f);
const wideSpans=checkSpans(f,width,height,c);
await withRange(f,async(range,calls)=>{
 const reader=await openAsyncMaskedRegionalHeightfield(range);
 for(const [pole,expected] of [[90,20],[-90,30]] as const)for(const lon of [-180,-90,0,90,180]){
  assert.equal(rhe1.sample(pole,lon),expected);assert.equal(sync.sample(pole,lon),expected);assert.equal(await reader.sample(pole,lon),expected);controls+=3;
 }
 assert.deepEqual(await reader.sampleBatch([[90,-180],[-90,180],[90,0]]),[20,30,20]);controls+=3;
 assert.equal(sync.node(height-1,width-2),30);assert.equal(await reader.node(height-1,width-2),30);controls+=2;
 assert.ok(calls()<Math.ceil(f.size/chunk)*3+10,'transport work remains bounded by native chunk locality');controls++;
});
for(const defect of ['bias','mask','bits'] as const){const bad=fixture(2,width,height,c,defect);assert.throws(()=>openMaskedRegionalHeightfield(bad),/polar|invalid elevation/);negatives++;await withRange(bad,async(range)=>{await assert.rejects(openAsyncMaskedRegionalHeightfield(range),/polar|invalid elevation/);negatives++;});}
assert.throws(()=>parseRegionalHeightfield(fixture(1,width,height,c,'bias').bytes),/polar/);negatives++;
const missing=fixture(2,width,height,c,'missing');assert.equal(openMaskedRegionalHeightfield(missing).sample(90,0),null);controls++;
await withRange(missing,async(range)=>{const reader=await openAsyncMaskedRegionalHeightfield(range);assert.equal(await reader.sample(-90,0),null);controls++;});
const abort=new AbortController();await withRange(f,async(range)=>{await assert.rejects(openAsyncMaskedRegionalHeightfield(range,abort.signal),{name:'AbortError'});negatives++;},{abort});
await withRange(f,async(range)=>{await assert.rejects(openAsyncMaskedRegionalHeightfield(range),/checksum mismatch/);negatives++;},{corrupt:true});
// A cached reader must yield to timer-driven cancellation during wide admission.
const cached=fixture(2,2049,2,16),cachedAbort=new AbortController();
await withRange(cached,async(range)=>{await range.read(0,cached.size);const timer=setTimeout(()=>cachedAbort.abort(),0);try{await assert.rejects(openAsyncMaskedRegionalHeightfield(range,cachedAbort.signal),{name:'AbortError'});negatives++;}finally{clearTimeout(timer);}});
// One arcsecond global longitude grid, without a dense global latitude allocation.
const globe=fixture(2,1296001,2,1024),globalSpans=checkSpans(globe,1296001,2,1024);await withRange(globe,async(range,calls)=>{const reader=await openAsyncMaskedRegionalHeightfield(range);assert.equal(await reader.sample(90,23),20);assert.equal(await reader.sample(-90,-23),30);controls+=2;assert.ok(calls()<=Math.ceil(globe.size/chunk)*3+10);controls++;});
console.log('TERRAIN_POLAR_BULK_PASS',JSON.stringify({controls,negatives,wideNodes:2*width,oneArcsecondNodes:2592002,wideSpans,globalSpans}));
