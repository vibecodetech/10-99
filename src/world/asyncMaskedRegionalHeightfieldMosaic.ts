/**
 * File: src/world/asyncMaskedRegionalHeightfieldMosaic.ts — authenticated RHE2 mosaic.
 * L2/L3 research; owns async cross-pack admission/query orchestration, not transport,
 * budget creation, permanent assets, mixed-resolution/antimeridian placement or physics.
 * Depends on authenticatedTerrainRange.ts, terrainStreamingBudget.ts,
 * asyncMaskedRegionalHeightfield.ts, maskedTerrainMosaicOwnership.ts,
 * nativeTerrainMosaicGrid.ts, asyncNativeTerrainBilinear.ts, nativeTerrainQueryBatch.ts,
 * asyncNativeTerrainBatch.ts.
 * Exports createAsyncMaskedRegionalHeightfieldMosaic; consumers
 * tests/async-masked-terrain-mosaic.ts, terrainCatalogueSession.ts and asyncEllipsoidalTerrainSampler.ts (contract).
 * WGS84 nonwrapping degrees, positive-up source metres/null, integer native nodes.
 * Requires distinct authenticated range readers actually reserved in one shared budget.
 * <=64 packs, <=1M overlap pairs, <=32 scalar queries and one <=8192-query batch;
 * sequential native reads, no additional cache or dense union. Strict overlap equality,
 * caller order restored; abort/corruption/budget failure rejects, never becomes null.
 * Caller owns source lifetime, including failed admission; closing any range invalidates
 * the mosaic. No partial sampler returned on failure. No production wiring.
 * Tests/async-masked-terrain-mosaic.ts, R64/R65 registers, world-reconstruction.md, CHANGELOG.md.
 */
import {isAuthenticatedTerrainRangeInBudget,type AuthenticatedTerrainRange} from './authenticatedTerrainRange.ts';
import {isTerrainStreamingBudget,type TerrainStreamingBudget} from './terrainStreamingBudget.ts';
import {openAsyncMaskedRegionalHeightfield} from './asyncMaskedRegionalHeightfield.ts';
import {MAX_MASKED_MOSAIC_PACKS,maskedMosaicFailure as fail,planMaskedMosaic,maskedMosaicOverlapNodes} from './maskedTerrainMosaicOwnership.ts';
import type {NativePlacement} from './nativeTerrainMosaicGrid.ts';
import {sampleAsyncNativeTerrainBilinear} from './asyncNativeTerrainBilinear.ts';
import {planNativeTerrainQueries,type NativeTerrainQuery} from './nativeTerrainQueryBatch.ts';
import {sampleAsyncNativeTerrainBatch} from './asyncNativeTerrainBatch.ts';

type Pack=Awaited<ReturnType<typeof openAsyncMaskedRegionalHeightfield>>;
const readNode=(p:NativePlacement<Pack>,r:number,c:number,s?:AbortSignal)=>p.pack.node(r-p.row,c-p.col,s);

/** Admit a complete same-session native mosaic before exposing query ownership. */
export async function createAsyncMaskedRegionalHeightfieldMosaic(input:readonly AuthenticatedTerrainRange[],budget:TerrainStreamingBudget,signal?:AbortSignal){
 if(!isTerrainStreamingBudget(budget)||!Array.isArray(input))return fail('invalid session or pack count');
 const count=input.length;
 if(!Number.isSafeInteger(count)||count<1||count>MAX_MASKED_MOSAIC_PACKS)return fail('invalid session or pack count');
 // Snapshot exactly the bounded indexed entries before awaits, not a caller's iterator.
 const sources:AuthenticatedTerrainRange[]=[];
 for(let i=0;i<count;i++)sources.push(input[i]);
 if(new Set(sources).size!==sources.length||sources.some(s=>!isAuthenticatedTerrainRangeInBudget(s,budget)))return fail('distinct shared-session ranges required');
 const check=(s?:AbortSignal)=>{
  if(s?.aborted||sources.some(source=>source.stats().closed))throw new DOMException('Terrain mosaic cancelled','AbortError');
 };
 check(signal);
 const packs:Pack[]=[];
 // Sequential header reads avoid burst admission of 64 packs.
 for(const source of sources){check(signal);packs.push(await openAsyncMaskedRegionalHeightfield(source,signal));}
 const {metadata,locate,owner,placements,intersections,compared}=planMaskedMosaic(packs);
 // Preflight completed before reading explicit overlap nodes. Never publish a partial mosaic.
 for(const {p,q,r,c} of maskedMosaicOverlapNodes(intersections)){
  check(signal);const a=await readNode(p,r,c,signal);check(signal);
  const b=await readNode(q,r,c,signal);check(signal);
  if(a!==b)return fail('conflicting shared source node or validity mask');
 }
 check(signal);
 let active=0,batchActive=false;
 const node=async(r:number,c:number,s?:AbortSignal)=>{
  const p=owner(r,c);return p?readNode(p,r,c,s):null;
 };
 const sampleNative=(position:readonly [number,number],s?:AbortSignal)=>sampleAsyncNativeTerrainBilinear(position[0],position[1],(r,c)=>node(r,c,s),()=>check(s));
 const sample=async(lat:number,lon:number,s?:AbortSignal):Promise<number|null>=>{
  check(s);if(active>=32)return fail('active query budget exhausted');active++;
  try{const position=locate(lat,lon);const result=position===null?null:await sampleNative(position,s);check(s);return result;}
  finally{active--;}
 };
 // Canonical pack ordinal plus authenticated chunk index. At most 8192 chunks
 // per admitted 512 MiB pack (minimum 64 KiB chunk); -1 represents no owner.
 const ordinals=new Map(placements.map((p,i)=>[p,i]));
 const chunkKey=(r:number,c:number)=>{
  const p=owner(r,c);return p?ordinals.get(p)!*8193+p.pack.chunkIndex(r-p.row,c-p.col):-1;
 };
 const sampleBatch=async(queries:readonly NativeTerrainQuery[],s?:AbortSignal):Promise<(number|null)[]>=>{
  check(s);if(batchActive||active>=32)return fail('active batch budget exhausted');batchActive=true;active++;
  try{
   const {count,pending}=planNativeTerrainQueries(queries,locate,()=>0);
   return await sampleAsyncNativeTerrainBatch(count,pending,chunkKey,(r,c)=>node(r,c,s),()=>check(s));
  }finally{batchActive=false;active--;}
 };
 return Object.freeze({...metadata,overlapComparisons:compared,sample,sampleBatch});
}
