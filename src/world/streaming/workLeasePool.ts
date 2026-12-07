/**
 * File: src/world/streaming/workLeasePool.ts — generation-independent work admission.
 * Purpose: bound outstanding asynchronous operations independently of cached records.
 * Responsibilities: finite count admission, idempotent release, read-only telemetry.
 * Non-responsibilities: transport, asset data, priorities, cancellation, bytes, GPU,
 * persistent storage, or cache generation management.
 * Layer/state: L3; owns only live work counts and cumulative admission denials.
 * Depends on: ECMAScript. Consumers: ../chunkRamCache.ts, ../sectorPackCache.ts, ../deferredChunkMirror.ts, ./chunkInspectionView.ts.
 * Exports WorkLeasePool, WorkLeaseStats. Units: integer operation counts.
 * Contract: acquire before scheduling; release only after actual settlement (or
 * before starting rejected work); no reset that could forget abandoned operations.
 * Capacity is an explicit owner-supplied resource limit, not a memory measurement.
 * Deterministic synchronous accounting; no IO or external side effects.
 * Failure: invalid capacity throws; exhausted capacity returns null and increments
 * diagnostic counter. Idempotent releases cannot underflow or release another lease.
 * Tests: tests/world-streaming-leases.ts, tests/chunk-ram-cache.ts, tests/deferred-chunk-mirror.ts.
 * Knowledge: hierarchical-world-streaming.md, persistence.md; GOV-005; CHANGELOG R97.
 * Status: candidate implementation, not deployed; byte and GPU budgets remain open.
 */
export interface WorkLeaseStats {
 readonly capacity:number;
 readonly outstanding:number;
 readonly peakOutstanding:number;
 readonly denied:number;
}

export class WorkLeasePool {
 private outstanding=0;
 private peakOutstanding=0;
 private denied=0;
 constructor(private readonly capacity:number){
  if(!Number.isSafeInteger(capacity)||capacity<1)throw new RangeError('Invalid streaming work capacity');
 }

 /** A generation reset does not end the lifetime of already admitted work. */
 tryAcquire(): (()=>void)|null {
  if(this.outstanding>=this.capacity){
   // Saturate the diagnostic counter instead of losing integer precision over time.
   this.denied=Math.min(Number.MAX_SAFE_INTEGER,this.denied+1);
   return null;
  }
  this.outstanding++;
  this.peakOutstanding=Math.max(this.peakOutstanding,this.outstanding);
  let held=true;
  return ()=>{
   // A repeated cleanup cannot release another request's capacity.
   if(!held)return;
   held=false;
   this.outstanding--;
  };
 }

 /** Return a detached snapshot, never a mutable handle into accounting state. */
 stats():WorkLeaseStats{
  return Object.freeze({capacity:this.capacity,outstanding:this.outstanding,peakOutstanding:this.peakOutstanding,denied:this.denied});
 }
}
