/**
 * File: src/world/httpTerrainChunkTransport.ts — project-owned static chunk object retrieval.
 * L2/L3 boundary; depends on authenticatedTerrainManifest.ts / authenticatedTerrainRange.ts
 * type contracts and terrainHttpRequest.ts. Consumer httpAuthenticatedTerrainRange.ts.
 * Public createHttpTerrainChunkTransport; test tests/http-terrain-chunks.ts.
 * Maps authenticated logical chunk indices to /narco-world/terrain-packs/<manifest SHA>/<index>.bin.
 * Bytes/ms; exact aligned chunk requests only, including the short last chunk. 200 only for
 * this separately identified bounded object; never falls back from a rejected range request.
 * No source rewrite, cache, retries, storage provision or terrain math; existing range reader
 * authenticates bytes. Producer scripts/narco/splitTerrainRangeChunks.py. R61 register,
 * world-reconstruction.md. Experimental, no actual static deployment verified.
 */
import type {TerrainRangeManifest} from './authenticatedTerrainManifest.ts';
import type {TerrainRangeTransport} from './authenticatedTerrainRange.ts';
import {terrainHttpAssetUrl,fetchExactTerrainBytes} from './terrainHttpRequest.ts';
/** Bind one reviewed descriptor to content-addressed static object paths. */
export function createHttpTerrainChunkTransport(manifest:TerrainRangeManifest,manifestSha256:string,origin:string,timeoutMs=15000):TerrainRangeTransport{
 // Snapshot scalar identity; the authenticated wrapper supplies a frozen verified manifest.
 const {size,chunkBytes,packSha256}=manifest;
 if(!/^[0-9a-f]{64}$/.test(manifestSha256)||!/^[0-9a-f]{64}$/.test(packSha256)||!Number.isSafeInteger(size)||size<1||size>512*1024*1024||
 !Number.isSafeInteger(chunkBytes)||chunkBytes<65536||chunkBytes>1048576||(chunkBytes&(chunkBytes-1))!==0||
 !Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>120000)throw new RangeError('Terrain static chunk: invalid descriptor or deadline');
 // Descriptor identity includes chunk size; pack SHA alone aliases different partitions.
 const first=terrainHttpAssetUrl(`/narco-world/terrain-packs/${manifestSha256}/0.bin`,origin);
 const base=first.slice(0,first.lastIndexOf('/')+1);
 return async(offset,length,signal)=>{
  signal.throwIfAborted();
  // The shared authenticated reader fetches only exact native manifest chunks.
  if(!Number.isSafeInteger(offset)||offset<0||offset>=size||offset%chunkBytes!==0||length!==Math.min(chunkBytes,size-offset))throw new RangeError('Terrain static chunk: invalid extent');
  return fetchExactTerrainBytes(base+String(offset/chunkBytes)+'.bin',length,timeoutMs,signal,200);
 };
}
