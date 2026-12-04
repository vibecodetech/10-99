/**
 * File: src/world/maskedTerrainLayout.ts — common RHE2 header, grid and node addresses.
 * L2/L3 research; validates exact payload extent, metadata and node addressing.
 * Depends on nativeTerrainAxis.ts, nativeTerrainPeriodicAxis.ts; consumers maskedRegionalHeightfield.ts and
 * asyncMaskedRegionalHeightfield.ts, terrainAssetCatalogue.ts (type), scripts/verifyTerrainReleaseStage.mjs. Producer scripts/narco/importMaskedRegionalElevation.py.
 * R73: exact signed antimeridian aliases for one-sided regions.
 * R76: proved one-cell closure for standalone geographical queries, not raw addresses.
 * R77/R78: exact polar lookup via nativeTerrainPolarRows.ts; readers validate complete stored rows before publication.
 * Bytes, native row/column, WGS84 degrees, source datum metres. No I/O or caching.
 * Deterministic, frozen metadata; canonical missing bits; errors for malformed grids.
 * Tests masked-regional-heightfield.ts, masked-terrain-query-batch.ts, authenticated-terrain-range.ts.
 * R79: optional exact reviewed integer source encoding provenance, frozen at admission.
 * R50/R55/R59 registers and world-reconstruction.md. Experimental; no production consumer.
 */
import {nativeTerrainAxis} from './nativeTerrainAxis.ts';
import {planNativeLongitudeSampling} from './nativeTerrainPeriodicAxis.ts';
import {MAX_NATIVE_TERRAIN_NODES,nativePoleRow,nativePoleNodeChecks} from './nativeTerrainPolarRows.ts';
export interface ReviewedTerrainSourceEncoding {
 readonly rawDataType:'int8'|'uint8'|'int16'|'uint16'|'int32'|'uint32'|'int64'|'uint64';
 readonly scaleToMetres:number; readonly offsetM:number;
 readonly reference:string; readonly reviewSha256:string;
}
export interface MaskedHeightfieldMeta {
 readonly version:2; readonly width:number; readonly height:number;
 readonly bounds:readonly [number,number,number,number]; readonly tileCells:number;
 readonly encoding:'float32-masked-le'; readonly maxErrorM:number;
 readonly surfaceKind:'DTM'|'DSM'|'bathymetry'; readonly horizontalCrs:'EPSG:4326';
 readonly verticalDatum:string; readonly verticalUnit:'m';
 readonly verticalUnitEvidence:'band-tag'|'product-declaration';
 readonly sourceRegistration:'Point'|'Area'; readonly verticalDatumEvidence:'raster-tag'|'product-declaration';
 readonly sourceSha256:string; readonly sourceName:string; readonly sourceUri:string;
 readonly attribution:string; readonly productId:string; readonly admission:'research-only';
 readonly sourceEncoding?:ReviewedTerrainSourceEncoding;
}
export const RHE2_MISSING=0x7fc00000;
export const invalidMaskedTerrain=(reason:string):never=>{throw new RangeError('RHE2: '+reason);};
const fail=invalidMaskedTerrain;
/** Prefix admission is shared by synchronous and asynchronous readers. */
export function maskedTerrainMetadataLength(bytes:ArrayBuffer,size:number):number{
 if(!Number.isSafeInteger(size)||size<8||bytes.byteLength!==8)return fail('invalid source extent');
 const prefix=new DataView(bytes);
 if(prefix.getUint32(0,false)!==0x52484532)return fail('invalid magic');
 const h=prefix.getUint32(4,true);
 if(h===0||h>65536||8+h>size)return fail('invalid metadata length');
 return h;
}
/** Parse the already-read metadata and establish a representable native chart. */
export function parseMaskedTerrainLayout(metadata:ArrayBuffer,size:number){
 const h=metadata.byteLength,start=8+h;
 if(!Number.isSafeInteger(size)||h<1||h>65536||start>size)return fail('invalid metadata extent');
 let m:MaskedHeightfieldMeta;
 try{m=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(metadata));}
 catch{return fail('invalid metadata');}
 if(!m||typeof m!=='object'||Array.isArray(m))fail('invalid metadata');
 const {width:w,height,tileCells:c,bounds}=m;
 if(m.version!==2||m.encoding!=='float32-masked-le'||m.admission!=='research-only'||m.horizontalCrs!=='EPSG:4326'||m.verticalUnit!=='m'||
 !Number.isSafeInteger(w)||!Number.isSafeInteger(height)||w<2||height<2||w*height>MAX_NATIVE_TERRAIN_NODES||
 !Number.isInteger(c)||c<16||c>1024||!Array.isArray(bounds)||bounds.length!==4||!bounds.every(Number.isFinite)||
 bounds[0]<-90||bounds[1]>90||bounds[0]>=bounds[1]||bounds[2]<-180||bounds[3]>180||bounds[2]>=bounds[3]||
 !Number.isFinite(m.maxErrorM)||m.maxErrorM<=0||!['DTM','DSM','bathymetry'].includes(m.surfaceKind)||
 !['Point','Area'].includes(m.sourceRegistration)||!['band-tag','product-declaration'].includes(m.verticalUnitEvidence)||
 !['raster-tag','product-declaration'].includes(m.verticalDatumEvidence)||typeof m.sourceSha256!=='string'||!/^[0-9a-f]{64}$/.test(m.sourceSha256)||
 ![m.sourceName,m.sourceUri,m.attribution,m.productId,m.verticalDatum].every(v=>typeof v==='string'&&v.trim().length>0))fail('invalid source contract');
 // R79: legacy unit-scale headers remain valid. If a producer supplies an
 // explicit integer decoding contract, validate and freeze every field rather
 // than permitting an ambiguous provenance label to survive parsing.
 if(Object.hasOwn(m,'sourceEncoding')){
  const e=m.sourceEncoding;
  if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).length!==5||
   !['int8','uint8','int16','uint16','int32','uint32','int64','uint64'].includes(e.rawDataType)||
   !Number.isFinite(e.scaleToMetres)||e.scaleToMetres<=0||!Number.isFinite(e.offsetM)||
   (e.scaleToMetres===1&&e.offsetM===0)||typeof e.reference!=='string'||!e.reference.trim()||e.reference.length>2048||
   typeof e.reviewSha256!=='string'||!/^[0-9a-f]{64}$/.test(e.reviewSha256))fail('invalid reviewed source encoding');
  Object.freeze(e);
 }
 if(size!==start+4*w*height)fail('payload length mismatch');
 const polarRows=nativePoleNodeChecks(m,fail);
 const [south,north,west,east]=bounds;
 // Establish a representable geographic lattice before admitting any tile.
 const longitude=planNativeLongitudeSampling(west,east,w),yIndex=nativeTerrainAxis(north,south,height);
 const cols=Math.ceil(w/c);
 // Single node ownership includes unpadded partial tiles at pack boundaries.
 const tile=(r:number,k:number)=>{
  const th=Math.min(c,height-r*c),tw=Math.min(c,w-k*c);
  return {offset:start+4*(r*c*w+k*c*th),length:4*th*tw,width:tw};
 };
 const address=(row:number,col:number)=>{
  if(!Number.isInteger(row)||!Number.isInteger(col)||row<0||row>=height||col<0||col>=w)return fail('invalid sample index');
  const r=Math.floor(row/c),k=Math.floor(col/c),t=tile(r,k);
  return {r,k,offset:t.offset+4*((row-r*c)*t.width+col-k*c),inside:4*((row-r*c)*t.width+col-k*c)};
 };
 const locate=(lat:number,lon:number):readonly [number,number]|null=>{
  if(!Number.isFinite(lat)||!Number.isFinite(lon))return fail('invalid query');
  if(Math.abs(lat)>90||Math.abs(lon)>180||!yIndex.contains(lat))return null;
  const pole=nativePoleRow(m,lat);if(pole!==null)return [0,pole];
  const x=longitude.locate(lon);
  return x===null?null:[x,yIndex(lat)];
 };
 Object.freeze(bounds);Object.freeze(m);
 return Object.freeze({meta:m,cols,tile,address,locate,polarRows,storageColumn:longitude.storageColumn});
}
/** Decode only canonical missing bits or finite Float32 samples. */
export function decodeMaskedTerrainNode(v:DataView,offset:number):number|null{
 if(v.getUint32(offset,true)===RHE2_MISSING)return null;
 const height=v.getFloat32(offset,true);
 if(!Number.isFinite(height))return fail('invalid elevation bits');
 return height;
}
