/**
 * File: tests/terrain-periodic-seam.ts — full-span native mosaic endpoint ownership.
 * L2/L3 research regression; independent RHE1/RHE2 byte encodings and piecewise
 * affine oracle. Depends on native parsers/mosaics, authenticated manifest/range
 * and shared streaming budget. Consumer scripts/validateGeometry.mjs.
 * WGS84 degrees, integer native node indices, source metres. Tests duplicate
 * signed endpoints, partial latitude ownership, mask conflicts, self-overlap,
 * canonical ordering, batch parity, missing interior coverage, and R75 one-cell
 * trimmed closure, nonintegral period, edge masks and true gaps; R76 standalone
 * closure and raw-address isolation. No survey,
 * polar topology, mixed-resolution seam or live physical acceptance.
 * Deterministic CLI; assertion failure propagates. R74 register.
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
import {createTerrainStreamingBudget} from '../src/world/terrainStreamingBudget.ts';
import {placeNativeTerrainPacks} from '../src/world/nativeTerrainMosaicGrid.ts';
import type {MaskedHeightfieldMeta} from '../src/world/maskedTerrainLayout.ts';
import {planMaskedTerrainBatch} from '../src/world/maskedTerrainQueryBatch.ts';
import {planNativeLongitudeSampling} from '../src/world/nativeTerrainPeriodicAxis.ts';
const chunk=65536,north=12,step=60;
// Continuous periodic longitude profile, independent of engine placement.
const oracle=(lat:number,lon:number)=>-20+3*(north-lat)+(180-Math.abs(lon))/12;
function fixture(version:1|2,west:number,east:number,top:number,id:number,defect:'none'|'bias'|'mask'='none',spacing=step,badLongitude=180){
 const width=(east-west)/spacing+1,height=4;
 const common={width,height,bounds:[top-3,top,west,east] as const,tileCells:16,surfaceKind:'DTM' as const,verticalDatum:'EPSG:3855',horizontalCrs:'EPSG:4326' as const,sourceSha256:id.toString(16).padStart(64,'0'),sourceName:`periodic-${id}`,sourceUri:`fixture:${id}`,attribution:'independent periodic fixture',admission:'research-only' as const};
 const meta:RegionalHeightfieldMeta|MaskedHeightfieldMeta=version===1?{...common,version:1,minHeight:-100,step:1,maxErrorM:.5}:{...common,version:2,encoding:'float32-masked-le',maxErrorM:.01,verticalUnit:'m',verticalUnitEvidence:'band-tag',sourceRegistration:'Area',verticalDatumEvidence:'raster-tag',productId:'periodic-v1'};
 const header=new TextEncoder().encode(JSON.stringify(meta)),start=8+header.length,bytes=new ArrayBuffer(start+width*height*(version===1?2:4)),view=new DataView(bytes);
 view.setUint32(0,version===1?0x52484531:0x52484532);view.setUint32(4,header.length,true);new Uint8Array(bytes,8,header.length).set(header);
 // Modify only the +180 physical seam, leaving ordinary overlap at zero intact.
 for(let r=0;r<height;r++)for(let c=0;c<width;c++){
  const lon=west+c*spacing,i=version===1?r*width+c:Math.floor(c/16)*16*height+r*Math.min(16,width-Math.floor(c/16)*16)+c%16,bad=lon===badLongitude&&r===1,h=oracle(top-r,lon)+(bad&&defect==='bias'?3:0);
  if(version===1)view.setUint16(start+2*i,h+100,true);
  else if(bad&&defect==='mask')view.setUint32(start+4*i,0x7fc00000,true);
  else view.setFloat32(start+4*i,h,true);
 }
 return {bytes,size:bytes.byteLength,read:(o:number,n:number)=>bytes.slice(o,o+n)};
}
type Fixture=ReturnType<typeof fixture>;
const budget=()=>createTerrainStreamingBudget({maxReaders:4,maxCacheBytes:4*chunk,maxActiveReads:4,maxReadBytes:8*chunk,maxActiveChunks:1,maxQueuedChunks:4,maxInFlightBytes:2*chunk});
async function withRanges<T>(fixtures:readonly Fixture[],run:(ranges:Awaited<ReturnType<typeof openAuthenticatedTerrainRange>>[],b:ReturnType<typeof budget>)=>Promise<T>){
 const b=budget(),ranges:Awaited<ReturnType<typeof openAuthenticatedTerrainRange>>[]=[];
 try{
  for(const f of fixtures){const hash=await sha256Hex(f.bytes),d=new TextEncoder().encode(JSON.stringify({version:1,size:f.size,chunkBytes:chunk,packSha256:hash,chunks:[hash]})).buffer;ranges.push(await openAuthenticatedTerrainRange(d,await sha256Hex(d),async(o,n)=>f.read(o,n),1,1,b));}
  return await run(ranges,b);
 }finally{ranges.forEach(r=>r.close());assert.equal(b.stats().readers,0);}
}
let positive=0,negative=0;
// Latitude-offset packs leave a valid signed endpoint on only one side of the
// seam for the outer rows. Both signs must access the same physical node.
for(const one of [false,true]){
 const args:readonly (readonly [number,number,number,number])[]=one?[[-180,180,12,1]]:[[-180,0,12,2],[0,180,11,1]];
 const masked=args.map(a=>fixture(2,...a)),legacy=args.map(a=>parseRegionalHeightfield(fixture(1,...a).bytes));
 const sync=createMaskedRegionalHeightfieldMosaic(masked),rev=createMaskedRegionalHeightfieldMosaic([...masked].reverse()),rhe1=createRegionalHeightfieldMosaic(legacy);
 await withRanges(masked,async(ranges,b)=>{
  const async=await createAsyncMaskedRegionalHeightfieldMosaic(ranges,b),reversed=await createAsyncMaskedRegionalHeightfieldMosaic([...ranges].reverse(),b);
  const queries:[number,number][]=[],expected:(number|null)[]=[];
  for(let lat=one?9:8;lat<=12;lat+=.25)for(let lon=-180;lon<=180;lon+=15){
   // Union ownership is only expanded at the coincident signed endpoints.
   const covered=one||Math.abs(lon)===180||(lon<0?lat>=9:lon>0?lat<=11:true);
   const want=covered?oracle(lat,lon):null;queries.push([lat,lon]);expected.push(want);
   for(const value of [sync.sample(lat,lon),rev.sample(lat,lon),rhe1.sample(lat,lon),await async.sample(lat,lon),await reversed.sample(lat,lon)]){
    assert.equal(value,want,`periodic ${one} ${lat} ${lon}`);positive++;
   }
  }
  assert.deepEqual(await async.sampleBatch(queries),expected);assert.deepEqual(await reversed.sampleBatch([...queries].reverse()),[...expected].reverse());positive+=2*queries.length;
  assert.equal(async.overlapComparisons,one?4:6);positive++;
  assert.equal(await async.sample(12.1,180),null);assert.equal(await async.sample(12,181),null);positive+=2;
 });
}
// Reject conflicts between two packs and between endpoints of a single pack.
for(const one of [false,true])for(const defect of ['bias','mask'] as const){
 const args:readonly (readonly [number,number,number,number])[]=one?[[-180,180,12,1]]:[[-180,0,12,2],[0,180,12,1]];
 const sources=args.map(a=>fixture(2,...a,defect));
 assert.throws(()=>createMaskedRegionalHeightfieldMosaic(sources),/conflicting shared source node/);negative++;
 await withRanges(sources,async(ranges,b)=>{await assert.rejects(createAsyncMaskedRegionalHeightfieldMosaic(ranges,b),/conflicting shared source node/);negative++;});
 if(defect==='bias'){assert.throws(()=>createRegionalHeightfieldMosaic(args.map(a=>parseRegionalHeightfield(fixture(1,...a,defect).bytes))),/conflicting shared source node/);negative++;}
}
// A broad chart can contain the seam while the central longitude is uncovered.
const gap=createMaskedRegionalHeightfieldMosaic([fixture(2,-180,-120,12,1),fixture(2,60,180,12,2)]);
assert.equal(gap.sample(12,180),oracle(12,180));assert.equal(gap.sample(12,-180),oracle(12,-180));assert.equal(gap.sample(12,0),null);positive+=3;
// Standalone samplers also enforce the signed-endpoint contract, but their
// raw native node APIs remain available to mosaic admission and diagnostics.
for(const defect of ['bias','mask'] as const){
 const f=fixture(2,-180,180,12,1,defect),reader=openMaskedRegionalHeightfield(f);
 assert.equal(reader.sample(11,0),oracle(11,0));positive++;
 for(const lon of [-180,180,179.5,-179.5]){assert.throws(()=>reader.sample(11,lon),/conflicting shared source node/);negative++;}
 assert.throws(()=>reader.sampleBatch([[12,0],[11,180]]),/conflicting shared source node/);negative++;
 await withRanges([f],async(ranges)=>{
  const a=await openAsyncMaskedRegionalHeightfield(ranges[0]);assert.equal(await a.sample(11,0),oracle(11,0));positive++;
  for(const lon of [-180,180,179.5,-179.5]){await assert.rejects(a.sample(11,lon),/conflicting shared source node/);negative++;}
  await assert.rejects(a.sampleBatch([[12,0],[11,-180]]),/conflicting shared source node/);negative++;
 });
}
console.log('TERRAIN_PERIODIC_SEAM_PASS',JSON.stringify({positive,negative,fullSpan:true,partialLatitude:true}));

// R75: a globally aligned sample-centre lattice may have no stored node at
// either signed meridian. The missing chart interval is one native cell, not
// missing source terrain: its two contributing nodes are physically adjacent.
let trimmedControls=0;
const trimmedExpected=(lat:number,lon:number)=>{
 const lifted=lon<=-156?lon+360:lon;
 const f=(lifted-144)/60;
 return oracle(lat,144)*(1-f)+oracle(lat,-156)*f;
};
for(const one of [true,false]){
 const args:readonly (readonly [number,number,number,number])[]=one?[[-156,144,12,1]]:[[-156,24,12,2],[24,144,11,1]];
 const sources=args.map(a=>fixture(2,...a)),rhe1=createRegionalHeightfieldMosaic(args.map(a=>parseRegionalHeightfield(fixture(1,...a).bytes))),sync=createMaskedRegionalHeightfieldMosaic(sources);
 await withRanges(sources,async(ranges,b)=>{
  const a=await createAsyncMaskedRegionalHeightfieldMosaic(ranges,b),rev=await createAsyncMaskedRegionalHeightfieldMosaic([...ranges].reverse(),b),queries:[number,number][]=[],expected:(number|null)[]=[];
  for(let lat=8;lat<=12;lat+=.25)for(const lon of [144,150,165,179.5,180,-180,-179.5,-165,-156]){
   const covered=one?lat>=9:lon===144?lat<=11:lon===-156?lat>=9:lat>=9&&lat<=11;
   const want=covered?trimmedExpected(lat,lon):null;
   queries.push([lat,lon]);expected.push(want);
   for(const result of [rhe1.sample(lat,lon),sync.sample(lat,lon),await a.sample(lat,lon),await rev.sample(lat,lon)]){
    if(want===null)assert.equal(result,null);else assert.ok(result!==null&&Math.abs(result-want)<1e-9,`trimmed ${one} ${lat} ${lon}: ${result} != ${want}`);trimmedControls++;
   }
  }
  const batch=await a.sampleBatch(queries);
  for(let i=0;i<batch.length;i++){const want=expected[i];if(want===null)assert.equal(batch[i],null);else assert.ok(batch[i]!==null&&Math.abs(batch[i]!-want)<1e-9);trimmedControls++;}
  assert.equal(a.overlapComparisons,one?0:3);trimmedControls++;
  for(const m of [rhe1,sync,a,rev]){
   assert.deepEqual(m.longitudeChart,{westDeg:-156,eastDeg:204,wrapsAntimeridian:true});
   assert.equal(m.bounds[3],144);trimmedControls+=2;
  }
 });
}
// A two-cell gap is genuinely missing terrain, not a periodic interpolation
// invitation.
const trimmedGap=createMaskedRegionalHeightfieldMosaic([fixture(2,-156,84,12,1)]);
assert.equal(trimmedGap.sample(10,180),null);trimmedControls++;
// A nonintegral global period cannot close a cell, even when coverage is broad.
const nonintegral=createMaskedRegionalHeightfieldMosaic([fixture(2,-156,144,12,1,'none',75)]);
assert.equal(nonintegral.sample(10,180),null);trimmedControls++;
// A masked contributing edge node invalidates the whole seam interpolation;
// neighboring valid rows still interpolate and do not borrow from the mask.
const maskedEdge=fixture(2,-156,144,12,1,'mask',60,144);
const m=createMaskedRegionalHeightfieldMosaic([maskedEdge]);
await withRanges([maskedEdge],async(ranges,b)=>{
 const a=await createAsyncMaskedRegionalHeightfieldMosaic(ranges,b);
 for(const [lat,lon] of [[11,180],[11,-180],[11.5,179.5],[11,-156],[12,180]]){
  const want=lat===11&&lon===-156?oracle(lat,lon):lat===12?trimmedExpected(lat,lon):null;
  for(const value of [m.sample(lat,lon),await a.sample(lat,lon)]){
   if(want===null)assert.equal(value,null);else assert.ok(value!==null&&Math.abs(value-want)<1e-9);trimmedControls++;
  }
 }
});
// A sparse one-arcsecond world lattice verifies real-scale index arithmetic
// without allocating 1,296,000 columns or manufacturing the absent interior.
const arc=1/3600,w=-180+arc/2,e=180-arc/2;
const chartPack=(a:number,b:number)=>({meta:{bounds:[0,1,a,b] as const,width:3601,height:3601}});
const chart=placeNativeTerrainPacks([chartPack(w,w+1),chartPack(-60+arc/2,-59+arc/2),chartPack(60+arc/2,61+arc/2),chartPack(e-1,e)],message=>{throw Error(message);});
assert.equal(chart.period,1296000);
assert.deepEqual(chart.locate(.5,180),[1295999.5,1800]);
assert.deepEqual(chart.locate(.5,-180),[1295999.5,1800]);trimmedControls+=3;
console.log('TERRAIN_TRIMMED_PERIODIC_PASS',JSON.stringify({trimmedControls}));

// R76: a single proved one-cell trimmed global source must not depend on a
// mosaic wrapper to resolve the same native periodic cell. Raw nodes remain
// unaliased; the geographical query is the sole owner of virtual placement.
let standaloneControls=0;
for(const west of [-156,-180]){
 const east=west+300,src=fixture(2,west,east,12,1),sync=openMaskedRegionalHeightfield(src),legacy=parseRegionalHeightfield(fixture(1,west,east,12,1).bytes);
 // RHE1 is quantized to integer metres by this fixture. Use decoded original
 // edge samples for its independent oracle, not another reader's interpolation.
 const expected=(lat:number,lon:number,quantized:boolean)=>{
  const r=Math.floor(12-lat),fy=12-lat-r,fx=((lon<west?lon+360:lon)-east)/60;
  const at=(row:number,x:number)=>quantized?Math.floor(oracle(12-row,x)):Math.fround(oracle(12-row,x));
  const line=(row:number)=>at(row,east)*(1-fx)+at(row,west)*fx;
  return line(r)*(1-fy)+line(Math.min(3,r+1))*fy;
 };
 await withRanges([src],async ranges=>{
  const a=await openAsyncMaskedRegionalHeightfield(ranges[0]);
  const queries:[number,number][]=[];
  for(const lat of [9,9.25,10,11.5,12])for(const lon of [east,east+15,179.5,180,-180,...(west===-156?[-179.5,-165]:[]),west]){
   // The exact western endpoint is the first stored sample, equivalent to the
   // virtual final sample of the closing cell.
   const want=expected(lat,lon===west?west+360:lon,false),wantLegacy=expected(lat,lon===west?west+360:lon,true);
   for(const value of [sync.sample(lat,lon),await a.sample(lat,lon)]){
    assert.ok(value!==null&&Math.abs(value-want)<1e-9,`standalone trimmed ${lat},${lon}: ${value} != ${want}`);standaloneControls++;
   }
   const old=legacy.sample(lat,lon);assert.ok(old!==null&&Math.abs(old-wantLegacy)<1e-9);standaloneControls++;
   queries.push([lat,lon]);
  }
  const bs=sync.sampleBatch(queries),ba=await a.sampleBatch([...queries].reverse());
  for(let i=0;i<queries.length;i++){
   const [lat,lon]=queries[i],want=expected(lat,lon===west?west+360:lon,false);
   assert.ok(bs[i]!==null&&Math.abs(bs[i]!-want)<1e-9);assert.ok(ba[queries.length-1-i]!==null&&Math.abs(ba[queries.length-1-i]!-want)<1e-9);standaloneControls+=2;
  }
  // Raw addressing does not expose the virtual column, even at an exact alias.
  assert.throws(()=>legacy.node(0,6));assert.throws(()=>sync.node(0,6));await assert.rejects(a.node(0,6));assert.throws(()=>a.chunkIndex(0,6));standaloneControls+=4;
  for(const [lat,lon] of [[8,180],[13,-180],[11,181],[11,-181]]){
   assert.equal(legacy.sample(lat,lon),null);assert.equal(sync.sample(lat,lon),null);assert.equal(await a.sample(lat,lon),null);standaloneControls+=3;
  }
 });
}
for(const [west,east,spacing] of [[-156,84,60],[-156,144,75]]){
 const src=fixture(2,west,east,12,1,'none',spacing),sync=openMaskedRegionalHeightfield(src),legacy=parseRegionalHeightfield(fixture(1,west,east,12,1,'none',spacing).bytes);
 await withRanges([src],async ranges=>{
  const a=await openAsyncMaskedRegionalHeightfield(ranges[0]);
  for(const lon of [180,-180]){assert.equal(sync.sample(11,lon),null);assert.equal(legacy.sample(11,lon),null);assert.equal(await a.sample(11,lon),null);standaloneControls+=3;}
 });
}
const standaloneMask=fixture(2,-156,144,12,1,'mask',60,144),standaloneMasked=openMaskedRegionalHeightfield(standaloneMask);
await withRanges([standaloneMask],async ranges=>{
 const a=await openAsyncMaskedRegionalHeightfield(ranges[0]);
 const queries:readonly (readonly [number,number])[]=[[11,180],[11,-180],[11.5,179.5],[11,-156],[12,180]];
 const expected=queries.map(([lat,lon])=>lat===11&&lon===-156?oracle(lat,lon):lat===12?trimmedExpected(lat,lon):null);
 for(let i=0;i<queries.length;i++)for(const value of [standaloneMasked.sample(...queries[i]),await a.sample(...queries[i])]){
  const want=expected[i];if(want===null)assert.equal(value,null);else assert.ok(value!==null&&Math.abs(value-want)<1e-9);standaloneControls++;
 }
 for(const batch of [standaloneMasked.sampleBatch(queries),await a.sampleBatch(queries)])for(let i=0;i<batch.length;i++){
  const want=expected[i];if(want===null)assert.equal(batch[i],null);else assert.ok(batch[i]!==null&&Math.abs(batch[i]!-want)<1e-9);standaloneControls++;
 }
});
// An exact virtual endpoint at a tile boundary must use the actual first tile,
// not the index of an imaginary tile. Exercise multi-tile raw storage too.
for(const width of [16,32]){
 const west=-180,spacing=360/width,east=180-spacing,src=fixture(2,west,east,12,1,'none',spacing),sync=openMaskedRegionalHeightfield(src);
 const expected=(lat:number,lon:number)=>{
  const f=(lon-east)/spacing;
  return Math.fround(oracle(lat,east))*(1-f)+Math.fround(oracle(lat,west))*f;
 };
 const queries:readonly (readonly [number,number])[]=[[11,180],[11,-180],[11,east],[11,east+spacing/2]];
 const want=[oracle(11,-180),oracle(11,-180),expected(11,east),expected(11,east+spacing/2)];
 await withRanges([src],async ranges=>{
  const a=await openAsyncMaskedRegionalHeightfield(ranges[0]);
  assert.deepEqual(sync.sampleBatch(queries),want);assert.deepEqual(await a.sampleBatch(queries),want);standaloneControls+=2*queries.length;
  assert.equal(sync.node(1,width-1),Math.fround(oracle(11,east)));assert.equal(await a.node(1,width-1),Math.fround(oracle(11,east)));standaloneControls+=2;
 });
 const longitude=planNativeLongitudeSampling(west,east,width),plan=planMaskedTerrainBatch(queries,16,Math.ceil(width/16),(lat,lon)=>[longitude.locate(lon)!,12-lat],longitude.storageColumn);
 assert.equal(plan.pending.find(p=>p.index===0)?.tile,0);standaloneControls++;
}
console.log('TERRAIN_STANDALONE_TRIMMED_PASS',JSON.stringify({standaloneControls}));
