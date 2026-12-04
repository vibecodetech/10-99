/**
 * File: src/world/httpAuthenticatedTerrainRange.ts — bind reviewed pack to HTTP ranges.
 * L2/L3 boundary; depends on authenticatedTerrainManifest.ts, authenticatedTerrainRange.ts,
 * httpTerrainRangeTransport.ts, httpTerrainChunkTransport.ts. Consumers tests/http-terrain-range.ts,
 * tests/http-terrain-chunks.ts, terrainCatalogueSession.ts (static session binding), future world loader.
 * Public openHttpAuthenticatedTerrainRange, openHttpAuthenticatedTerrainChunks, HttpTerrainRangeOptions.
 * Owns manifest/transport binding only; forwards optional shared R62 session budget.
 * Does not own cache, scheduler, interpolation or storage.
 * Manifest verification is performed once by range admission, under its optional shared
 * pre-hash lease; authenticated size is used for HTTP.
 * Uses browser origin by default, explicit origin for non-browser local test hosts.
 * Exact independent manifest trust anchor required. Bytes and milliseconds; no geographic API.
 * Explicit validation and transport errors; caller owns range close lifecycle. No auto-retry.
 * Tests/http-terrain-range.ts, tests/http-terrain-chunks.ts; R61–R63 register, world-reconstruction.md. Experimental, not deployed.
 */
import {type TerrainRangeManifest} from './authenticatedTerrainManifest.ts';
import {openAuthenticatedTerrainRangeWithTransport,type AuthenticatedTerrainRange,type TerrainRangeTransport} from './authenticatedTerrainRange.ts';
import {createHttpTerrainRangeTransport} from './httpTerrainRangeTransport.ts';
import {createHttpTerrainChunkTransport} from './httpTerrainChunkTransport.ts';
import type {TerrainStreamingBudget} from './terrainStreamingBudget.ts';
export interface HttpTerrainRangeOptions{
 readonly budget?:TerrainStreamingBudget;
 readonly origin?:string;
 readonly timeoutMs?:number;
 readonly maxCachedChunks?:number;
 readonly maxPendingChunks?:number;
}
/** Shared single-verification descriptor and transport binding, with no network I/O at admission. */
async function openHttp(input:ArrayBuffer,expectedSha256:string,options:HttpTerrainRangeOptions,make:(m:TerrainRangeManifest,origin:string,deadline:number)=>TerrainRangeTransport):Promise<AuthenticatedTerrainRange>{
 // Snapshot options; the range admission owns the sole verified manifest snapshot.
 const {origin=globalThis.location?.origin,timeoutMs=15000,maxCachedChunks=4,maxPendingChunks=4,budget}=options;
 if(!origin)throw new RangeError('Terrain HTTP range: missing project origin');
 return openAuthenticatedTerrainRangeWithTransport(input,expectedSha256,m=>make(m,origin,timeoutMs),maxCachedChunks,maxPendingChunks,budget);
}

/** Use an origin that explicitly supports exact partial-content responses. */
export function openHttpAuthenticatedTerrainRange(input:ArrayBuffer,expectedSha256:string,path:string,options:HttpTerrainRangeOptions={}):Promise<AuthenticatedTerrainRange>{
 return openHttp(input,expectedSha256,options,(m,origin,deadline)=>createHttpTerrainRangeTransport(path,origin,m.size,deadline));
}
/** Explicitly select content-addressed static objects; no full-file range fallback. */
export function openHttpAuthenticatedTerrainChunks(input:ArrayBuffer,expectedSha256:string,options:HttpTerrainRangeOptions={}):Promise<AuthenticatedTerrainRange>{
 return openHttp(input,expectedSha256,options,(m,origin,deadline)=>createHttpTerrainChunkTransport(m,expectedSha256,origin,deadline));
}
