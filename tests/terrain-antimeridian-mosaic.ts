/**
 * File: tests/terrain-antimeridian-mosaic.ts — bounded signed-longitude seam regression.
 * L2/L3 research test. Depends on RHE1 parser/mosaic, synchronous and authenticated
 * asynchronous RHE2 mosaics, manifest authentication and shared range budget.
 * Consumer scripts/validateGeometry.mjs. Independent native pack encodings and
 * affine height oracle; WGS84 degrees, source metres, native indices and bytes.
 * Checks trimmed and duplicated seam nodes, signed longitude aliases, reversed
 * arrival, missing coverage, source conflict and resource retirement. No survey,
 * runtime installation, mixed-resolution blending or production acceptance.
 * Deterministic CLI, assertion failures propagate. R72 register; world-reconstruction.md.
 */
import assert from 'node:assert/strict';
import {parseRegionalHeightfield,type RegionalHeightfieldMeta} from '../src/world/regionalHeightfield.ts';
import {createRegionalHeightfieldMosaic} from '../src/world/regionalHeightfieldMosaic.ts';
import {openMaskedRegionalHeightfield} from '../src/world/maskedRegionalHeightfield.ts';
import {openAsyncMaskedRegionalHeightfield} from '../src/world/asyncMaskedRegionalHeightfield.ts';
import {createMaskedRegionalHeightfieldMosaic} from '../src/world/maskedRegionalHeightfieldMosaic.ts';
import {createAsyncMaskedRegionalHeightfieldMosaic} from '../src/world/asyncMaskedRegionalHeightfieldMosaic.ts';
import {openAuthenticatedTerrainRange} from '../src/world/authenticatedTerrainRange.ts';
import {sha256Hex} from '../src/world/authenticatedTerrainManifest.ts';
import {createTerrainStreamingBudget,type TerrainStreamingBudget} from '../src/world/terrainStreamingBudget.ts';
import type {MaskedHeightfieldMeta} from '../src/world/maskedTerrainLayout.ts';

const width=4,height=4,chunk=65536;
type Fixture={bytes:ArrayBuffer;size:number;read(offset:number,length:number):ArrayBuffer};
const plane=(row:number,col:number)=>-20+3*row+5*col;
const canonical=(lon:number)=>lon>180?lon-360:lon;
/** Encode native samples independently; no engine placement/weighting is used. */
function fixture(version:1|2,west:number,step:number,north:number,startCol:number,id:number,missing=false,bias=0,shift=0):Fixture{
 const bounds=[north-3*step,north,west+shift,west+3*step+shift] as const;
 const common={width,height,bounds,tileCells:16,surfaceKind:'DTM' as const,verticalDatum:'EPSG:3855',horizontalCrs:'EPSG:4326' as const,
  sourceSha256:id.toString(16).padStart(64,'0'),sourceName:`fixture-${id}`,sourceUri:`fixture:${id}`,attribution:'independent synthetic seam',admission:'research-only' as const};
 const meta:RegionalHeightfieldMeta|MaskedHeightfieldMeta=version===1?{...common,version:1,minHeight:-100,step:1,maxErrorM:.5}:
  {...common,version:2,encoding:'float32-masked-le',maxErrorM:.01,verticalUnit:'m',verticalUnitEvidence:'band-tag',sourceRegistration:'Area',verticalDatumEvidence:'raster-tag',productId:'seam-v1'};
 const header=new TextEncoder().encode(JSON.stringify(meta)),start=8+header.length,bytes=new ArrayBuffer(start+width*height*(version===1?2:4)),v=new DataView(bytes);
 v.setUint32(0,version===1?0x52484531:0x52484532);v.setUint32(4,header.length,true);new Uint8Array(bytes,8,header.length).set(header);
 // Both fixtures have exactly one tile, native row-major data, no padding.
 for(let r=0;r<height;r++)for(let c=0;c<width;c++){
  const i=r*width+c,h=plane(r,startCol+c)+bias;
  if(version===1)v.setUint16(start+2*i,h+100,true);
  else if(missing&&r===1&&c===0)v.setUint32(start+4*i,0x7fc00000,true);
  else v.setFloat32(start+4*i,h,true);
 }
 return {bytes,size:bytes.byteLength,read:(o,n)=>bytes.slice(o,o+n)};
}
/** Authenticate actual immutable fixture bytes; production reader owns range admission. */
async function admit(f:Fixture,b:TerrainStreamingBudget){
 const descriptor=new TextEncoder().encode(JSON.stringify({version:1,size:f.size,chunkBytes:chunk,packSha256:await sha256Hex(f.bytes),chunks:[await sha256Hex(f.bytes)]})).buffer;
 return openAuthenticatedTerrainRange(descriptor,await sha256Hex(descriptor),async(o,n)=>f.read(o,n),1,1,b);
}
const budget=()=>createTerrainStreamingBudget({maxReaders:4,maxCacheBytes:4*chunk,maxActiveReads:4,maxReadBytes:8*chunk,maxActiveChunks:1,maxQueuedChunks:4,maxInFlightBytes:2*chunk});
let controls=0,negatives=0;
// Include both exact binary lattice and a real one-arcsecond spacing, with a trimmed
// seam (no duplicate node) and a duplicated +/-180 native sample column.
for(const step of [1/1024,1/3600])for(const stride of [3,4]){
 const north=12,left=180-(stride===3?3:3.5)*step,right=left+stride*step-360;
 const a=fixture(2,left,step,north,0,1),b=fixture(2,right,step,north,stride,2);
 const dense=[fixture(1,left,step,north,0,1),fixture(1,right,step,north,stride,2)].map(f=>parseRegionalHeightfield(f.bytes));
 const sync=createMaskedRegionalHeightfieldMosaic([a,b]),rhe1=createRegionalHeightfieldMosaic(dense),rev=createMaskedRegionalHeightfieldMosaic([b,a]);
 const shared=budget(),ranges=[await admit(a,shared),await admit(b,shared)];
 try{
  const async=await createAsyncMaskedRegionalHeightfieldMosaic(ranges,shared),reversed=await createAsyncMaskedRegionalHeightfieldMosaic([...ranges].reverse(),shared);
  // Public conventional bounds remain valid WGS84; explicit longitudeChart
  // describes the compact internal domain rather than silently changing bounds.
  for(const m of [sync,rev,rhe1,async,reversed]){
   assert.equal(m.longitudeChart.wrapsAntimeridian,true);assert.equal(m.longitudeChart.westDeg,left);
   assert.ok(Math.abs(m.longitudeChart.eastDeg-(left+(stride+3)*step))<1e-10);
   assert.ok(m.bounds[2]>=-180&&m.bounds[3]<=180);controls+=4;
  }
  const queries:[number,number][]=[],expected:number[]=[];
  for(let r=0;r<=3;r+=.25)for(let c=0;c<=stride+3;c+=.25){
   const lat=north-r*step,lon=canonical(left+c*step),h=plane(r,c);
   queries.push([lat,lon]);expected.push(h);
   for(const result of [sync.sample(lat,lon),rev.sample(lat,lon),rhe1.sample(lat,lon),await async.sample(lat,lon),await reversed.sample(lat,lon)]){
    assert.ok(result!==null&&Math.abs(result-h)<1e-7,`seam ${stride}, ${step}, ${lat}, ${lon}: ${result} != ${h}`);controls++;
   }
  }
  const batch=await async.sampleBatch(queries),reverseBatch=await reversed.sampleBatch([...queries].reverse());
  for(let i=0;i<batch.length;i++){assert.ok(batch[i]!==null&&Math.abs(batch[i]!-expected[i])<1e-7);assert.equal(batch[i],reverseBatch[batch.length-1-i]);controls++;}
  // Both conventional spellings identify the same physical meridian, including a trimmed seam.
  assert.equal(sync.sample(north,180),sync.sample(north,-180));assert.equal(await async.sample(north,180),await async.sample(north,-180));
  assert.equal(async.overlapComparisons,stride===3?4:0);assert.equal(sync.sample(north,0),null);assert.equal(await async.sample(north,181),null);
  assert.equal(await async.sample(north+step,180),null);controls+=6;
 }finally{ranges.forEach(r=>r.close());assert.equal(shared.stats().readers,0);}
}
// Duplicate seam conflicts (including validity masks) must reject before publication.
const step=1/1024,north=12,left=180-3*step,right=-180;
for(const b of [fixture(2,right,step,north,3,2,true),fixture(2,right,step,north,3,2,false,1),fixture(2,right,step,north,3,2,false,0,step/2),fixture(2,right,step/2,north,3,2)]){
 const a=fixture(2,left,step,north,0,1);assert.throws(()=>createMaskedRegionalHeightfieldMosaic([a,b]),RangeError);negatives++;
 const shared=budget(),ranges=[await admit(a,shared),await admit(b,shared)];try{await assert.rejects(createAsyncMaskedRegionalHeightfieldMosaic(ranges,shared),RangeError);negatives++;}finally{ranges.forEach(r=>r.close());assert.equal(shared.stats().readers,0);}
}
// A real missing node on the trimmed seam must not be filled from another pack.
const a=fixture(2,180-3.5*step,step,north,0,1),b=fixture(2,-180+.5*step,step,north,4,2,true);
const missing=createMaskedRegionalHeightfieldMosaic([a,b]);assert.equal(missing.sample(north-step,180),null);assert.equal(missing.sample(north,180),plane(0,3.5));controls+=2;
// Distinct source nodes separated by multiple missing columns are not interpolated.
const gap=createMaskedRegionalHeightfieldMosaic([fixture(2,180-5*step,step,north,0,1),fixture(2,-180+2*step,step,north,7,2)]);
assert.equal(gap.sample(north,180),null);assert.equal(gap.sample(north,179-1),null);controls+=2;
// The ordinary longitude chart and geographic extent retain their established meaning.
const ordinary=createMaskedRegionalHeightfieldMosaic([fixture(2,-90,step,north,0,1),fixture(2,-90+4*step,step,north,4,2)]);
assert.deepEqual(ordinary.longitudeChart,{westDeg:-90,eastDeg:-90+7*step,wrapsAntimeridian:false});
assert.equal(ordinary.sample(north,-90+3.5*step),plane(0,3.5));controls+=2;
assert.throws(()=>createRegionalHeightfieldMosaic([fixture(1,left,step,north,0,1),fixture(1,right,step,north,3,2,false,2)].map(f=>parseRegionalHeightfield(f.bytes))),/conflicting shared source node/);negatives++;
const bm=budget(),missingRanges=[await admit(a,bm),await admit(b,bm)];
try{const m=await createAsyncMaskedRegionalHeightfieldMosaic(missingRanges,bm);assert.deepEqual(await m.sampleBatch([[north-step,180],[north,180],[north-step,-180]]),[null,plane(0,3.5),null]);controls+=3;}
finally{missingRanges.forEach(r=>r.close());assert.equal(bm.stats().readers,0);}
// A single-sided region owns an exact signed antimeridian endpoint even without
// its opposite-side neighbour. Both conventional spellings identify the same
// physical node, but adjacent exterior positions must remain missing.
for(const side of [-180,180]){
 const west=side===180?180-3*step:-180,expected=plane(0,side===180?3:0);
 const f=fixture(2,west,step,north,0,1),legacy=parseRegionalHeightfield(fixture(1,west,step,north,0,1).bytes);
 const shared=budget(),range=await admit(f,shared);
 try{
  const async=await openAsyncMaskedRegionalHeightfield(range),mosaic=await createAsyncMaskedRegionalHeightfieldMosaic([range],shared);
  for(const reader of [legacy,createRegionalHeightfieldMosaic([legacy]),openMaskedRegionalHeightfield(f),createMaskedRegionalHeightfieldMosaic([f]),async,mosaic]){
   assert.equal(await reader.sample(north,side),expected);
   assert.equal(await reader.sample(north,-side),expected,'single-sided signed meridian alias');
   assert.equal(await reader.sample(north,-side+Math.sign(side)*step/2),null);
   assert.equal(await reader.sample(north,side+Math.sign(side)*step/2),null);controls+=4;
  }
  for(const reader of [openMaskedRegionalHeightfield(f),async,mosaic]){
   assert.deepEqual(await reader.sampleBatch([[north,side],[north,-side],[north,-side+Math.sign(side)*step/2]]),[expected,expected,null]);controls+=3;
  }
 }finally{range.close();assert.equal(shared.stats().readers,0);}
}
console.log('TERRAIN_ANTIMERIDIAN_MOSAIC_PASS',JSON.stringify({controls,negatives,layouts:4}));
