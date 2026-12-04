/**
 * File: src/world/httpTerrainRangeTransport.ts — strict HTTP 206 pack-byte retrieval.
 * L2/L3 boundary; depends on terrainHttpRequest.ts, authenticatedTerrainRange.ts type.
 * Consumer httpAuthenticatedTerrainRange.ts; tests/http-terrain-range.ts.
 * Public createHttpTerrainRangeTransport. Units bytes and milliseconds; validates pack
 * extent and exact requested range. Only project-owned canonical same-origin asset paths.
 * No cache, retry, writes or external geo API. Whole-file fallback rejected; shared HTTP
 * policy enforces deadline/response/stream bounds. Hashing remains in authenticated reader.
 * R61 register, world-reconstruction.md, CHANGELOG.md. Experimental; not deployed.
 */
import type {TerrainRangeTransport} from './authenticatedTerrainRange.ts';
import {terrainHttpAssetUrl,fetchExactTerrainBytes} from './terrainHttpRequest.ts';
/** Create one bounded transport bound to a reviewed immutable pack extent. */
export function createHttpTerrainRangeTransport(path:string,origin:string,size:number,timeoutMs=15000):TerrainRangeTransport{
 const url=terrainHttpAssetUrl(path,origin);
 if(!Number.isSafeInteger(size)||size<1||size>512*1024*1024||
 !Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>120000)throw new RangeError('Terrain HTTP range: invalid pack extent or deadline');
 return async(offset,length,signal)=>{
  signal.throwIfAborted();
  if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(length)||offset<0||length<1||length>1024*1024||offset+length>size)throw new RangeError('Terrain HTTP range: invalid requested extent');
  // A Range request must return exactly the requested representation, not a full file.
  return fetchExactTerrainBytes(url,length,timeoutMs,signal,206,`bytes=${offset}-${offset+length-1}`,`bytes ${offset}-${offset+length-1}/${size}`);
 };
}
