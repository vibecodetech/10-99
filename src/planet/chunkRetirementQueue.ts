/**
 * File: src/planet/chunkRetirementQueue.ts — post-publication resource retirement.
 * Purpose: separate fallible Three.js disposal callbacks from actor admission.
 * Responsibilities: one bounded retired neighborhood batch, deferred cleanup,
 * explicit failures and counts. Non-responsibilities: RAM demand, mesh/collider
 * publication, GPU synchronization, persistent storage, arbitrary callback rollback.
 * Layer L3; owns detached retirement obligations only. Depends on supplied release
 * contract (narcoChunk3dManager.ts disposeEntry / chunkGpuResources.ts).
 * Consumer: narcoChunk3dManager.ts; tests/chunk-replacement-transaction.ts.
 * Public ChunkRetirementQueue<T>, stats, isDraining, enqueue, drain.
 * Units: resource-bundle counts; deterministic FIFO within one synchronous batch.
 * Lifecycle: drain on next microtask or before next reconciliation/flush; no
 * async IO, no L2 mutation. Manager prohibits reentry during retirement.
 * Invariant: one neighborhood batch at a time, exactly one release attempt per
 * member; errors are diagnostic after commit, never a rejected actor handoff.
 * Limit: arbitrary disposal listener effects and actual GPU release not certified.
 * Knowledge hierarchical-world-streaming.md, unified-construction.md,
 * validation.md, CHANGELOG R106. Status: uncommitted; hardware not verified.
 */
export class ChunkRetirementQueue<T> {
 private pending:readonly T[]=[];
 private draining=false;
 private retired=0;
 private failed=0;
 constructor(private readonly release:(entry:T)=>void){}
 get isDraining():boolean{return this.draining;}
 stats(){return Object.freeze({pending:this.pending.length,retired:this.retired,failed:this.failed});}
 /** A manager drains its previous batch before any new physical reconciliation. */
 enqueue(entries:readonly T[]):void{
  if(!entries.length)return;
  if(this.pending.length||this.draining)throw Error('Chunk retirement batch overlap');
  this.pending=entries;
  // The current synchronous caller can finish relocation before disposal events.
  queueMicrotask(()=>this.drain());
 }
 /** All resources are attempted even if a listener throws. Report the failed
  * retirement separately: the previously committed registries stay authoritative. */
 drain():void{
  if(this.draining||!this.pending.length)return;
  const entries=this.pending;this.pending=[];this.draining=true;
  const errors:unknown[]=[];
  try{
   for(const entry of entries){
    try{this.release(entry);}catch(error){errors.push(error);this.failed=Math.min(Number.MAX_SAFE_INTEGER,this.failed+1);}
    finally{this.retired=Math.min(Number.MAX_SAFE_INTEGER,this.retired+1);}
   }
  }finally{this.draining=false;}
  if(errors.length)console.error('Committed chunk retirement failed',new AggregateError(errors,'Committed chunk retirement failed'));
 }
}
