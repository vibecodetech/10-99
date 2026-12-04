/**
 * File: tests/async-masked-terrain-mosaic.ts — authenticated cross-pack regression.
 * L2/L3 test; depends on asyncMaskedRegionalHeightfieldMosaic.ts,
 * maskedRegionalHeightfieldMosaic.ts, authenticatedTerrainRange.ts,
 * authenticatedTerrainManifest.ts, terrainStreamingBudget.ts, maskedTerrainLayout.ts.
 * Consumer scripts/validateGeometry.mjs. Independent tiled RHE2 byte fixtures,
 * weighted native oracle, same-session resource accounting and negative admission.
 * Degrees, metres, bytes. No source mutations, external HTTP or gameplay claims.
 * Deterministic CLI; all fixture range owners close; rejection assertions explicit.
 * R64 register, world-reconstruction.md, CHANGELOG.md. Experimental.
 */
import assert from 'node:assert/strict';
import {createAsyncMaskedRegionalHeightfieldMosaic as mosaic} from '../src/world/asyncMaskedRegionalHeightfieldMosaic.ts';
import {createMaskedRegionalHeightfieldMosaic as syncMosaic} from '../src/world/maskedRegionalHeightfieldMosaic.ts';
import {openAuthenticatedTerrainRange,type AuthenticatedTerrainRange} from '../src/world/authenticatedTerrainRange.ts';
import {sha256Hex} from '../src/world/authenticatedTerrainManifest.ts';
import {createTerrainStreamingBudget,type TerrainStreamingBudget} from '../src/world/terrainStreamingBudget.ts';
import type {MaskedHeightfieldMeta} from '../src/world/maskedTerrainLayout.ts';
import {createAsyncEllipsoidalTerrainSampler} from '../src/world/asyncEllipsoidalTerrainSampler.ts';
const step=1/3600,chunk=65536;
const empty={readers:0,reservedCacheBytes:0,activeReads:0,reservedReadBytes:0,activeChunks:0,queuedChunks:0,reservedInFlightBytes:0};
const budget=()=>createTerrainStreamingBudget({maxReaders:8,maxCacheBytes:8*chunk,maxActiveReads:8,maxReadBytes:16*chunk,maxActiveChunks:1,maxQueuedChunks:8,maxInFlightBytes:2*chunk});
const value=(r:number,c:number)=>r===4&&c===4||r===2&&c===3?null:-20+3*r+5*c;
/** Encode independent tile iteration, not the engine's native address formula. */
function fixture(lat:number,lon:number,row:number,col:number,id:number,patch:Partial<MaskedHeightfieldMeta>={},fn=value){
 const m:MaskedHeightfieldMeta={version:2,width:4,height:4,bounds:[lat-(row+3)*step,lat-row*step,lon+col*step,lon+(col+3)*step],tileCells:16,encoding:'float32-masked-le',maxErrorM:.01,surfaceKind:'DTM',horizontalCrs:'EPSG:4326',verticalDatum:'EPSG:3855',verticalUnit:'m',verticalUnitEvidence:'band-tag',sourceRegistration:'Area',verticalDatumEvidence:'raster-tag',sourceSha256:id.toString(16).padStart(64,'0'),sourceName:`${id}.tif`,sourceUri:`fixture:${id}`,attribution:'same synthetic product',productId:'product-v1',admission:'research-only',...patch};
 const header=new TextEncoder().encode(JSON.stringify(m)),start=8+header.length,bytes=new ArrayBuffer(start+4*m.width*m.height),v=new DataView(bytes);
 v.setUint32(0,0x52484532);v.setUint32(4,header.length,true);new Uint8Array(bytes,8,header.length).set(header);
 let offset=start;
 for(let y=0;y<m.height;y+=m.tileCells)for(let x=0;x<m.width;x+=m.tileCells)for(let r=y;r<Math.min(y+m.tileCells,m.height);r++)for(let c=x;c<Math.min(x+m.tileCells,m.width);c++){
  const n=fn(row+r,col+c);if(n===null)v.setUint32(offset,0x7fc00000,true);else v.setFloat32(offset,n,true);offset+=4;
 }
 return {bytes,size:bytes.byteLength,read:(o:number,n:number)=>bytes.slice(o,o+n)};
}
/** Authenticate fixture bytes; count actual transport calls and permit corruption controls. */
async function admit(f:ReturnType<typeof fixture>,b?:TerrainStreamingBudget,corrupt=false,onRead?:(o:number)=>void){
 const chunks:string[]=[];for(let o=0;o<f.size;o+=chunk)chunks.push(await sha256Hex(f.bytes.slice(o,o+chunk)));
 const descriptor=new TextEncoder().encode(JSON.stringify({version:1,size:f.size,chunkBytes:chunk,packSha256:await sha256Hex(f.bytes),chunks})).buffer;
 let reads=0;
 const range=await openAuthenticatedTerrainRange(descriptor,await sha256Hex(descriptor),async(o,n)=>{
  reads++;onRead?.(o);const bytes=f.read(o,n);if(corrupt)new Uint8Array(bytes)[0]^=1;return bytes;
 },1,1,b);
 return {range,reads:()=>reads};
}
function expected(r:number,c:number){
 const a=Math.floor(r),b=Math.floor(c),fy=r-a,fx=c-b;let sum=0;
 // Independent oracle with strictly positive contributing weights.
 for(const [y,x,w] of [[a,b,(1-fy)*(1-fx)],[a,b+1,(1-fy)*fx],[a+1,b,fy*(1-fx)],[a+1,b+1,fy*fx]]){
  if(w===0)continue;const v=value(y,x);if(v===null)return null;sum+=w*v;
 }
 return sum;
}
let valid=0,missing=0,order=0,batchParity=0,negative=0;
for(const [lat,lon] of [[17,-90],[-33,151],[75,20],[-75,-160]])for(const stride of [4,3]){
 const b=budget(),fs=[fixture(lat,lon,0,0,1),fixture(lat,lon,0,stride,2),fixture(lat,lon,stride,0,3),fixture(lat,lon,stride,stride,4)];
 const admitted=await Promise.all(fs.map(f=>admit(f,b))),ranges=admitted.map(v=>v.range);
 try{
  const a=await mosaic(ranges,b),reverse=await mosaic([...ranges].reverse(),b),sync=syncMosaic(fs);
  assert.deepEqual(a.sourceSha256,sync.sourceSha256);assert.equal(a.horizontalCrs,'EPSG:4326');assert.equal(a.verticalUnit,'m');assert.equal(a.verticalDatum,'EPSG:3855');
  assert.equal(a.overlapComparisons,stride===4?0:18);
  const coordinates:[number,number][]=[],scalar:(number|null)[]=[];
  for(let r=0;r<=stride+3;r+=.25)for(let c=0;c<=stride+3;c+=.25){
   const q:[number,number]=[lat-r*step,lon+c*step],x=await a.sample(...q),y=await reverse.sample(...q),v=expected(r,c);
   assert.equal(x,sync.sample(...q));assert.equal(x,y);order++;
   if(v===null){assert.equal(x,null);missing++;}else{assert.ok(x!==null&&Math.abs(x-v)<1e-7);valid++;}
   coordinates.push(q);scalar.push(x);
  }
  assert.deepEqual(await a.sampleBatch(coordinates),scalar);assert.deepEqual(await reverse.sampleBatch([...coordinates].reverse()),[...scalar].reverse());batchParity+=2*coordinates.length;
  assert.equal(await a.sample(lat+.01,lon),null);assert.equal(b.stats().readers,4);assert.equal(b.stats().activeReads,0);
  // One bounded batch and malformed/cancelled calls do not read unrelated bytes.
  await assert.rejects(a.sampleBatch([[lat,lon],[NaN,lon]]),RangeError);negative++;
  await assert.rejects(a.sampleBatch(new Array(8193).fill([lat,lon])),RangeError);negative++;
  const cancel=new AbortController();cancel.abort();await assert.rejects(a.sample(lat,lon,cancel.signal),{name:'AbortError'});negative++;
  const inProgress=a.sampleBatch([[lat,lon],[lat-step,lon]]);await assert.rejects(a.sampleBatch([[lat,lon]]),/active batch/);negative++;await inProgress;
  assert.deepEqual(await a.sampleBatch([]),[]);
  // Any closed constituent invalidates even a query outside its local footprint.
  ranges[3].close();await assert.rejects(a.sample(lat,lon),{name:'AbortError'});negative++;
 }finally{ranges.forEach(r=>r.close());assert.deepEqual(b.stats(),empty);}
}
// Admit incompatible source metadata, mask, identity and grid only via actual authenticated readers.
const b=budget(),p=(await admit(fixture(17,-90,0,0,1),b)).range;
try{
 for(const f of [fixture(17,-90,0,3,3,{},(r,c)=>value(r,c)??1),fixture(17,-90,0,3,3,{},(r,c)=>value(r,c)===null?null:value(r,c)!+1),fixture(17,-90,0,4,3,{productId:'product-v2'}),fixture(17,-90,0,4,3,{verticalDatum:'EPSG:5773'}),fixture(17,-90,0,4,3,{surfaceKind:'DSM'}),fixture(17,-90,0,4,3,{sourceRegistration:'Point'}),fixture(17,-90,0,4,3,{attribution:'different'}),fixture(17,-90,0,4,1),fixture(17,-90+.5*step,0,4,3)]){
  const q=(await admit(f,b)).range;try{await assert.rejects(mosaic([p,q],b),RangeError);negative++;}finally{q.close();}
 }
 const external=budget(),other=(await admit(fixture(17,-90,0,4,2),external)).range,standalone=(await admit(fixture(17,-90,0,4,2))).range;
 try{
  for(const ranges of [[p,other],[p,standalone],[p,p],[p,{...p}],[],new Array(65).fill(p)] as AuthenticatedTerrainRange[][]){await assert.rejects(mosaic(ranges,b),RangeError);negative++;}
 }finally{other.close();standalone.close();assert.deepEqual(external.stats(),empty);}
 const bad=(await admit(fixture(17,-90,0,4,2),b,true)).range;try{await assert.rejects(mosaic([p,bad],b),/checksum/);negative++;}finally{bad.close();}
 const q=(await admit(fixture(17,-90,4,4,2),b)).range;try{const m=await mosaic([p,q],b);assert.equal(await m.sample(17-3.5*step,-90+3.5*step),null);assert.equal(await m.sample(17-5*step,-90+4*step),value(5,4));}finally{q.close();}
}finally{p.close();assert.deepEqual(b.stats(),empty);}
// Overlap budget must fail before explicit payload reads (header chunk may contain data).
const large=1025,patch={width:large,height:large,tileCells:1024,bounds:[17-(large-1)*step,17,-90,-90+(large-1)*step] as const};
const bl=budget(),la=await admit(fixture(17,-90,0,0,1,patch),bl),lb=await admit(fixture(17,-90,0,0,2,patch),bl);
try{await assert.rejects(mosaic([la.range,lb.range],bl),/overlap comparison budget/);negative++;assert.equal(la.reads(),1);assert.equal(lb.reads(),1);}finally{la.range.close();lb.range.close();assert.deepEqual(bl.stats(),empty);}
// An already ellipsoidal mosaic is a valid source for the existing async datum adapter.
const bn=budget(),nr=(await admit(fixture(17,-90,0,0,1,{verticalDatum:'EPSG:4979'}),bn)).range;
try{const m=await mosaic([nr],bn),normalized=createAsyncEllipsoidalTerrainSampler(m);assert.deepEqual(await normalized.sampleBatch([[17,-90],[17-2*step,-90+3*step],[18,-90]]),[value(0,0),null,null]);}finally{nr.close();assert.deepEqual(bn.stats(),empty);}
// Cancellation during a second authenticated chunk read in overlap admission.
const side=130,midPatch={width:side,height:side,tileCells:16,bounds:[17-(side-1)*step,17,-90,-90+(side-1)*step] as const};
const bc=budget(),abort=new AbortController(),ca=await admit(fixture(17,-90,0,0,1,midPatch),bc),cb=await admit(fixture(17,-90,0,0,2,midPatch),bc,false,o=>{if(o>0)abort.abort();});
try{
 await assert.rejects(mosaic([ca.range,cb.range],bc,abort.signal),{name:'AbortError'});negative++;
 assert.ok(cb.reads()>1);assert.equal(bc.stats().activeReads,0);
}finally{ca.range.close();cb.range.close();for(let i=0;i<100&&bc.stats().readers;i++)await new Promise<void>(r=>setTimeout(r,1));assert.deepEqual(bc.stats(),empty);}
// Semantically invalid authenticated Float32 must reject rather than become null.
const bi=budget(),ia=await admit(fixture(17,-90,0,0,1),bi),ib=await admit(fixture(17,-90,0,3,2,{},()=>Infinity),bi);
try{await assert.rejects(mosaic([ia.range,ib.range],bi),/invalid elevation bits/);negative++;}finally{ia.range.close();ib.range.close();assert.deepEqual(bi.stats(),empty);}
console.log('ASYNC_MASKED_MOSAIC_PASS' ,JSON.stringify({valid,missing,order,batchParity,negative,charts:4,layouts:2,sharedBudgetDrain:true}));
