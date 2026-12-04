/**
 * File: src/world/asyncMaskedRegionalHeightfield.ts — authenticated RHE2 sampling.
 * L2/L3 experimental; owns asynchronous native query orchestration only.
 * Depends on authenticatedTerrainRange.ts, maskedTerrainLayout.ts, asyncNativeTerrainBilinear.ts,
 * nativeTerrainQueryBatch.ts, asyncNativeTerrainBatch.ts for bounded chunk-frontier planning.
 * Consumers asyncMaskedRegionalHeightfieldMosaic.ts, terrainCatalogueSession.ts, tests/authenticated-terrain-range.ts, tests/async-terrain-chunk-frontier.ts
 * and actual source replays.
 * Public openAsyncMaskedRegionalHeightfield (including native chunkIndex for mosaic planning). WGS84 degrees, source-datum metres.
 * Shared RHE2 layout and missing-bit decoder; no duplicate tile cache or interpolation.
 * Caller owns authenticated reader and close lifecycle; one query reads at most four nodes.
 * Bounds 32 active scalar/batch operations, one <=8192-query batch; no unbounded queue. Cancellation
 * propagates; null only for missing coverage; input order restored after locality reads.
 * Corruption and resource failure reject, not null. No network URL policy, geoid, GPU or physics.
 * Tests and docs: R59/R65 registers, world-reconstruction.md, CHANGELOG.md. Experimental only.
 */
import {isAuthenticatedTerrainRange,type AuthenticatedTerrainRange} from './authenticatedTerrainRange.ts';
import {maskedTerrainMetadataLength,parseMaskedTerrainLayout,decodeMaskedTerrainNode} from './maskedTerrainLayout.ts';
import {sampleAsyncNativeTerrainBilinear} from './asyncNativeTerrainBilinear.ts';
import {planNativeTerrainQueries,type NativeTerrainQuery} from './nativeTerrainQueryBatch.ts';
import {sampleAsyncNativeTerrainBatch} from './asyncNativeTerrainBatch.ts';

/** Admit header and metadata through verified ranges, never through unchecked transport. */
export async function openAsyncMaskedRegionalHeightfield(source:AuthenticatedTerrainRange,signal?:AbortSignal){
 if(!isAuthenticatedTerrainRange(source))throw new RangeError('Async RHE2: authenticated range required');
 const length=maskedTerrainMetadataLength(await source.read(0,8,signal),source.size);
 const layout=parseMaskedTerrainLayout(await source.read(8,length,signal),source.size);
 let active=0,batchActive=false;
 const cancelled=(s?:AbortSignal)=>{if(s?.aborted||source.stats().closed)throw new DOMException('Terrain query cancelled','AbortError');};
 const node=async(row:number,col:number,s?:AbortSignal):Promise<number|null>=>{
  cancelled(s);
  const address=layout.address(row,col);
  const bytes=await source.read(address.offset,4,s);
  cancelled(s);
  return decodeMaskedTerrainNode(new DataView(bytes),0);
 };
 const sampleNative=async(position:readonly [number,number],s?:AbortSignal):Promise<number|null>=>{
  cancelled(s);
  if(active>=32)throw new RangeError('Async RHE2: active query budget exhausted');
  active++;
  try{
   return await sampleAsyncNativeTerrainBilinear(position[0],position[1],(r,c)=>node(r,c,s),()=>cancelled(s));
  }finally{active--;}
 };
 const sample=async(lat:number,lon:number,s?:AbortSignal):Promise<number|null>=>{
  cancelled(s);
  const position=layout.locate(lat,lon);return position===null?null:sampleNative(position,s);
 };
 // Starting authenticated chunk of a native Float32; the range reader handles split nodes.
 const chunkIndex=(r:number,c:number)=>Math.floor(layout.address(r,c).offset/source.manifest.chunkBytes);
 const sampleBatch=async(queries:readonly NativeTerrainQuery[],s?:AbortSignal):Promise<(number|null)[]>=>{
  cancelled(s);
  if(batchActive||active>=32)throw new RangeError('Async RHE2: active batch budget exhausted');
  batchActive=true;active++;
  try{
   const {count,pending}=planNativeTerrainQueries(queries,layout.locate,()=>0);
   return await sampleAsyncNativeTerrainBatch(count,pending,chunkIndex,(r,c)=>node(r,c,s),()=>cancelled(s));
  }finally{batchActive=false;active--;}
 };
 return Object.freeze({meta:layout.meta,node,chunkIndex,sample,sampleBatch});
}
