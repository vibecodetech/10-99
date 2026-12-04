/** File: tests/masked-regional-heightfield.ts — independent RHE2 range-reader regression.
 * Engineering L2 offline; depends on ../src/world/maskedRegionalHeightfield.ts and node:assert.
 * Consumer R50 scoped validation; synthetic global nonwrapping charts, source metres.
 * Owns independent encoded fixtures and range instrumentation, no production data.
 * Checks partial tiles, mask propagation, exact edge queries, eviction, malformed input.
 * R50/R51 registers and world-reconstruction.md; experimental. */
import assert from 'node:assert/strict';
import {openMaskedRegionalHeightfield,type MaskedHeightfieldMeta} from '../src/world/maskedRegionalHeightfield.ts';
const w=35,h=19,c=16;
const value=(r:number,k:number):number|null=>(r===16&&k===16)||(k>=32)?null:r*10+k-75;
const make=(bounds:MaskedHeightfieldMeta['bounds'],overrides:Partial<MaskedHeightfieldMeta>={})=>{
 const m:MaskedHeightfieldMeta={version:2,width:w,height:h,tileCells:c,bounds,encoding:'float32-masked-le',maxErrorM:.01,surfaceKind:'DTM',horizontalCrs:'EPSG:4326',verticalDatum:'EPSG:3855',verticalUnit:'m',verticalUnitEvidence:'band-tag',sourceRegistration:'Area',verticalDatumEvidence:'raster-tag',sourceSha256:'a'.repeat(64),sourceName:'fixture',sourceUri:'fixture',attribution:'fixture',productId:'fixture-v1',admission:'research-only',...overrides};
 const header=new TextEncoder().encode(JSON.stringify(m)),b=new ArrayBuffer(8+header.length+w*h*4),v=new DataView(b);v.setUint32(0,0x52484532);v.setUint32(4,header.length,true);new Uint8Array(b,8,header.length).set(header);
 // Sequential independent tile writer (not offset formula from implementation).
 let i=8+header.length;
 for(let y=0;y<h;y+=c)for(let x=0;x<w;x+=c)for(let r=y;r<Math.min(y+c,h);r++)for(let k=x;k<Math.min(x+c,w);k++){
  const n=value(r,k);if(n===null)v.setUint32(i,0x7fc00000,true);else v.setFloat32(i,n,true);i+=4;
 }
 return b;
};
let native=0,interior=0,holes=0,edges=0,negative=0,maxRead=0;
for(const bounds of [[17,17+18/3600,-90,-90+34/3600],[-80,-80+18/3600,179,179+34/3600],[-33,-33+18/3600,151,151+34/3600],[60,60+18/3600,-179,-179+34/3600],[60,60+18/3600000,-179,-179+34/3600000]] as const){
 const bytes=make(bounds),calls:number[]=[];
 const p=openMaskedRegionalHeightfield({size:bytes.byteLength,read(o,n){calls.push(o);maxRead=Math.max(maxRead,n);return bytes.slice(o,o+n);}},2);
 const [s,n,w0,e]=bounds,lat=(r:number)=>r===0?n:r===h-1?s:n-(n-s)*r/(h-1),lon=(k:number)=>k===0?w0:k===w-1?e:w0+(e-w0)*k/(w-1);
 for(let r=0;r<h;r++)for(let k=0;k<w;k++){
  assert.equal(p.node(r,k),value(r,k));assert.equal(p.sample(lat(r),lon(k)),value(r,k));native++;
 }
 for(let r=0;r<h-1;r++)for(let k=0;k<w-1;k++){
  const a=[value(r,k),value(r,k+1),value(r+1,k),value(r+1,k+1)],q=p.sample(lat(r+.25),lon(k+.75));
  if(a.some(v=>v===null)){assert.equal(q,null);holes++;}else{assert.ok(q!==null&&Math.abs(q-(r*10+k-75+3.25))<1e-6);interior++;}
 }
 // Exact grid edges with a missing zero-weight neighbor must still be valid.
 assert.equal(p.sample(lat(16),lon(15)),value(16,15));assert.equal(p.sample(lat(15),lon(16)),value(15,16));edges+=2;
 // A genuine fractional approach to a missing neighbor still has no height.
 assert.equal(p.sample(lat(16),lon(15.01)),null);holes++;
 assert.equal(p.sample(s-1e-6,w0),null);
 // A two-tile LRU must reread a tile after accessing two different owners.
 p.node(0,0);p.node(0,16);p.node(0,34);const before=calls.length;p.node(0,0);assert.equal(calls.length,before+1);
}
const bounds=[17,18,-90,-89] as const, good=make(bounds);
const open=(b:ArrayBuffer)=>openMaskedRegionalHeightfield({size:b.byteLength,read(o,n){return b.slice(o,o+n);}});
for(const overrides of [{version:1},{productId:''},{verticalUnit:'ft'},{sourceRegistration:'Unknown'},{verticalDatumEvidence:'unknown'},{sourceSha256:'z'.repeat(64)},{tileCells:0},{width:0},{maxErrorM:0},{bounds:[18,17,-90,-89]}] as unknown as Partial<MaskedHeightfieldMeta>[]){
 assert.throws(()=>open(make(bounds,overrides)));negative++;
}
assert.throws(()=>open(good.slice(0,-1)));negative++;
assert.throws(()=>openMaskedRegionalHeightfield({size:good.byteLength,read(){return new ArrayBuffer(0);}}));negative++;
assert.throws(()=>openMaskedRegionalHeightfield({size:good.byteLength,read(o,n){return good.slice(o,o+n);}},0));negative++;
const corrupted=good.slice(0),v=new DataView(corrupted),start=8+v.getUint32(4,true);v.setUint32(start,0x7f800000,true);assert.throws(()=>open(corrupted).node(0,0));negative++;
const nan=good.slice(0);new DataView(nan).setUint32(start,0x7fc00001,true);assert.throws(()=>open(nan).node(0,0));negative++;
assert.throws(()=>open(good).sample(NaN,0));assert.throws(()=>open(good).node(-1,0));negative+=2;
// A nominally ordered but numerically collapsed fine grid must fail at admission.
assert.throws(()=>open(make([60,60+1e-12,-179,-179+1e-12])),/cannot resolve sample positions/);negative++;
// R79: reviewed integer provenance is optional, immutable, and never changes
// metre-valued payload decoding. Reject all malformed review descriptors.
const review={rawDataType:'int32',scaleToMetres:.1,offsetM:0,reference:'fixture review',reviewSha256:'a'.repeat(64)} as const;
const reviewed=open(make(bounds,{sourceEncoding:review}));
assert.deepEqual(reviewed.meta.sourceEncoding,review);assert.ok(Object.isFrozen(reviewed.meta.sourceEncoding));
assert.equal(reviewed.node(0,0),value(0,0));
for(const e of [null,{...review,rawDataType:'float32'},{...review,scaleToMetres:0},{...review,offsetM:'0'},{...review,reference:''},{...review,reviewSha256:'bad'},{...review,extra:1},{...review,scaleToMetres:1}]){
 assert.throws(()=>open(make(bounds,{sourceEncoding:e as MaskedHeightfieldMeta['sourceEncoding']})),/reviewed source encoding/);negative++;
}
assert.ok(maxRead<=c*c*4);
console.log('MASKED_READER_PASS',JSON.stringify({native,interior,holes,edges,negative,maxRead,charts:5}));
