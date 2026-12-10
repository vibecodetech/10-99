/**
 * File: tests/masked-regional-heightfield-mosaic.ts — masked source ownership regression.
 * L2 offline fixture; depends on maskedRegionalHeightfieldMosaic.ts, maskedRegionalHeightfield.ts
 * and node:assert; consumer scripts/validateGeometry.mjs. Public CLI only.
 * Independent native row-major tile encoding, affine plane and explicit validity masks.
 * WGS84 degrees and declared metres. Tests trimmed/overlapping seams, four-way joins,
 * order independence, missing neighbors, exact source admission, preflight budget,
 * corrupted range propagation and nonzero-weight corner rules. No production assets.
 * Deterministic; assertions fail closed. R55 register/world-reconstruction.md. Experimental.
 */
import assert from 'node:assert/strict';
import {createMaskedRegionalHeightfieldMosaic as mosaic} from '../src/world/maskedRegionalHeightfieldMosaic.ts';
import {openMaskedRegionalHeightfield,type MaskedHeightfieldMeta} from '../src/world/maskedRegionalHeightfield.ts';
const dx=1/3600,dy=dx;
const value=(r:number,c:number)=>r===4&&c===4||r===2&&c===3?null:-20+3*r+5*c;
function source(lat:number,lon:number,row:number,col:number,id:number,patch:Partial<MaskedHeightfieldMeta>={},fn=value,headerOnly=false){
 const size=4;
 const m:MaskedHeightfieldMeta={version:2,width:size,height:size,bounds:[lat-(row+size-1)*dy,lat-row*dy,lon+col*dx,lon+(col+size-1)*dx],tileCells:16,encoding:'float32-masked-le',maxErrorM:.01,surfaceKind:'DTM',horizontalCrs:'EPSG:4326',verticalDatum:'EPSG:3855',verticalUnit:'m',verticalUnitEvidence:'band-tag',sourceRegistration:'Area',verticalDatumEvidence:'raster-tag',sourceSha256:id.toString(16).padStart(64,'0'),sourceName:`${id}.tif`,sourceUri:`fixture:${id}`,attribution:'same synthetic product',productId:'product-v1',admission:'research-only',...patch};
 const h=new TextEncoder().encode(JSON.stringify(m)),start=8+h.length,declared=start+4*m.width*m.height;
 const b=new ArrayBuffer(headerOnly?start:declared),v=new DataView(b);
 v.setUint32(0,0x52484532);v.setUint32(4,h.length,true);new Uint8Array(b,8,h.length).set(h);
 // Encode storage independently of the reader's offset equation.
 let offset=start;
 if(!headerOnly)for(let y=0;y<m.height;y+=m.tileCells)for(let x=0;x<m.width;x+=m.tileCells)for(let r=y;r<Math.min(y+m.tileCells,m.height);r++)for(let c=x;c<Math.min(x+m.tileCells,m.width);c++){
  const n=fn(row+r,col+c);if(n===null)v.setUint32(offset,0x7fc00000,true);else v.setFloat32(offset,n,true);offset+=4;
 }
 let payloadReads=0;
 return {size:declared,read(o:number,n:number){if(o>=start)payloadReads++;return b.slice(o,o+n);},stats:()=>payloadReads};
}
// Independent weighted reference uses only strictly positive contributing corners.
function expected(r:number,c:number){
 const a=Math.floor(r),b=Math.floor(c),fy=r-a,fx=c-b;
 let sum=0;
 for(const [y,x,w] of [[a,b,(1-fy)*(1-fx)],[a,b+1,(1-fy)*fx],[a+1,b,fy*(1-fx)],[a+1,b+1,fy*fx]]){
  if(w===0)continue;
  const v=value(y,x);if(v===null)return null;sum+=w*v;
 }
 return sum;
}
let valid=0,missing=0,order=0,negative=0;
for(const [lat,lon] of [[17,-90],[-33,151],[75,20],[-75,-160]]){
 // Test both independent trimmed grids and a one-node overlapping four-way join.
 for(const stride of [4,3]){
  const packs=[source(lat,lon,0,0,1),source(lat,lon,0,stride,2),source(lat,lon,stride,0,3),source(lat,lon,stride,stride,4)];
  const a=mosaic(packs),b=mosaic([...packs].reverse());
  assert.equal(a.cachePayloadLimitBytes,256);
  for(let r=0;r<=stride+3;r+=.25)for(let c=0;c<=stride+3;c+=.25){
   const x=a.sample(lat-r*dy,lon+c*dx),y=b.sample(lat-r*dy,lon+c*dx),v=expected(r,c);
   if(v===null){assert.equal(x,null);missing++;}else{assert.ok(x!==null&&Math.abs(x-v)<1e-7);valid++;}
   assert.equal(x,y);order++;
  }
  assert.equal(a.sample(lat+.01,lon),null);
 }
 const p=source(lat,lon,0,0,1),q=source(lat,lon,4,4,2),a=mosaic([p,q]);
 assert.equal(a.sample(lat-3.5*dy,lon+3.5*dx),null);
 assert.equal(a.sample(lat-5*dy,lon+4*dx),value(5,4));
 // A shared mask mismatch, height mismatch, product, datum, kind, registration,
 // attribution, identity or fractional lattice shift cannot be silently blended.
 for(const bad of [source(lat,lon,0,3,3,{},(r,c)=>value(r,c)??1),source(lat,lon,0,3,3,{},(r,c)=>value(r,c)===null?null:value(r,c)!+1),source(lat,lon,0,4,3,{productId:'product-v2'}),source(lat,lon,0,4,3,{verticalDatum:'EPSG:5773'}),source(lat,lon,0,4,3,{surfaceKind:'DSM'}),source(lat,lon,0,4,3,{sourceRegistration:'Point'}),source(lat,lon,0,4,3,{attribution:'different'}),source(lat,lon,0,4,1),source(lat,lon+.5*dx,0,4,3)]){
  assert.throws(()=>mosaic([p,bad]),RangeError);negative++;
 }
 assert.throws(()=>a.sample(NaN,lon),RangeError);negative++;
}
// Independent header-only sources prove budget rejection before payload I/O.
const largeCount=1025,large={width:largeCount,height:largeCount,tileCells:1024,bounds:[17-(largeCount-1)*dy,17,-90,-90+(largeCount-1)*dx] as const};
const p=source(17,-90,0,0,1,large,value,true),q=source(17,-90,0,0,2,large,value,true);
assert.throws(()=>mosaic([p,q]),/overlap comparison budget/);negative++;assert.equal(p.stats()+q.stats(),0);
const many=Array.from({length:17},(_,i)=>source(17,-90,0,0,i+1,large,value,true));
assert.throws(()=>mosaic(many),/cache budget/);negative++;assert.equal(many.reduce((n,p)=>n+p.stats(),0),0);
assert.throws(()=>mosaic([]),RangeError);negative++;
assert.throws(()=>mosaic(new Array(1)),/invalid range source/);negative++;
assert.throws(()=>mosaic(new Array(65).fill(p)),RangeError);negative++;
// Short source range is an error, not absent terrain, in the single-pack path.
const good=source(17,-90,0,0,1),base=openMaskedRegionalHeightfield(good);
const bad={size:good.size,read(o:number,n:number){return o>=good.size-64?new ArrayBuffer(n-1):good.read(o,n);}};
assert.throws(()=>mosaic([bad]).sample(base.meta.bounds[1],base.meta.bounds[2]),RangeError);negative++;
// Reproduce the actual one-ULP cropped-extent failure without widening a physical halo.
const endpointPack=source(17,-90,0,0,1),ep=openMaskedRegionalHeightfield(endpointPack),em=mosaic([endpointPack]);
const [s,n,w,e]=ep.meta.bounds,eps=Number.EPSILON;
for(const [lat,lon,r,c] of [[s-Math.abs(s)*eps,w,3,0],[n+Math.abs(n)*eps,w,0,0],[n,w-Math.abs(w)*eps,0,0],[n,e+Math.abs(e)*eps,0,3]]){
 assert.equal(ep.sample(lat,lon),ep.node(r,c));assert.equal(em.sample(lat,lon),ep.node(r,c));
}
for(const [lat,lon] of [[s-1e-10,w],[n+1e-10,w],[n,w-1e-10],[n,e+1e-10]]){
 assert.equal(ep.sample(lat,lon),null);assert.equal(em.sample(lat,lon),null);
}
console.log('MASKED_ENDPOINT_ROUNDOFF_PASS',16);
console.log('MASKED_MOSAIC_PASS' ,JSON.stringify({valid,missing,order,negative,charts:4,layouts:2}));
// R56: the mosaic must preserve the reviewed height reference for the datum adapter.
const explicitUnits=mosaic([source(17,-90,0,0,1),source(17,-90,0,4,2)]);
assert.equal(explicitUnits.horizontalCrs,'EPSG:4326');assert.equal(explicitUnits.verticalUnit,'m');
console.log('MASKED_MOSAIC_REFERENCE_PASS',2);
