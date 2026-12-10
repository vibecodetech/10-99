/**
 * File: tests/terrain-polar-ownership.ts — native exact-pole regression.
 * L2/L3 research; independent byte fixtures and physical pole invariance.
 * Depends on regionalHeightfield.ts, regionalHeightfieldMosaic.ts,
 * maskedRegionalHeightfield.ts, asyncMaskedRegionalHeightfield.ts and their
 * mosaics, authenticatedTerrainRange.ts, authenticatedTerrainManifest.ts,
 * terrainStreamingBudget.ts. Consumer scripts/validateGeometry.mjs.
 * WGS84 degrees, source metres, raw native sample indices; no real survey or
 * live terrain claim. Assertions fail explicitly; immutable in-memory inputs.
 * R77 register and world-reconstruction.md. Experimental.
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
import {nativePoleNodeChecks,MAX_NATIVE_TERRAIN_NODES} from '../src/world/nativeTerrainPolarRows.ts';
import type {MaskedHeightfieldMeta} from '../src/world/maskedTerrainLayout.ts';
const chunk=65536;
/** Encode small independent point-node grids, including deliberately contradictory pole rows. */
function fixture(version:1|2,west:number,east:number,pole:90|-90,id:number,defect:'none'|'bias'|'mask'|'allMissing'='none',spacing=1,base=20){
 const width=(east-west)/spacing+1,height=4,top=pole===90?90:-90+3*spacing;
 const common={width,height,bounds:[top-3*spacing,top,west,east] as const,tileCells:16,surfaceKind:'DTM' as const,verticalDatum:'EPSG:3855',horizontalCrs:'EPSG:4326' as const,sourceSha256:id.toString(16).padStart(64,'0'),sourceName:`polar-${id}`,sourceUri:`fixture:${id}`,attribution:'independent polar fixture',admission:'research-only' as const};
 const meta:RegionalHeightfieldMeta|MaskedHeightfieldMeta=version===1?{...common,version:1,minHeight:-100,step:1,maxErrorM:.5}:{...common,version:2,encoding:'float32-masked-le',maxErrorM:.01,verticalUnit:'m',verticalUnitEvidence:'band-tag',sourceRegistration:'Point',verticalDatumEvidence:'raster-tag',productId:'polar-v1'};
 const h=new TextEncoder().encode(JSON.stringify(meta)),start=8+h.length,bytes=new ArrayBuffer(start+width*height*(version===1?2:4)),view=new DataView(bytes);
 view.setUint32(0,version===1?0x52484531:0x52484532);view.setUint32(4,h.length,true);new Uint8Array(bytes,8,h.length).set(h);
 for(let r=0;r<height;r++)for(let c=0;c<width;c++){
  const atPole=top-r*spacing===pole,lon=west+c*spacing,v=atPole?base+(defect==='bias'&&c===1?3:0):base+2*Math.abs(pole-(top-r*spacing))+lon;
  const i=r*width+c;
  if(version===1)view.setUint16(start+2*i,v+100,true);
  else if(atPole&&(defect==='allMissing'||(defect==='mask'&&c===1)))view.setUint32(start+4*i,0x7fc00000,true);
  else view.setFloat32(start+4*i,v,true);
 }
 return {bytes,size:bytes.byteLength,read:(o:number,n:number)=>bytes.slice(o,o+n),meta};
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
let controls=0,negatives=0;
for(const pole of [90,-90] as const){
 const f=fixture(2,0,3,pole,1),g=fixture(2,8,11,pole,2);
 const standalone=openMaskedRegionalHeightfield(f),legacy=parseRegionalHeightfield(fixture(1,0,3,pole,1).bytes);
 const mosaic=createMaskedRegionalHeightfieldMosaic([g,f]),rhe1=createRegionalHeightfieldMosaic([parseRegionalHeightfield(fixture(1,8,11,pole,2).bytes),legacy]);
 await withRanges([f,g],async(ranges,b)=>{
  const reader=await openAsyncMaskedRegionalHeightfield(ranges[0]),a=await createAsyncMaskedRegionalHeightfieldMosaic(ranges,b);
  const queries:[number,number][]=[];
  for(let lon=-180;lon<=180;lon+=7.5){
   queries.push([pole,lon]);
   for(const actual of [standalone.sample(pole,lon),legacy.sample(pole,lon),mosaic.sample(pole,lon),rhe1.sample(pole,lon),await reader.sample(pole,lon),await a.sample(pole,lon)]){assert.equal(actual,20,`exact pole ${pole} ${lon}`);controls++;}
  }
  for(const values of [standalone.sampleBatch(queries),await reader.sampleBatch(queries),await a.sampleBatch(queries)]){assert.deepEqual(values,queries.map(()=>20));controls+=queries.length;}
  for(const lon of [-180,5,180]){const lat=pole-Math.sign(pole)*.5;assert.equal(mosaic.sample(lat,lon),null);assert.equal(await a.sample(lat,lon),null);controls+=2;}
  const near=pole-Math.sign(pole)*.5;
  for(const value of [standalone.sample(near,1),legacy.sample(near,1),mosaic.sample(near,1),rhe1.sample(near,1),await reader.sample(near,1),await a.sample(near,1)]){assert.equal(value,21.5);controls++;}
  assert.equal(standalone.node(pole===90?0:3,3),20);assert.equal(await reader.node(pole===90?0:3,3),20);controls+=2;
  assert.equal(standalone.sample(pole,181),null);assert.equal(await reader.sample(pole,-181),null);controls+=2;
 });
 // A raw row contradiction cannot be disguised as a different geographic point.
 for(const defect of ['bias','mask'] as const){
  const bad=fixture(2,0,3,pole,1,defect);
  assert.throws(()=>openMaskedRegionalHeightfield(bad),/polar/);negatives++;
  await withRanges([bad],async(ranges)=>{await assert.rejects(openAsyncMaskedRegionalHeightfield(ranges[0]),/polar/);negatives++;});
 }
 assert.throws(()=>parseRegionalHeightfield(fixture(1,0,3,pole,1,'bias').bytes),/polar/);negatives++;
 for(const defect of ['none','allMissing'] as const){
  const bad=fixture(2,8,11,pole,2,defect,1,30);
  assert.throws(()=>createMaskedRegionalHeightfieldMosaic([f,bad]),/conflicting shared source node/);negatives++;
  await withRanges([f,bad],async(ranges,b)=>{await assert.rejects(createAsyncMaskedRegionalHeightfieldMosaic(ranges,b),/conflicting shared source node/);negatives++;});
 }
 assert.throws(()=>createRegionalHeightfieldMosaic([legacy,parseRegionalHeightfield(fixture(1,8,11,pole,2,'none',1,30).bytes)]),/conflicting shared source node/);negatives++;
 const missing=fixture(2,0,3,pole,1,'allMissing');assert.equal(openMaskedRegionalHeightfield(missing).sample(pole,100),null);controls++;
 // Cross-tier disjoint longitude sectors still share the physical pole.
 const fine=fixture(2,0,3,pole,1),coarse=fixture(2,8,14,pole,2,'none',2),tiers=[[fine.meta.sourceSha256],[coarse.meta.sourceSha256]];
 assert.equal(createMaskedRegionalHeightfieldMosaic([coarse,fine],tiers).sample(pole,180),20);controls++;
 await withRanges([fine,coarse],async(ranges,b)=>{const mixed=await createAsyncMaskedRegionalHeightfieldMosaic(ranges,b,undefined,tiers);assert.equal(await mixed.sample(pole,180),20);assert.deepEqual(await mixed.sampleBatch([[pole,-180],[pole,180]]),[20,20]);controls+=3;});
 const conflict=fixture(2,8,14,pole,2,'none',2,30);
 assert.throws(()=>createMaskedRegionalHeightfieldMosaic([fine,conflict],tiers),/conflicting cross-resolution/);negatives++;
 await withRanges([fine,conflict],async(ranges,b)=>{await assert.rejects(createAsyncMaskedRegionalHeightfieldMosaic(ranges,b,undefined,tiers),/conflicting cross-resolution/);negatives++;});
}
// R78 replaces the separate row cap with the existing native pack work bound.
const rejectBudget=(s:string):never=>{throw new RangeError(s);};
assert.equal(nativePoleNodeChecks({bounds:[89,90,-180,180],width:MAX_NATIVE_TERRAIN_NODES/2,height:2},rejectBudget).length,1);controls++;
assert.throws(()=>nativePoleNodeChecks({bounds:[89,90,-180,180],width:MAX_NATIVE_TERRAIN_NODES/2+1,height:2},rejectBudget),/polar validation budget/);negatives++;
assert.throws(()=>nativePoleNodeChecks({bounds:[-90,90,-180,180],width:MAX_NATIVE_TERRAIN_NODES/2+1,height:2},rejectBudget),/polar validation budget/);negatives++;
assert.equal(nativePoleNodeChecks({bounds:[-89,89,-180,180],width:MAX_NATIVE_TERRAIN_NODES/2,height:2},rejectBudget).length,0);controls++;
console.log('TERRAIN_POLAR_OWNERSHIP_PASS',JSON.stringify({controls,negatives}));
