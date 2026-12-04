/**
 * File: src/world/terrainReviewSession.ts — opt-in reviewed terrain session bootstrap.
 * L3 experimental; depends on terrainAssetCatalogue.ts, terrainCatalogueSession.ts,
 * terrainHttpRequest.ts and terrainStreamingBudget.ts. Consumers localEnvironment.ts,
 * scripts/verifyTerrainReviewRelease.mjs, tests/terrain-asset-catalogue.ts.
 * Public parseTerrainReviewConfig, verifyTerrainReviewSelection, openReviewedTerrainSession; explicit build-time trust
 * anchor and exact decoded catalogue size, selected terrain IDs and geoid ID. No URL input.
 * R68 reusable selection checks both admitted SHA-256 and decoded byteLength.
 * Owns one bounded shared budget per opened session; same-origin authenticated static bytes.
 * Only reviewed DTM may become a bare-ground candidate (DSM rejected before pack access).
 * Missing/malformed config is not auto-admitted; cancellation and failures release resources.
 * WGS84 ellipsoidal metres, bytes, ms. No fallback, paid infrastructure, L2 writes or gameplay authority.
 * R67 register, operations.md; tests/player-terrain-patch-review.ts. Experimental only.
 */
import {verifyTerrainAssetCatalogue,isTerrainAssetCatalogue,type TerrainAssetCatalogue} from './terrainAssetCatalogue.ts';
import {openTerrainCatalogueSession} from './terrainCatalogueSession.ts';
import {terrainHttpAssetUrl,fetchTerrainCatalogueBytes} from './terrainHttpRequest.ts';
import {createTerrainStreamingBudget} from './terrainStreamingBudget.ts';
const MiB=1048576;
const reviewedConfigs=new WeakSet<object>();
export interface TerrainReviewConfig{readonly sha256:string;readonly bytes:number;readonly terrainIds:readonly string[];readonly geoidId:string|null}
/** Only an explicit reviewed build setting enables candidate world construction. */
export function parseTerrainReviewConfig(raw:string|undefined):TerrainReviewConfig|null{
 if(raw===undefined||raw==='')return null;
 if(raw.length>16384)throw RangeError('Terrain review config too large');
 const value=JSON.parse(raw) as unknown;
 if(!value||typeof value!=='object'||Array.isArray(value))throw RangeError('Invalid terrain review config');
 const v=value as Record<string,unknown>,{sha256,bytes,terrainIds,geoidId}=v;
 const id=(s:unknown):s is string=>typeof s==='string'&&s.trim()===s&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(s);
 if(Object.keys(v).length!==4||typeof sha256!=='string'||sha256.length!==64||!/^[a-f0-9]{64}$/.test(sha256)||
 typeof bytes!=='number'||!Number.isInteger(bytes)||bytes<1||bytes>MiB||!Array.isArray(terrainIds)||terrainIds.length<1||terrainIds.length>8||!terrainIds.every(id)||new Set(terrainIds).size!==terrainIds.length||(geoidId!==null&&!id(geoidId)))throw RangeError('Invalid terrain review config');
 const config=Object.freeze({sha256,bytes,terrainIds:Object.freeze([...terrainIds]),geoidId});
 reviewedConfigs.add(config);return config;
}
/** Validate the same ground selection at runtime and release preparation. */
export function verifyTerrainReviewSelection(config:TerrainReviewConfig,catalogue:TerrainAssetCatalogue):void{
 if(!reviewedConfigs.has(config)||!isTerrainAssetCatalogue(catalogue)||config.sha256!==catalogue.sha256||config.bytes!==catalogue.byteLength)throw RangeError('Terrain review trust anchor mismatch');
 // DSM can include roofs/canopies and must not become bare ground.
 const selected=config.terrainIds.map(id=>catalogue.entries.find(e=>e.id===id));
 const terrains=selected.map(entry=>{
  if(entry?.kind!=='rhe2'||entry.surfaceKind!=='DTM')throw RangeError('Terrain review requires reviewed DTM ground assets');
  return entry;
 });
 const datum=terrains[0].verticalDatum,geoid=catalogue.entries.find(e=>e.id===config.geoidId);
 if(terrains.some(e=>e.verticalDatum!==datum)||(datum==='EPSG:4979'?config.geoidId!==null:geoid?.kind!=='geoid'||geoid.review.verticalDatum!==datum))throw RangeError('Terrain review requires matching terrain and geoid datum');
}
/** Bounded experimental session; explicit selection only, no live world authority. */
export async function openReviewedTerrainSession(config:TerrainReviewConfig,origin:string,signal:AbortSignal){
 signal.throwIfAborted();
 if(!reviewedConfigs.has(config))throw RangeError('Parsed terrain review config required');
 const budget=createTerrainStreamingBudget({maxReaders:9,maxCacheBytes:36*MiB,maxActiveReads:8,maxReadBytes:8*MiB,maxActiveChunks:1,maxQueuedChunks:8,maxInFlightBytes:2*MiB});
 const release=budget.reserveAdmission(config.bytes);let catalogue;
 try{
  const url=terrainHttpAssetUrl('/narco-world/terrain-packs/catalogue.json',origin);
  const bytes=await budget.runChunk(2*config.bytes,signal,()=>fetchTerrainCatalogueBytes(url,config.bytes,15000,signal));
  catalogue=await verifyTerrainAssetCatalogue(bytes,config.sha256);signal.throwIfAborted();
  verifyTerrainReviewSelection(config,catalogue);
 }finally{release();}
 return openTerrainCatalogueSession(catalogue,config.terrainIds,config.geoidId,{budget,origin,signal,maxCachedChunks:4});
}
