/** File: tests/regional-heightfield-mosaic.ts — native grid ownership regression.
 * Engineering, research-only; depends on ../src/world/regionalHeightfield.ts,
 * regionalHeightfieldMosaic.ts, node:assert; consumer validateGeometry.mjs.
 * Independent tiny row-major fixture, geographic degrees and declared metres.
 * Tests trimmed and duplicated seams, four-way joins, order, missing corners,
 * alignment, metadata and conflicting overlap. No actual production activation.
 * R47/R49/R52 Master Register, world-reconstruction.md, CHANGELOG.md. Candidate.
 */
import assert from 'node:assert/strict';
import {parseRegionalHeightfield,type RegionalHeightfieldMeta} from '../src/world/regionalHeightfield.ts';
import {createRegionalHeightfieldMosaic} from '../src/world/regionalHeightfieldMosaic.ts';
// Independent affine plane, fixed spacing and different latitude charts.
const value=(r:number,c:number)=>-20+r*3+c*5;
function fixture(lat:number,lon:number,row:number,col:number,id:number,patch:Partial<RegionalHeightfieldMeta>={},bias=0){
 const n=4,dx=1/3600,dy=dx;
 const m:RegionalHeightfieldMeta={version:1,width:n,height:n,bounds:[lat-(row+n-1)*dy,lat-row*dy,lon+col*dx,lon+(col+n-1)*dx],tileCells:16,minHeight:-100,step:1,maxErrorM:.5,surfaceKind:'DTM',verticalDatum:'EPSG:3855',horizontalCrs:'EPSG:4326',sourceSha256:id.toString(16).padStart(64,'0'),sourceName:`${id}.tif`,sourceUri:`fixture:${id}`,attribution:'same synthetic product',admission:'research-only',...patch};
 const h=new TextEncoder().encode(JSON.stringify(m)),b=new ArrayBuffer(8+h.length+2*n*n),v=new DataView(b);
 v.setUint32(0,0x52484531,false);v.setUint32(4,h.length,true);new Uint8Array(b,8,h.length).set(h);
 for(let r=0;r<n;r++)for(let c=0;c<n;c++)v.setUint16(8+h.length+2*(r*n+c),value(row+r,col+c)+100+bias,true);
 return b;
}
const read=(...args:Parameters<typeof fixture>)=>parseRegionalHeightfield(fixture(...args));
let samples=0,order=0,negative=0,holes=0;
for(const [lat,lon] of [[17,-90],[-33,151],[75,20],[-75,-160]]){
 // Four trimmed source grids; no duplicate node on the cross-pack seam.
 const packs=[read(lat,lon,0,0,1),read(lat,lon,0,4,2),read(lat,lon,4,0,3),read(lat,lon,4,4,4)];
 const a=createRegionalHeightfieldMosaic(packs),b=createRegionalHeightfieldMosaic([...packs].reverse());
 for(let r=0;r<=7;r+=.25)for(let c=0;c<=7;c+=.25){
  const la=lat-r/3600,lo=lon+c/3600,x=a.sample(la,lo),y=b.sample(la,lo);
  assert.ok(x!==null&&Math.abs(x-value(r,c))<1e-7);samples++;assert.equal(x,y);order++;
 }
 // Missing fourth tile cannot be manufactured by nearest-neighbour fill.
 const missing=createRegionalHeightfieldMosaic(packs.slice(0,3));
 assert.equal(missing.sample(lat-3.5/3600,lon+3.5/3600),null);holes++;
 assert.equal(missing.sample(lat-6/3600,lon+6/3600),null);holes++;
 assert.ok(Math.abs(missing.sample(lat-3/3600,lon+3/3600)!-value(3,3))<1e-7);
 assert.equal(a.sample(lat+.001,lon),null);holes++;
 // Independent encodings of shared nodes must agree within half-step bounds.
 const overlap=createRegionalHeightfieldMosaic([packs[0],read(lat,lon,0,3,5)]);
 assert.ok(Math.abs(overlap.sample(lat-1.5/3600,lon+3/3600)!-value(1.5,3))<1e-7);samples++;
 for(const p of [read(lat,lon,0,3,5,{},2),read(lat,lon,0,4,6,{verticalDatum:'EPSG:5773'}),read(lat,lon,0,4,7,{surfaceKind:'DSM'}),read(lat,lon,0,4,8,{attribution:'different product'}),read(lat,lon+.5/3600,0,4,9),read(lat,lon,0,0,1)]){
  assert.throws(()=>createRegionalHeightfieldMosaic([packs[0],p]),RangeError);negative++;
 }
 assert.throws(()=>a.sample(NaN,lon),RangeError);negative++;
}
// R48: a displaced diagonal pack used to be admitted by the looser grid-phase
// gate, then its exact west boundary sampled an absent corner of another pack.
// Reject the incompatible lattice rather than silently losing native coverage.
for(const [lat,lon] of [[17,-90],[-33,151],[75,20],[-75,-160]]){
 const a=read(lat,lon,0,0,1),shift=5e-7/3600;
 const b=read(lat,lon-shift,4,4,2);
 const y=lat-5/3600,x=b.meta.bounds[2];
 assert.ok(b.sample(y,x)!==null,'the original pack owns its west boundary');
 assert.throws(()=>createRegionalHeightfieldMosaic([a,b]),/incompatible native grid/);negative++;
 // Exactly aligned diagonal packs retain their boundary but cannot fill the gap.
 const c=read(lat,lon,4,4,2),m=createRegionalHeightfieldMosaic([a,c]);
 assert.ok(Math.abs(m.sample(y,c.meta.bounds[2])!-value(5,4))<1e-7);
 assert.equal(m.sample(lat-4.5/3600,lon+3.5/3600),null);holes++;
}
// Reject coerced hash fields rather than treating JSON arrays as strings.
assert.throws(()=>parseRegionalHeightfield(fixture(17,-90,0,0,1,{sourceSha256:['a'.repeat(64)] as unknown as string})),RangeError);negative++;
assert.throws(()=>parseRegionalHeightfield(fixture(17,-90,0,0,1,{verticalUnit:'m'})),RangeError);negative++;
// A source's registration is not interchangeable merely because its numeric
// centres happen to align. Historical point-only RHE1 packs stay readable.
assert.throws(()=>createRegionalHeightfieldMosaic([read(17,-90,0,0,1),read(17,-90,0,4,2,{sourceRegistration:'Area'})]),/incompatible source contract/);negative++;
assert.throws(()=>parseRegionalHeightfield(fixture(17,-90,0,0,1,{sourceRegistration:'unknown' as 'Area'})),RangeError);negative++;
assert.throws(()=>parseRegionalHeightfield(fixture(17,-90,0,0,1,{verticalDatumEvidence:'guessed' as 'raster-tag'})),RangeError);negative++;
assert.throws(()=>createRegionalHeightfieldMosaic([]),RangeError);negative++;
// Fine admitted single-pack mosaic queries share the exact native-node rule.
const fineBounds=[60,60+3/3600000,-179,-179+3/3600000] as const;
const fine=read(60,-179,0,0,1,{bounds:fineBounds});
const fineMosaic=createRegionalHeightfieldMosaic([fine]);
let fineNodes=0;
for(let r=0;r<4;r++)for(let c=0;c<4;c++){
 const [s,n,w,e]=fineBounds;
 const lat=r===3?s:n-(n-s)*r/3,lon=c===3?e:w+(e-w)*c/3;
 assert.equal(fineMosaic.sample(lat,lon),fine.node(r,c));fineNodes++;
}
console.log('REGIONAL_FINE_MOSAIC_PASS',fineNodes);
console.log('REGIONAL_MOSAIC_PASS' ,JSON.stringify({samples,order,negative,holes}));
// R56: legacy unknown units are not silently upgraded when a reviewed pack joins.
const tagged={verticalUnit:'m' as const,verticalUnitEvidence:'band-tag' as const};
const explicitUnits=createRegionalHeightfieldMosaic([read(17,-90,0,0,1,tagged),read(17,-90,0,4,2,tagged)]);
const legacyUnits=createRegionalHeightfieldMosaic([read(17,-90,0,0,1,tagged),read(17,-90,0,4,2)]);
assert.equal(explicitUnits.horizontalCrs,'EPSG:4326');assert.equal(explicitUnits.verticalUnit,'m');assert.equal(legacyUnits.verticalUnit,undefined);
console.log('DENSE_MOSAIC_REFERENCE_PASS',3);
