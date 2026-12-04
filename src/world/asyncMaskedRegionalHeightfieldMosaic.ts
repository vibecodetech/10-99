/**
 * File: src/world/asyncMaskedRegionalHeightfieldMosaic.ts — authenticated RHE2 mosaic.
 * L2/L3 research; owns async cross-pack admission/query orchestration, not transport,
 * budget creation, permanent assets, periodic placement or physics.
 * R74/R75: exact full-span endpoint and trimmed one-cell closure ownership via shared native mosaic plan.
 * R77 exact polar ownership and cross-tier representative validation.
 * R73 explicit nested resolution tiers; no automatic LOD or cross-tier blending.
 * Depends on authenticatedTerrainRange.ts, terrainStreamingBudget.ts,
 * asyncMaskedRegionalHeightfield.ts, maskedTerrainMosaicOwnership.ts,
 * nativeTerrainMosaicGrid.ts, asyncNativeTerrainBilinear.ts, nativeTerrainQueryBatch.ts,
 * asyncNativeTerrainBatch.ts, maskedTerrainResolutionTiers.ts, nativeTerrainResolutionOverlap.ts.
 * Exports createAsyncMaskedRegionalHeightfieldMosaic; consumers
 * tests/async-masked-terrain-mosaic.ts, terrainCatalogueSession.ts and asyncEllipsoidalTerrainSampler.ts (contract).
 * WGS84 degrees (R72 bounded regional antimeridian chart), positive-up source metres/null, integer native nodes.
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
import {MAX_MASKED_MOSAIC_PACKS,maskedMosaicFailure as fail,maskedMosaicOverlapNodes} from './maskedTerrainMosaicOwnership.ts';
import type {NativePlacement} from './nativeTerrainMosaicGrid.ts';
import {sampleAsyncNativeTerrainBilinear} from './asyncNativeTerrainBilinear.ts';
import {planNativeTerrainQueries,type NativeTerrainQuery} from './nativeTerrainQueryBatch.ts';
import {sampleAsyncNativeTerrainBatch} from './asyncNativeTerrainBatch.ts';

import {planMaskedTerrainTiers,captureResolutionTiers,type ResolutionTiers} from './maskedTerrainResolutionTiers.ts';
import {nativeResolutionOverlapNodes} from './nativeTerrainResolutionOverlap.ts';

type Pack=Awaited<ReturnType<typeof openAsyncMaskedRegionalHeightfield>>;
const readNode=(p:NativePlacement<Pack>,r:number,c:number,s?:AbortSignal)=>p.pack.node(r-p.row,c-p.col,s);

/** Admit a complete same-session native mosaic before exposing query ownership. */
export async function createAsyncMaskedRegionalHeightfieldMosaic(input:readonly AuthenticatedTerrainRange[],budget:TerrainStreamingBudget,signal?:AbortSignal,resolutionTiers?:ResolutionTiers){
 const policy=captureResolutionTiers(resolutionTiers);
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
 const {metadata,plans,cross,polarCross,compared,select}=planMaskedTerrainTiers(packs,policy);
 // Preflight completed before reading explicit overlap nodes. Never publish a partial mosaic.
 for(const plan of plans)for(const {p,q,r,c} of maskedMosaicOverlapNodes(plan.intersections)){
  check(signal);const a=await readNode(p,r,c,signal);check(signal);
  const b=await readNode(q,r,c,signal);check(signal);
  if(a!==b)return fail('conflicting shared source node or validity mask');
 }
 for(const n of nativeResolutionOverlapNodes(cross)){
  check(signal);const a=await n.fine.node(n.fineRow,n.fineCol,signal);check(signal);
  const b=await n.coarse.node(n.coarseRow,n.coarseCol,signal);check(signal);
  if(a!==b)return fail('conflicting cross-resolution source node or validity mask');
 }
 // Validate cross-tier physical poles using original authenticated nodes.
 for(const n of polarCross){
  check(signal);const a=await n.fine.node(n.fineRow,0,signal);check(signal);
  const b=await n.coarse.node(n.coarseRow,0,signal);check(signal);
  if(a!==b)return fail('conflicting cross-resolution polar source node or validity mask');
 }
 check(signal);
 let active=0,batchActive=false;
 const node=async(tier:number,r:number,c:number,s?:AbortSignal)=>{
  const p=plans[tier].owner(r,c);return p?readNode(p,r,c,s):null;
 };
 const sample=async(lat:number,lon:number,s?:AbortSignal):Promise<number|null>=>{
  check(s);if(active>=32)return fail('active query budget exhausted');active++;
  try{
   const q=select(lat,lon);const result=q===null?null:await sampleAsyncNativeTerrainBilinear(q.native[0],q.native[1],(r,c)=>node(q.tier,r,c,s),()=>check(s));
   check(s);return result;
  }finally{active--;}
 };
 // Each tier retains the authenticated native chunk frontier, not a resampled
 // grid. Canonical global source ordinals keep keys distinct across tiers;
 // periodic aliases must use the original pack ordinal, not placement identity.
 const ordinals=new Map(plans.flatMap(p=>p.placements).map((p,i)=>[p.pack,i]));
 const chunkKey=(tier:number,r:number,c:number)=>{
  const p=plans[tier].owner(r,c);return p?ordinals.get(p.pack)!*8193+p.pack.chunkIndex(r-p.row,c-p.col):-1;
 };
 const sampleBatch=async(queries:readonly NativeTerrainQuery[],s?:AbortSignal):Promise<(number|null)[]>=>{
  check(s);if(batchActive||active>=32)return fail('active batch budget exhausted');batchActive=true;active++;
  try{
   // Preserve the single-tier native chunk-frontier path without extra grouping.
   if(plans.length===1){
    const {count,pending}=planNativeTerrainQueries(queries,(lat,lon)=>select(lat,lon)?.native??null,()=>0);
    return await sampleAsyncNativeTerrainBatch(count,pending,(r,c)=>chunkKey(0,r,c),(r,c)=>node(0,r,c,s),()=>check(s));
   }
   // Capture all original queries exactly once before I/O. A selected tier is
   // associated with the admitted native tuple; no re-reading mutable inputs.
   const tiers=new Map<readonly [number,number],number>();
   const {count,pending}=planNativeTerrainQueries(queries,(lat,lon)=>{
    const q=select(lat,lon);if(q===null)return null;tiers.set(q.native,q.tier);return q.native;
   },native=>tiers.get(native)!);
   const results=new Array<number|null>(count).fill(null);
   for(let tier=0;tier<plans.length;tier++){
    const group=pending.filter(p=>p.key===tier);if(!group.length)continue;
    const values=await sampleAsyncNativeTerrainBatch(group.length,group.map((p,index)=>({index,native:p.native})),(r,c)=>chunkKey(tier,r,c),(r,c)=>node(tier,r,c,s),()=>check(s));
    for(let i=0;i<group.length;i++)results[group[i].index]=values[i];
   }
   check(s);return results;
  }finally{batchActive=false;active--;}
 };
 return Object.freeze({...metadata,overlapComparisons:compared,sample,sampleBatch});
}
