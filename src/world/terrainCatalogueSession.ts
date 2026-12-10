/**
 * R68 session wraps reference-preserving scalar/batch methods in the same cancellation lifetime.
 * File: src/world/terrainCatalogueSession.ts — explicit reviewed geographical session composition.
 * L2/L3 experimental. Depends on terrainAssetCatalogue.ts, terrainStreamingBudget.ts,
 * terrainHttpRequest.ts, httpAuthenticatedTerrainRange.ts, asyncMaskedRegionalHeightfield.ts,
 * asyncMaskedRegionalHeightfieldMosaic.ts, asyncGeoidUndulationGrid.ts, asyncEllipsoidalTerrainSampler.ts.
 * Consumers terrainReviewSession.ts (R67 optional player-demand candidate construction),
 * tests/terrain-asset-catalogue.ts; not authoritative for live game terrain.
 * Owns explicit selected asset admission and range lifetime; never selects fallback geography.
 * Uses same-origin manifest-addressed static objects only; full JSON descriptors may be Fetch-decoded; trusted catalogue supplied by caller.
 * Bounded descriptor fetch through shared budget, sequential admission, rollback all ranges
 * on any failure; returned close cancels and releases volatile resources. No permanent writes.
 * WGS84 degrees/metres, exact identities; at most 64 terrain packs and one reviewed geoid.
 * R73 optional explicit source-SHA resolution tiers; no automatic LOD, player
 * priority, collision or production promotion. Depends on maskedTerrainResolutionTiers.ts.
 * R66 register, world-reconstruction.md. Tests terrain-asset-catalogue.ts.
 */
import {isTerrainAssetCatalogue,verifyCatalogueTerrainMetadata,type TerrainAssetCatalogue,type TerrainAssetEntry} from './terrainAssetCatalogue.ts';
import {isTerrainStreamingBudget,type TerrainStreamingBudget} from './terrainStreamingBudget.ts';
import {terrainHttpAssetUrl,fetchTerrainManifestBytes} from './terrainHttpRequest.ts';
import {openHttpAuthenticatedTerrainChunks} from './httpAuthenticatedTerrainRange.ts';
import type {AuthenticatedTerrainRange} from './authenticatedTerrainRange.ts';
import {openAsyncMaskedRegionalHeightfield} from './asyncMaskedRegionalHeightfield.ts';
import {createAsyncMaskedRegionalHeightfieldMosaic} from './asyncMaskedRegionalHeightfieldMosaic.ts';
import {openAsyncGeoidUndulationGrid} from './asyncGeoidUndulationGrid.ts';
import {createAsyncEllipsoidalTerrainSampler} from './asyncEllipsoidalTerrainSampler.ts';

import {captureResolutionTiers,type ResolutionTiers} from './maskedTerrainResolutionTiers.ts';

const fail=(why:string):never=>{throw new RangeError('Terrain catalogue session: '+why);};
export interface TerrainCatalogueSessionOptions {
 readonly budget:TerrainStreamingBudget;readonly origin?:string;readonly timeoutMs?:number;
 readonly resolutionTiers?:ResolutionTiers;
 readonly maxCachedChunks?:number;readonly maxPendingChunks?:number;readonly signal?:AbortSignal;
}
/** Compose existing validated readers; on error no partial sampler or stranded reader is published. */
export async function openTerrainCatalogueSession(catalogue:TerrainAssetCatalogue,terrainIds:readonly string[],geoidId:string|null,options:TerrainCatalogueSessionOptions){
 if(!isTerrainAssetCatalogue(catalogue)||!Array.isArray(terrainIds))return fail('invalid catalogue or selection');
 const resolutionTiers=captureResolutionTiers(options.resolutionTiers);
 const count=terrainIds.length;
 if(!Number.isSafeInteger(count)||count<1||count>64)return fail('invalid catalogue or selection');
 const {budget,origin=globalThis.location?.origin,timeoutMs=15000,maxCachedChunks=4,maxPendingChunks=4,signal}=options;
 if(!isTerrainStreamingBudget(budget)||!origin)return fail('shared budget and project origin required');
 if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>120000||!Number.isInteger(maxCachedChunks)||maxCachedChunks<1||maxCachedChunks>16||!Number.isInteger(maxPendingChunks)||maxPendingChunks<1||maxPendingChunks>8)return fail('invalid resource options');
 const projectOrigin=origin;
 const lifetime=new AbortController(),s=signal?AbortSignal.any([signal,lifetime.signal]):lifetime.signal;
 s.throwIfAborted();
 // Snapshot all IDs before starting network work; never fall back to another source.
 const ids:string[]=[];
 // Indexed bounded capture avoids caller-provided iteration and sparse selection.
 for(let i=0;i<count;i++){const id=terrainIds[i];if(typeof id!=='string')return fail('invalid terrain selection');ids.push(id);}
 const selected=ids.map(id=>catalogue.entries.find(e=>e.id===id));
 if(new Set(ids).size!==ids.length||selected.some(e=>!e||e.kind!=='rhe2'))return fail('unknown or duplicate terrain selection');
 const terrains=selected as Extract<TerrainAssetEntry,{kind:'rhe2'}>[];
 // The explicit policy must cover exactly the authenticated catalogue selection.
 if(resolutionTiers){
  const hashes=resolutionTiers.flat(),expected=new Set(terrains.map(e=>e.sourceSha256));
  if(hashes.length!==terrains.length||hashes.some(h=>!expected.has(h)))return fail('resolution tier selection differs from catalogue');
 }
 const geoid=geoidId===null?undefined:catalogue.entries.find(e=>e.id===geoidId);
 const datum=terrains[0].verticalDatum;
 if(terrains.some(e=>e.verticalDatum!==datum)||(datum==='EPSG:4979'?geoidId!==null:geoid?.kind!=='geoid'||geoid.review.verticalDatum!==datum))return fail('incompatible geoid or terrain datum selection');
 const ranges:AuthenticatedTerrainRange[]=[];
 const close=()=>{signal?.removeEventListener('abort',close);lifetime.abort();for(const range of ranges)range.close();};
 signal?.addEventListener('abort',close,{once:true});
 async function open(entry:TerrainAssetEntry){
  s.throwIfAborted();
  // Charge the pending manifest request before any I/O. Existing reader admission
  // takes over synchronously after fetch; the returned buffer is independently hashed.
  const release=budget.reserveAdmission(entry.manifestBytes);
  let descriptor:ArrayBuffer;
  try{
   const url=terrainHttpAssetUrl(`/narco-world/terrain-packs/${entry.manifestSha256}/manifest.json`,projectOrigin);
   descriptor=await budget.runChunk(2*entry.manifestBytes,s,()=>fetchTerrainManifestBytes(url,entry.manifestBytes,timeoutMs,s));
  }finally{release();}
  s.throwIfAborted();
  const range=await openHttpAuthenticatedTerrainChunks(descriptor,entry.manifestSha256,{budget,origin:projectOrigin,timeoutMs,maxCachedChunks,maxPendingChunks});
  ranges.push(range);s.throwIfAborted();
  if(range.manifest.packSha256!==entry.packSha256||range.size!==entry.packBytes)return fail('manifest differs from reviewed asset');
  return range;
 }
 try{
  const terrainRanges:AuthenticatedTerrainRange[]=[];
  for(const entry of terrains){const range=await open(entry);terrainRanges.push(range);}
  // Compare each actual native header before returning even a single-pack sampler.
  const readers=[];for(let i=0;i<terrains.length;i++){const reader=await openAsyncMaskedRegionalHeightfield(terrainRanges[i],s);verifyCatalogueTerrainMetadata(terrains[i],reader.meta);readers.push(reader);}
  const terrain=readers.length===1?readers[0]:await createAsyncMaskedRegionalHeightfieldMosaic(terrainRanges,budget,s,resolutionTiers);
  const grid=geoid?.kind==='geoid'?await openAsyncGeoidUndulationGrid(await open(geoid),geoid.review,s):undefined;
  const sampler=createAsyncEllipsoidalTerrainSampler(terrain,grid);s.throwIfAborted();
  // Do not leak the raw sampler: session close and opening signal also cover later queries.
  const combine=(q?:AbortSignal)=>q?AbortSignal.any([s,q]):s;
  const {sample:_,sampleBatch:__,sampleReference:___,sampleReferenceBatch:____,...metadata}=sampler;
  return Object.freeze({catalogueSha256:catalogue.sha256,meta:Object.freeze({...metadata,...(resolutionTiers?{resolutionTiers,sourceSha256:Object.freeze(terrains.map(e=>e.sourceSha256).sort())}:{})}),
   sample:(lat:number,lon:number,q?:AbortSignal)=>sampler.sample(lat,lon,combine(q)),
   sampleBatch:(queries:Parameters<typeof sampler.sampleBatch>[0],q?:AbortSignal)=>sampler.sampleBatch(queries,combine(q)),
   sampleReference:(lat:number,lon:number,q?:AbortSignal)=>sampler.sampleReference(lat,lon,combine(q)),
   sampleReferenceBatch:(queries:Parameters<typeof sampler.sampleReferenceBatch>[0],q?:AbortSignal)=>sampler.sampleReferenceBatch(queries,combine(q)),close});
 }catch(error){close();throw error;}
}
