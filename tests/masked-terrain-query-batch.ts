/**
 * File: tests/masked-terrain-query-batch.ts — RHE2 locality regression.
 * L2 offline; owns independent synthetic byte fixtures and read counters.
 * Depends on ../src/world/maskedRegionalHeightfield.ts, maskedTerrainQueryBatch.ts,
 * node:assert/strict; consumed by scripts/validateGeometry.mjs.
 * CLI only, WGS84 degrees, source-datum metres. Independent sequential tile encoding;
 * verify scalar parity, original order, masks, cross-tile interpolation, batch bounds,
 * malformed inputs before I/O, and reduced reads on alternating tile access.
 * Deterministic; no network, permanent world writes, survey or browser acceptance.
 * R54 register, world-reconstruction.md, CHANGELOG.md. Experimental regression.
 */
import assert from 'node:assert/strict';
import {openMaskedRegionalHeightfield,type MaskedHeightfieldMeta} from '../src/world/maskedRegionalHeightfield.ts';
import {MAX_MASKED_TERRAIN_BATCH,type MaskedTerrainQuery} from '../src/world/maskedTerrainQueryBatch.ts';
const width=67,height=49,tileCells=16;
const bounds=[-10,-10+(height-1)/3600,179,179+(width-1)/3600] as const;
const value=(r:number,c:number)=>r===16&&c===16?null:r*10+c-400;
const meta:MaskedHeightfieldMeta={version:2,width,height,tileCells,bounds,encoding:'float32-masked-le',maxErrorM:.01,surfaceKind:'DTM',horizontalCrs:'EPSG:4326',verticalDatum:'EPSG:3855',verticalUnit:'m',verticalUnitEvidence:'band-tag',sourceRegistration:'Area',verticalDatumEvidence:'raster-tag',sourceSha256:'a'.repeat(64),sourceName:'fixture',sourceUri:'fixture',attribution:'fixture',productId:'fixture-v1',admission:'research-only'};
const header=new TextEncoder().encode(JSON.stringify(meta)),buffer=new ArrayBuffer(8+header.length+width*height*4),view=new DataView(buffer);
view.setUint32(0,0x52484532);view.setUint32(4,header.length,true);new Uint8Array(buffer,8,header.length).set(header);
// Independent sequential encoder, including partially filled final tile dimensions.
let offset=8+header.length;
for(let y=0;y<height;y+=tileCells)for(let x=0;x<width;x+=tileCells)for(let r=y;r<Math.min(y+tileCells,height);r++)for(let c=x;c<Math.min(x+tileCells,width);c++){
 const v=value(r,c);if(v===null)view.setUint32(offset,0x7fc00000,true);else view.setFloat32(offset,v,true);offset+=4;
}
const reader=()=>{
 let reads=0,bytes=0;
 const pack=openMaskedRegionalHeightfield({size:buffer.byteLength,read(o,n){reads++;bytes+=n;return buffer.slice(o,o+n);}},4);
 return {pack,stats:()=>({reads,bytes})};
};
const [south,north,west,east]=bounds;
const query=(r:number,c:number):MaskedTerrainQuery=>[r===height-1?south:north-r*(north-south)/(height-1),c===width-1?east:west+c*(east-west)/(width-1)];
const queries:MaskedTerrainQuery[]=[];
// Alternate between more tiles than the cache can retain, including cross-tile corners.
for(let i=0;i<64;i++)for(const [r,c] of [[0,0],[0,31],[32,0],[32,48],[16,16],[15.5,15.5],[48,66]])queries.push(query(r,c));
queries.push(query(16,15),query(15,16),[south-1,west],query(16,15.5));
const scalar=reader(),batch=reader();
const expected=queries.map(([lat,lon])=>scalar.pack.sample(lat,lon));
assert.deepEqual(batch.pack.sampleBatch(queries),expected);
assert.ok(batch.stats().reads<scalar.stats().reads);assert.ok(batch.stats().bytes<scalar.stats().bytes);
const firstBatch=batch.stats();
assert.deepEqual(batch.pack.sampleBatch([...queries].reverse()),[...expected].reverse());
assert.equal(expected[4],null);assert.equal(expected[5],null);assert.equal(expected.at(-2),null);assert.equal(expected.at(-1),null);
assert.equal(expected.at(-4),value(16,15));assert.equal(expected.at(-3),value(15,16));
// Empty and invalid batches cannot trigger data reads before the validation gate.
const bad=reader(),before=bad.stats();assert.deepEqual(bad.pack.sampleBatch([]),[]);
assert.deepEqual(bad.pack.sampleBatch([[south-1,west],[north,east+1]]),[null,null]);assert.deepEqual(bad.stats(),before);
for(const invalid of [[query(0,0),[NaN,0]],new Array(2),[[0]],[[,0]],new Array(MAX_MASKED_TERRAIN_BATCH+1).fill(query(0,0))]){
 assert.throws(()=>bad.pack.sampleBatch(invalid as MaskedTerrainQuery[]),RangeError);
 assert.deepEqual(bad.stats(),before);
}
const max=reader();assert.equal(max.pack.sampleBatch(new Array(MAX_MASKED_TERRAIN_BATCH).fill(query(0,0))).length,MAX_MASKED_TERRAIN_BATCH);
console.log('MASKED_QUERY_BATCH_PASS',JSON.stringify({queries:queries.length,scalar:scalar.stats(),batch:firstBatch,reverseCumulative:batch.stats(),negative:5,maxBatch:MAX_MASKED_TERRAIN_BATCH}));
