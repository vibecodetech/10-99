/**
 * File: tests/terrain-mixed-resolution.ts — explicit native resolution-tier controls.
 * L2/L3 regression; independent RHE2 binary fixtures, affine/coincident node
 * oracle and distinct fine-only detail. Depends on sync/async masked mosaics,
 * authenticated range/budget and async vertical adapter. Registered by
 * scripts/validateGeometry.mjs. WGS84 degrees, source metres, native indices.
 * Checks strict opt-in, nested resolution/phase, source compatibility, exact
 * overlap/mask comparisons, no hidden fallback, signed longitude and ordered
 * batch results. Errors propagate; caller closes all ranges; no persistent IO,
 * real publisher evidence, physics or visual/LOD acceptance. R73 register.
 */
import assert from 'node:assert/strict';
import {createMaskedRegionalHeightfieldMosaic as sync} from '../src/world/maskedRegionalHeightfieldMosaic.ts';
import {createAsyncMaskedRegionalHeightfieldMosaic as asyncMosaic} from '../src/world/asyncMaskedRegionalHeightfieldMosaic.ts';
import {openAuthenticatedTerrainRange} from '../src/world/authenticatedTerrainRange.ts';
import {sha256Hex} from '../src/world/authenticatedTerrainManifest.ts';
import {createTerrainStreamingBudget,type TerrainStreamingBudget} from '../src/world/terrainStreamingBudget.ts';
import {createAsyncEllipsoidalTerrainSampler} from '../src/world/asyncEllipsoidalTerrainSampler.ts';
import type {MaskedHeightfieldMeta} from '../src/world/maskedTerrainLayout.ts';
import type {ResolutionTiers} from '../src/world/maskedTerrainResolutionTiers.ts';

const unit=1/1024,chunk=65536;
const id=(n:number)=>n.toString(16).padStart(64,'0');
const base=(r:number,c:number)=>100+2*r+3*c;
const detail=(r:number,c:number)=>r%2!==0&&c%2!==0?8:0;
const canon=(lon:number)=>lon>180?lon-360:lon;
const budget=()=>createTerrainStreamingBudget({maxReaders:6,maxCacheBytes:6*chunk,maxActiveReads:6,maxReadBytes:12*chunk,maxActiveChunks:1,maxQueuedChunks:6,maxInFlightBytes:2*chunk});
type Fixture=ReturnType<typeof fixture>;
/** Encode actual native nodes directly in a single tile, with an independent
 * integer-coordinate oracle; no engine placement or interpolation used. */
function fixture(n:number,north:number,west:number,r0:number,c0:number,ratio:number,width:number,height:number,fn:(r:number,c:number)=>number|null=base,patch:Partial<MaskedHeightfieldMeta>={}){
 const w=canon(west+c0*unit),step=ratio*unit;
 const meta:MaskedHeightfieldMeta={version:2,width,height,bounds:[north-(r0+(height-1)*ratio)*unit,north-r0*unit,w,w+(width-1)*step],tileCells:16,encoding:'float32-masked-le',maxErrorM:.01,surfaceKind:'DTM',horizontalCrs:'EPSG:4326',verticalDatum:'EPSG:4979',verticalUnit:'m',verticalUnitEvidence:'band-tag',sourceRegistration:'Point',verticalDatumEvidence:'raster-tag',sourceSha256:id(n),sourceName:`fixture-${n}`,sourceUri:`fixture:${n}`,attribution:'independent nested lattice',productId:'fixture-v1',admission:'research-only',...patch};
 const header=new TextEncoder().encode(JSON.stringify(meta)),start=8+header.length,bytes=new ArrayBuffer(start+4*width*height),v=new DataView(bytes);
 v.setUint32(0,0x52484532);v.setUint32(4,header.length,true);new Uint8Array(bytes,8,header.length).set(header);
 for(let r=0;r<height;r++)for(let c=0;c<width;c++){
  const h=fn(r0+r*ratio,c0+c*ratio),o=start+4*(r*width+c);
  if(h===null)v.setUint32(o,0x7fc00000,true);else v.setFloat32(o,h,true);
 }
 return {bytes,size:bytes.byteLength,read:(o:number,n:number)=>bytes.slice(o,o+n)};
}
async function admit(f:Fixture,b:TerrainStreamingBudget){
 const sha=await sha256Hex(f.bytes),manifest=new TextEncoder().encode(JSON.stringify({version:1,size:f.size,chunkBytes:chunk,packSha256:sha,chunks:[sha]})).buffer;
 return openAuthenticatedTerrainRange(manifest,await sha256Hex(manifest),async(o,n)=>f.read(o,n),1,1,b);
}
let controls=0,negatives=0;
async function withRanges<T>(fs:readonly Fixture[],fn:(ranges:Awaited<ReturnType<typeof admit>>[],b:TerrainStreamingBudget)=>Promise<T>){
 const b=budget(),ranges=[] as Awaited<ReturnType<typeof admit>>[];
 try{for(const f of fs)ranges.push(await admit(f,b));return await fn(ranges,b);}
 finally{ranges.forEach(r=>r.close());assert.equal(b.stats().readers,0);assert.equal(b.stats().activeReads,0);}
}
/** Use real distinct finer nodes, but exact shared coarse nodes. */
const north=12,west=-90,coarse=fixture(1,north,west,0,0,2,5,5),fine=fixture(2,north,west,2,2,1,5,5,(r,c)=>base(r,c)+detail(r,c));
const policy:ResolutionTiers=[[id(2)],[id(1)]];
const query=(r:number,c:number):[number,number]=>[north-r*unit,west+c*unit];
function expected(r:number,c:number){
 if(r<0||c<0||r>8||c>8)return null;
 if(r<2||c<2||r>6||c>6)return base(r,c);
 // Independent bilinear weighting of the fine-only detail impulse.
 const y=Math.floor(r),x=Math.floor(c),fy=r-y,fx=c-x;
 return base(r,c)+detail(y,x)*(1-fy)*(1-fx)+detail(y,x+1)*(1-fy)*fx+detail(y+1,x)*fy*(1-fx)+detail(y+1,x+1)*fy*fx;
}
assert.throws(()=>sync([coarse,fine]),/incompatible native/);negatives++;
await withRanges([coarse,fine],async(ranges,b)=>{
 await assert.rejects(asyncMosaic(ranges,b),/incompatible native/);negatives++;
 const s=sync([coarse,fine],policy),reverse=sync([fine,coarse],policy),a=await asyncMosaic(ranges,b,undefined,policy);
 assert.equal(s.overlapComparisons,9);assert.equal(a.overlapComparisons,9);
 assert.deepEqual(a.resolutionTiers,policy);assert.ok(Object.isFrozen(a.resolutionTiers)&&Object.isFrozen(a.resolutionTiers![0]));
 const qs:[number,number][]=[],values:(number|null)[]=[];
 for(let r=-.5;r<=8.5;r+=.25)for(let c=-.5;c<=8.5;c+=.25){
  const q=query(r,c),v=expected(r,c);qs.push(q);values.push(v);
  for(const result of [s.sample(...q),reverse.sample(...q),await a.sample(...q)]){assert.equal(result,v);controls++;}
 }
 assert.deepEqual(await a.sampleBatch(qs),values);controls+=qs.length;
 assert.deepEqual(await a.sampleBatch([...qs].reverse()),[...values].reverse());controls+=qs.length;
 // Actual async vertical consumer must preserve selected native result.
 const normalized=createAsyncEllipsoidalTerrainSampler(a);
 assert.deepEqual(await normalized.sampleBatch([query(3,3),query(1,1)]),[123,105]);controls+=2;
 const cancelled=new AbortController();cancelled.abort();await assert.rejects(a.sampleBatch(qs,cancelled.signal),{name:'AbortError'});negatives++;
 await assert.rejects(a.sampleBatch([[north,west],[NaN,west]]),RangeError);negatives++;
 const inFlight=a.sampleBatch(qs);await assert.rejects(a.sampleBatch(qs),/active batch/);negatives++;await inFlight;
 ranges[0].close();await assert.rejects(a.sample(...query(3,3)),{name:'AbortError'});negatives++;
});
// Fine native masks are not silently replaced by available coarse values.
const masked=fixture(2,north,west,2,2,1,5,5,(r,c)=>r===3&&c===3?null:base(r,c));
await withRanges([coarse,masked],async(ranges,b)=>{
 const a=await asyncMosaic(ranges,b,undefined,policy),s=sync([coarse,masked],policy);
 for(const [r,c,v] of [[3,3,null],[3.5,3.5,null],[2,2,110],[1,1,105]] as const){assert.equal(s.sample(...query(r,c)),v);assert.equal(await a.sample(...query(r,c)),v);controls+=2;}
});
// A partial high-tier stencil in a geometric hole cannot borrow coarse nodes.
const f1=fixture(2,north,west,2,0,1,3,5),f2=fixture(3,north,west,2,6,1,3,5),gaps=[[id(2),id(3)],[id(1)]];
await withRanges([coarse,f1,f2],async(ranges,b)=>{
 const s=sync([coarse,f1,f2],gaps),a=await asyncMosaic(ranges,b,undefined,gaps);
 for(const [r,c,v] of [[3,2.5,null],[3,4,118],[3,5.5,null],[3,1,109],[3,7,127]] as const){assert.equal(s.sample(...query(r,c)),v);assert.equal(await a.sample(...query(r,c)),v);controls+=2;}
});
// Signed meridian: a coarse eastern pack and finer western pack share the
// exact endpoint. Fine priority at either spelling must not depend on order.
const w=180-8*unit,ca=fixture(1,north,w,0,0,2,5,5),fa=fixture(2,north,-180,0,0,1,5,5,(r,c)=>base(r,c+8)+detail(r,c));
await withRanges([ca,fa],async(ranges,b)=>{
 const s=sync([ca,fa],policy),a=await asyncMosaic(ranges,b,undefined,policy);
 assert.equal(a.overlapComparisons,3);
 for(const [lat,lon,v] of [[north,180,124],[north,-180,124],[north-unit,-180+unit,137],[north-unit,180-unit,123]] as const){assert.equal(s.sample(lat,lon),v);assert.equal(await a.sample(lat,lon),v);controls+=2;}
});
// Explicit policy rejects nonnested grids, phases, source conflicts and bad partitions.
for(const [f,p] of [
 [fine,[[id(1)],[id(2)]]], [fine,[[id(2)],[id(3)]]], [fine,[[id(2)],[id(2)]]],
 [fixture(2,north,west,2,2,1,5,5,(r,c)=>base(r,c)+1),policy],
 [fixture(2,north,west,2,2,1,5,5,(r,c)=>r===2&&c===2?null:base(r,c)),policy],
 [fixture(2,north,west+unit/2,2,2,1,5,5),policy],
 [fixture(2,north,west,2,2,1.5,3,3),policy],
 [fixture(2,north,west,2,2,1,5,5,base,{productId:'other'}),policy],
 [fixture(2,north,west,2,2,1,5,5,base,{verticalDatum:'EPSG:3855'}),policy],
] as const){
 assert.throws(()=>sync([coarse,f],p),RangeError);negatives++;
 await withRanges([coarse,f],async(ranges,b)=>{await assert.rejects(asyncMosaic(ranges,b,undefined,p),RangeError);negatives++;});
}
// The policy is captured before any authenticated read awaits, and the
// registered scalar/batch API is never allowed to consume a hostile iterator.
const mutable=[[id(2)],[id(1)]];
await withRanges([coarse,fine],async(ranges,b)=>{
 const opening=asyncMosaic(ranges,b,undefined,mutable);mutable.reverse();
 const a=await opening;assert.equal(await a.sample(...query(3,3)),123);controls++;
});
const noIterator=[coarse,fine];Object.defineProperty(noIterator,Symbol.iterator,{value:()=>{throw Error('unexpected iterator');}});
assert.equal(sync(noIterator,policy).sample(...query(3,3)),123);controls++;
// Missing values on *both* shared nodes are admitted but remain missing.
const cm=fixture(1,north,west,0,0,2,5,5,(r,c)=>r===2&&c===2?null:base(r,c));
const fm=fixture(2,north,west,2,2,1,5,5,(r,c)=>r===2&&c===2?null:base(r,c));
await withRanges([cm,fm],async(ranges,b)=>{
 const a=await asyncMosaic(ranges,b,undefined,policy),s=sync([cm,fm],policy);
 assert.equal(s.sample(...query(2,2)),null);assert.equal(await a.sample(...query(2,2)),null);controls+=2;
});
console.log('TERRAIN_MIXED_RESOLUTION_PASS',JSON.stringify({controls,negatives,policy:'explicit-nested-exact-shared-nodes'}));
