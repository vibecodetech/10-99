/**
 * File: src/world/maskedRegionalHeightfield.ts — RHE2 bounded native tile reader.
 * L2 experimental; owns validated metadata and bounded decoded tile cache.
 * Producer scripts/narco/importMaskedRegionalElevation.py; consumer tests/masked-regional-heightfield.ts.
 * Depends on maskedTerrainLayout.ts, nativeTerrainBilinear.ts and caller's immutable range source.
 * R59: layout, coordinate and node decode contracts shared with asyncMaskedRegionalHeightfield.ts.
 * Public openMaskedRegionalHeightfield, MaskedHeightfieldMeta, TerrainRangeSource.
 * R55: shared nativeTerrainBilinear.ts; consumer maskedRegionalHeightfieldMosaic.ts.
 * R74: verify coincident full-span endpoints on each contributing seam query;
 * raw node access remains native storage for mosaic admission. R76 maps only
 * the proved virtual closing column to its stored original. R77 validates bounded
 * exact polar rows at admission via maskedTerrainLayout.ts; R78 uses contiguous
 * tile rows via maskedTerrainPolarValidation.ts, retaining whole touched-tile validation.
 * R54: sampleBatch delegates bounded locality ordering to maskedTerrainQueryBatch.ts;
 * consumer tests/masked-terrain-query-batch.ts; no additional tile cache.
 * WGS84 sample-centre degrees, metres in declared datum. Single node ownership,
 * canonical missing bits, no extrapolation; zero-weight missing nodes ignored.
 * Synchronous construction/offline reads only; no HTTP, GPU, physics or datum transform.
 * Caller verifies source snapshot/hash, range integrity and immutability; no authentication here.
 * Explicit RangeError on corrupt metadata/tile; null on missing/uncovered samples.
 * R50/R51 registers, world-reconstruction.md, CHANGELOG.md. Experimental, not production wired.
 */
import {maskedTerrainMetadataLength,parseMaskedTerrainLayout,decodeMaskedTerrainNode,invalidMaskedTerrain as fail} from './maskedTerrainLayout.ts';
export type {MaskedHeightfieldMeta} from './maskedTerrainLayout.ts';
import {maskedPoleSpans,validateMaskedPoleSpan} from './maskedTerrainPolarValidation.ts';
import {sampleNativeTerrainBilinear} from './nativeTerrainBilinear.ts';
import {sampleMaskedTerrainBatch,type MaskedTerrainQuery} from './maskedTerrainQueryBatch.ts';

export interface TerrainRangeSource {
 readonly size:number;
 /** Return exactly length bytes from an immutable, externally verified snapshot. */
 read(offset:number,length:number):ArrayBuffer;
}
/** Validate header and exact payload extent without allocating a whole region. */
export function openMaskedRegionalHeightfield(source:TerrainRangeSource,maxCachedTiles=4){
 const size=source.size;
 if(!Number.isSafeInteger(size)||size<8||!Number.isInteger(maxCachedTiles)||maxCachedTiles<1||maxCachedTiles>16)fail('invalid source or cache limit');
 const read=(offset:number,length:number)=>{
  if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(length)||offset<0||length<1||offset+length>size)return fail('range outside pack');
  const b=source.read(offset,length);
  if(!(b instanceof ArrayBuffer)||b.byteLength!==length)return fail('short or invalid range');
  return b;
 };
 const h=maskedTerrainMetadataLength(read(0,8),size);
 const layout=parseMaskedTerrainLayout(read(8,h),size);
 const {meta:m,cols,locate}=layout,c=m.tileCells,cache=new Map<number,DataView>();
 // Each native sample is stored exactly once. Partial last rows/columns require no padding.
 const tile=(r:number,k:number)=>{
  const key=r*cols+k;
  const cached=cache.get(key);
  if(cached){cache.delete(key);cache.set(key,cached);return cached;}
  const range=layout.tile(r,k);
  // Copy ranges before validation so caller mutations cannot change cached heights.
  const v=new DataView(read(range.offset,range.length).slice(0));
  for(let i=0;i<v.byteLength;i+=4)decodeMaskedTerrainNode(v,i);
  // Evict only RAM cache entries; never mutate permanent source bytes.
  if(cache.size>=maxCachedTiles){const oldest=cache.keys().next();if(!oldest.done)cache.delete(oldest.value);}
  cache.set(key,v);return v;
 };
 const node=(row:number,col:number):number|null=>{
  const a=layout.address(row,col);
  return decodeMaskedTerrainNode(tile(a.r,a.k),a.inside);
 };
 // Validate every physical pole representation before geographic lookup is exposed.
 for(const {row} of layout.polarRows){
  let first:number|null|undefined;
  for(const span of maskedPoleSpans(layout,row))first=validateMaskedPoleSpan(tile(span.r,span.k),span.inside,span.length,first);
 }
 // Both scalar and batch queries use identical admission and index arithmetic.
 const periodic=m.bounds[2]===-180&&m.bounds[3]===180;
 // Validate only contributing endpoints for a standalone query; avoid an eager
 // global payload scan. Mosaic admission independently validates all shared rows.
 const sampleNode=(row:number,col:number):number|null=>{
  col=layout.storageColumn(col);
  if(!periodic||(col!==0&&col!==m.width-1))return node(row,col);
  const west=node(row,0),east=node(row,m.width-1);
  if(west!==east)return fail('conflicting shared source node at periodic endpoint');
  return west;
 };
 const sampleNative=(x:number,y:number):number|null=>sampleNativeTerrainBilinear(x,y,sampleNode);
 // Reuse exact scalar interpolation, including the zero-weight missing-data contract.
 const sample=(lat:number,lon:number):number|null=>{
  const q=locate(lat,lon);return q===null?null:sampleNative(q[0],q[1]);
 };
 const sampleBatch=(queries:readonly MaskedTerrainQuery[])=>
  sampleMaskedTerrainBatch(queries,c,cols,locate,sampleNative,layout.storageColumn);
 return Object.freeze({meta:m,node,sample,sampleBatch});
}
