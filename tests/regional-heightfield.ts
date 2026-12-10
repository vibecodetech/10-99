/** File: tests/regional-heightfield.ts — RHE1 tiled sample and fail-closed contract.
 * Engineering regression; depends on ../src/world/regionalHeightfield.ts, node:assert.
 * Consumer scripts/validateGeometry.mjs; synthetic WGS84 point raster, metre heights.
 * No source network, production installation or survey. Independent row-major
 * encoder with partial final tiles, shared edges, affine reference and corrupt controls.
 * R46/R52 Master Register, world-reconstruction.md, CHANGELOG.md. Candidate.
 */
import assert from 'node:assert/strict';
import {parseRegionalHeightfield,type RegionalHeightfieldMeta} from '../src/world/regionalHeightfield.ts';
const width=38,height=35,cells=16;
const code=(r:number,c:number)=>r*173+c*11;
const meta:RegionalHeightfieldMeta={version:1,width,height,tileCells:cells,bounds:[17,18,-90,-89],minHeight:-10984,step:.31,maxErrorM:.16,surfaceKind:'DSM',verticalDatum:'EPSG:3855',horizontalCrs:'EPSG:4326',sourceSha256:'a'.repeat(64),sourceName:'fixture.tif',sourceUri:'fixture',attribution:'synthetic regression',admission:'research-only'};
// Encode from independent tile traversal; native dimensions deliberately do not
// divide evenly by the tile cell count, exercising partial terminal blocks.
function fixture(m=meta,alter?:(r:number,c:number,y:number,x:number,q:number)=>number):ArrayBuffer{
 const header=new TextEncoder().encode(JSON.stringify(m)),q:number[]=[];
 for(let r=0;r<height-1;r+=cells)for(let c=0;c<width-1;c+=cells)
  for(let y=r;y<=Math.min(r+cells,height-1);y++)for(let x=c;x<=Math.min(c+cells,width-1);x++){
   const raw=m.step===0?0:code(y,x);q.push(alter?.(r,c,y,x,raw)??raw);
  }
 const buf=new ArrayBuffer(8+header.length+q.length*2),v=new DataView(buf);
 v.setUint32(0,0x52484531,false);v.setUint32(4,header.length,true);new Uint8Array(buf,8,header.length).set(header);
 q.forEach((x,i)=>v.setUint16(8+header.length+i*2,x,true));return buf;
}
const buf=fixture(),pack=parseRegionalHeightfield(buf);
let nodes=0,queries=0,negative=0;
// Verify each native node, including every corner and internal shared boundary.
for(let r=0;r<height;r++)for(let c=0;c<width;c++){
 assert.equal(pack.node(r,c),meta.minHeight+code(r,c)*meta.step);nodes++;
}
for(let r=0;r<height-1;r++)for(let c=0;c<width-1;c++){
 const y=r+.37,x=c+.79;
 const expected=meta.minHeight+meta.step*code(y,x);
 const actual=pack.sample(18-y/(height-1),-90+x/(width-1));
 assert.ok(actual!==null&&Math.abs(actual-expected)<1e-8);queries++;
}
// The public reader must not admit mutation of validated buffer/metadata.
new Uint8Array(buf).fill(0);assert.equal(pack.node(0,0),meta.minHeight);
assert.ok(Object.isFrozen(pack.meta)&&Object.isFrozen(pack.meta.bounds));
assert.equal(pack.sample(16.99,-89.5),null);assert.equal(pack.sample(17.5,-88.99),null);
for(const [r,c] of [[-1,0],[height,0],[0,width],[1.1,0]]){assert.throws(()=>pack.node(r,c),RangeError);negative++;}
for(const [a,b] of [[NaN,0],[0,Infinity]]){assert.throws(()=>pack.sample(a,b),RangeError);negative++;}
// Metadata, extent, size, datum identity and shared-edge corruption are explicit failures.
for(const m of [{...meta,maxErrorM:.01},{...meta,bounds:[18,17,-90,-89]},{...meta,verticalDatum:''},{...meta,sourceSha256:'bad'},{...meta,tileCells:0},{...meta,admission:'production'},{...meta,width:1000000000}]){
 assert.throws(()=>parseRegionalHeightfield(fixture(m as RegionalHeightfieldMeta)),RangeError);negative++;
}
assert.throws(()=>parseRegionalHeightfield(fixture(meta,(r,c,y,x,q)=>r===0&&c===16&&x===16&&y===5?q+1:q)),RangeError);negative++;
assert.throws(()=>parseRegionalHeightfield(fixture(meta,(r,c,y,x,q)=>r===16&&c===0&&y===16&&x===5?q+1:q)),RangeError);negative++;
assert.throws(()=>parseRegionalHeightfield(fixture().slice(0,-1)),RangeError);negative++;
const flat={...meta,minHeight:8848.86,step:0};assert.equal(parseRegionalHeightfield(fixture(flat)).sample(17.5,-89.5),flat.minHeight);
assert.throws(()=>parseRegionalHeightfield(fixture(flat,()=>1)),RangeError);negative++;
// Exact native samples on a fine grid must not become fractional queries.
const fine={...meta,bounds:[60,60+(height-1)/3600000,-179,-179+(width-1)/3600000] as RegionalHeightfieldMeta['bounds']};
const fp=parseRegionalHeightfield(fixture(fine));
let fineNodes=0;
for(let r=0;r<height;r++)for(let c=0;c<width;c++){
 const [south,north,west,east]=fine.bounds;
 const lat=r===height-1?south:north-(north-south)*r/(height-1);
 const lon=c===width-1?east:west+(east-west)*c/(width-1);
 assert.equal(fp.sample(lat,lon),fp.node(r,c),`fine native ${r},${c}`);fineNodes++;
}
assert.throws(()=>parseRegionalHeightfield(fixture({...fine,bounds:[60,60+1e-12,-179,-179+1e-12]})),/cannot resolve sample positions/);
// Identical physical endpoints expressed by different affine arithmetic may differ by an ULP.
const eps=Number.EPSILON;
for(const [lat,lon,r,c] of [[17-17*eps,-90,34,0],[18+18*eps,-90,0,0],[18,-90-90*eps,0,0],[18,-89+89*eps,0,37]]){
 assert.equal(pack.sample(lat,lon),pack.node(r,c));
}
for(const [lat,lon] of [[17-1e-10,-90],[18+1e-10,-90],[18,-90-1e-10],[18,-89+1e-10]])assert.equal(pack.sample(lat,lon),null);
console.log('REGIONAL_ENDPOINT_ROUNDOFF_PASS',8);
console.log('REGIONAL_FINE_NATIVE_PASS',fineNodes);
console.log('REGIONAL_HEIGHTFIELD_PASS' ,JSON.stringify({nodes,queries,negative,flat:1,immutability:2,uncovered:2}));
