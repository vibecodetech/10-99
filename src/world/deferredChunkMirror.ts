/**
 * File: src/world/deferredChunkMirror.ts — bounded optional verified L2 mirrors.
 * Purpose: defer optional IndexedDB copies until verified RAM readiness without
 * retaining an unbounded backlog of chunk payloads or active write transactions.
 * Responsibilities: count admission through actual settlement, generation check
 * at dispatch, explicit failure reporting, immutable work telemetry.
 * Non-responsibilities: required L2 acquisition, checksum verification, cache
 * eviction, persistent deletion, byte/GPU budgeting, transport cancellation.
 * Layer L3/L2 boundary; owns work leases, never authoritative asset data.
 * Depends on src/world/streaming/workLeasePool.ts and ECMAScript timers/promises.
 * Consumers: src/world/narcoWorldRepo.ts; tests/deferred-chunk-mirror.ts.
 * Exports DeferredChunkMirror, MirrorFailure. Units: integer operation counts.
 * Contract: optional admission denial must not delay verified RAM publication;
 * no queue beyond admitted tasks. Lease survives generation invalidation and
 * is released only on actual settlement or failed dispatch. No reset on flush.
 * Already-started immutable L2 writes can finish after L3 retirement. A later
 * load can retry an omitted browser mirror from permanent native artifacts.
 * Failure: denied/failed writes reported explicitly; callback exceptions logged.
 * Tests tests/deferred-chunk-mirror.ts; knowledge persistence.md,
 * hierarchical-world-streaming.md; GOV-005; CHANGELOG R99.
 * Status: candidate; browser storage latency and byte cost not measured.
 */
import {WorkLeasePool,type WorkLeaseStats} from './streaming/workLeasePool.ts';
export type MirrorFailure='capacity'|'write-failed'|'dispatch-failed';

export class DeferredChunkMirror {
 private readonly work:WorkLeasePool;
 constructor(capacity=12,private readonly dispatch:(task:()=>void)=>void=task=>{setTimeout(task,0);}){
  this.work=new WorkLeasePool(capacity);
 }
 getWorkStats():WorkLeaseStats{return this.work.stats();}
 /** Reserve before retaining callbacks; return false when optional work is omitted. */
 schedule(current:()=>boolean,write:()=>Promise<boolean>,warn:(reason:MirrorFailure)=>void):boolean{
  // Diagnostics must never turn a verified data load into a failed one.
  const report=(reason:MirrorFailure)=>{
   try{warn(reason);}catch(error){console.error('Chunk mirror diagnostic failed',error);}
  };
  const release=this.work.tryAcquire();
  if(!release){report('capacity');return false;}
  try{
   // Task boundary preserves verified RAM readiness ahead of serialization and IO.
   this.dispatch(()=>{
    void Promise.resolve().then(async()=>{
     // Check immediately before invoking the write, not before another microtask.
     if(!current())return;
     if(!await write())report('write-failed');
    }).catch(()=>report('write-failed')).finally(release);
   });
  }catch{
   // Failed dispatch never leaves an unstarted operation charged.
   release();report('dispatch-failed');return false;
  }
  return true;
 }
}
