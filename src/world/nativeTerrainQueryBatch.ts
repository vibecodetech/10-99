/**
 * File: src/world/nativeTerrainQueryBatch.ts — bounded native query locality planning.
 * L2/L3 research; owns snapshot validation, locality sorting and original index correspondence.
 * Depends on Number/Array; consumers maskedTerrainQueryBatch.ts, asyncGeoidUndulationGrid.ts,
 * asyncEllipsoidalTerrainSampler.ts, asyncMaskedRegionalHeightfieldMosaic.ts,
 * asyncMaskedRegionalHeightfield.ts, asyncNativeTerrainBatch.ts (batch cap).
 * Exports NativeTerrainQuery, MAX_NATIVE_TERRAIN_BATCH, planNativeTerrainQueries.
 * Degrees in WGS84, caller-specific native indices and integer locality keys. No I/O, cache,
 * geoid arithmetic, terrain construction, result ownership or transport. All tuple components
 * captured once before asynchronous sampling; deterministic stable ties and bounded O(n) storage.
 * Reject malformed/oversized queries before payload reads; uncovered nodes omitted explicitly.
 * Tests masked-terrain-query-batch.ts, async-geoid-normalization.ts; R63 register,
 * world-reconstruction.md, CHANGELOG.md. Experimental; not active in production world.
 */
export type NativeTerrainQuery=readonly [latitude:number,longitude:number];
export const MAX_NATIVE_TERRAIN_BATCH=8192;
type NativeIndex=readonly [column:number,row:number];
/** Snapshot the whole batch before any I/O and preserve original result positions. */
export function planNativeTerrainQueries(
 queries:readonly NativeTerrainQuery[],locate:(lat:number,lon:number)=>NativeIndex|null,
 locality:(native:NativeIndex)=>number,
){
 if(!Array.isArray(queries))throw new RangeError('Native terrain: invalid or oversized query batch');
 const count=queries.length;
 if(!Number.isSafeInteger(count)||count<0||count>MAX_NATIVE_TERRAIN_BATCH)throw new RangeError('Native terrain: invalid or oversized query batch');
 const pending:{index:number;key:number;native:NativeIndex}[]=[];
 for(let index=0;index<count;index++){
  const q=queries[index];
  if(!Array.isArray(q)||q.length!==2)throw new RangeError('Native terrain: invalid batch query');
  // Read each caller-owned coordinate exactly once to avoid inconsistent validation.
  const lat=q[0],lon=q[1];
  if(!Number.isFinite(lat)||!Number.isFinite(lon))throw new RangeError('Native terrain: invalid batch query');
  const native=locate(lat,lon);
  // A missing geographical owner contributes no payload reads.
  if(native!==null)pending.push({index,key:locality(native),native});
 }
 pending.sort((a,b)=>a.key-b.key||a.index-b.index);
 return {count,pending};
}
