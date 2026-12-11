/**
 * File: src/world/streaming/byteLeasePool.ts — bounded owned-buffer accounting.
 * Purpose: charge declared byte extents before allocation and keep them charged
 * for the owner's full logical lifetime. Responsibilities: safe integer admission,
 * idempotent release and immutable statistics. Non-responsibilities: allocation,
 * garbage collection, GPU residency, scheduling, cache policy, L2 storage.
 * Layer L3; owns counters only. Depends on ECMAScript. Consumers:
 * src/planet/terrainBufferStorage.ts, tests/terrain-buffer-budget.ts,
 * tests/terrain-tile-publication.ts (R186 logical ownership fault regression).
 * Exports ByteLeasePool. Units: bytes. Deterministic, synchronous, no IO.
 * Invariants: 0 <= charged <= capacity; never reset outstanding leases.
 * Failure: invalid extent/capacity throws; insufficient capacity returns null.
 * Accounting is for explicitly owned buffers, not process heap or GPU memory.
 * Knowledge hierarchical-world-streaming.md, persistence.md; GOV-005; CHANGELOG R98.
 * Status: candidate implementation; hardware measurements pending.
 */
export class ByteLeasePool {
 private charged=0;
 private peak=0;
 constructor(readonly capacity:number){
  if(!Number.isSafeInteger(capacity)||capacity<1)throw new RangeError('Invalid byte capacity');
 }
 tryReserve(bytes:number):(()=>void)|null{
  // Subtraction avoids overflow even near the safe integer boundary.
  if(!Number.isSafeInteger(bytes)||bytes<1)throw new RangeError('Invalid byte extent');
  if(bytes>this.capacity-this.charged)return null;
  this.charged+=bytes;this.peak=Math.max(this.peak,this.charged);
  let held=true;
  return ()=>{
   // Cleanup of one owned extent cannot release another extent.
   if(!held)return;
   held=false;this.charged-=bytes;
  };
 }
 stats(){return Object.freeze({capacityBytes:this.capacity,chargedBytes:this.charged,peakChargedBytes:this.peak});}
}
