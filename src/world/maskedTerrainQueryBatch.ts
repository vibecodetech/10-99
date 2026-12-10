/**
 * File: src/world/maskedTerrainQueryBatch.ts — bounded, locality-ordered native terrain queries.
 * L2 experimental; owns only transient query ordering and result-index correspondence.
 * Depends on nativeTerrainQueryBatch.ts; consumer maskedRegionalHeightfield.ts.
 * Public planMaskedTerrainBatch, sampleMaskedTerrainBatch, MaskedTerrainQuery, MAX_MASKED_TERRAIN_BATCH.
 * Inputs WGS84 [latitude, longitude] degrees; locate returns [column,row] indices
 * or null for uncovered geography. Results source-datum metres or null, original order.
 * Validate every query before reading payload; group by anchor tile, stable ties.
 * R76 optional stored-column mapping preserves actual tile locality for the
 * virtual closing column. No extra cache, extrapolation, persistence, HTTP,
 * geoid conversion or GPU/physics.
 * Explicit RangeError for malformed or oversized batch; sampling errors propagate.
 * Deterministic bounded synchronous planning; O(n log n) order, O(n) temporary state.
 * R59 shared tile plan historically fed both readers; R65 async readers now use asyncNativeTerrainBatch.ts. R63 shared admission remains.
 * Tests tests/masked-terrain-query-batch.ts; world-reconstruction.md, R54 register.
 * Experimental; runtime integration and performance acceptance not established.
 */
import {planNativeTerrainQueries,MAX_NATIVE_TERRAIN_BATCH,type NativeTerrainQuery} from './nativeTerrainQueryBatch.ts';
export type MaskedTerrainQuery=NativeTerrainQuery;
export const MAX_MASKED_TERRAIN_BATCH=MAX_NATIVE_TERRAIN_BATCH;
type NativeIndex=readonly [column:number,row:number];
/** Order by the existing native tile locality while sharing global batch validation. */
export function planMaskedTerrainBatch(
 queries:readonly MaskedTerrainQuery[],tileCells:number,tileColumns:number,
 locate:(lat:number,lon:number)=>NativeIndex|null,storageColumn:(column:number)=>number=column=>column,
){
 const {count,pending}=planNativeTerrainQueries(queries,locate,native=>Math.floor(native[1]/tileCells)*tileColumns+Math.floor(storageColumn(Math.floor(native[0]))/tileCells));
 // Preserve the historical public plan shape for existing terrain callers.
 return {results:new Array<number|null>(count).fill(null),pending:pending.map(({index,key,native})=>({index,tile:key,native}))};
}
/** Retain original result order while sharing the existing tile cache across nearby queries. */
export function sampleMaskedTerrainBatch(
 queries:readonly MaskedTerrainQuery[],tileCells:number,tileColumns:number,
 locate:(lat:number,lon:number)=>NativeIndex|null,sample:(column:number,row:number)=>number|null,
 storageColumn?:(column:number)=>number,
): (number|null)[]{
 const {results,pending}=planMaskedTerrainBatch(queries,tileCells,tileColumns,locate,storageColumn);
 for(const q of pending)results[q.index]=sample(q.native[0],q.native[1]);
 return results;
}
