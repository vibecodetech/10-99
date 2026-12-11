/**
 * File: src/world/streaming/residentVictim.ts — deterministic transient eviction selection.
 * Purpose: find the least-recently-used eligible representation without sorting or mutating storage.
 * Responsibilities: select one victim from an iterable; explicit protection predicate;
 * tie-break by stable identifier. Non-responsibilities: deciding ownership/pins,
 * disposal, cache capacity, physical admission, bytes, geographic IO, or L2 deletion.
 * Layer L3; pure, no owned state. Depends on ECMAScript.
 * Consumers: ../chunkRamCache.ts, ../../planet/terrainResidentVictim.ts.
 * Public selectResidentVictim. Units: owner-supplied comparable recency (frames/ms).
 * Invariant: never returns an ineligible item; no candidate returns null.
 * Determinism: finite comparable recency and unique stable IDs yield the same victim
 * independent of insertion order; no side effects. Callers own admission/rollback.
 * Tests tests/world-streaming-leases.ts, tests/terrain-cache-admission.ts,
 * tests/chunk-ram-cache.ts, tests/terrain-resident-victim.ts; knowledge hierarchical-world-streaming.md, persistence.md;
 * GOV-005; CHANGELOG R97. Status: candidate, runtime CPU validation only.
 */
export function selectResidentVictim<T>(records:Iterable<T>,eligible:(record:T)=>boolean,
 recency:(record:T)=>number,identity:(record:T)=>string):T|null{
 let victim:T|null=null;
 for(const record of records){
  // A protected, visible, demanded or pending representation remains the owner's responsibility.
  if(!eligible(record))continue;
  // Compare age first, then stable identity without allocating and sorting a temporary array.
  if(victim===null||recency(record)<recency(victim)||
   (recency(record)===recency(victim)&&identity(record).localeCompare(identity(victim))<0))victim=record;
 }
 return victim;
}
