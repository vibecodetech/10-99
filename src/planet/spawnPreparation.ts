/**
 * src/planet/spawnPreparation.ts — Awaits optional prepareAssets before claim in earthSceneScript.ts. Rechecks generation on resolution.
 * Implemented R211. See tests/architecture-stream.ts, r211-map.md, r211-release-audit.md and CHANGELOG.md.
 * File: src/planet/spawnPreparation.ts — generation-safe destination preparation.
 * Layer L3 scene coordination; owns one pending request and RAM lease, not
 * player coordinates, renderer, UI, world data or geometry.
 * Depends on injected repository reserve/load, construction and feedback contracts.
 * Consumers earthSceneScript.ts, sceneFlightReturn.ts; tests/spawn-preparation.ts
 * and tests/scene-flight-return.ts.
 * Public SpawnPreparation.prepare/cancel and one-use SpawnAuthorization.
 * Units: chunk IDs, monotonic scheduling
 * milliseconds. One active generation; superseded requests cannot construct.
 * Yield an event-loop task before work and before synchronous infrastructure
 * publication; keep prior render demand during IO. Always release reservations.
 * Failure: first failed chunk terminates the gate immediately; timeout reports pending IDs.
 * Diagnostics: SPAWN_PREPARATION_PHASE structured phase/count/timing records,
 * consumed by tests/browser/spawn_diagnostics.py; no raw error strings in trace.
 * Console diagnostics are generation-scoped and never claim actual player spawn.
 * Failure: timeout/load/construct failure explicitly reports, never claims spawn.
 * R102: the coordinator releases each acquired reservation exactly once and
 * rejects a generation superseded during synchronous construction.
 * R103: claim generation before retiring callbacks, and recheck after successful
 * lease release. Latest synchronous reentrant request wins. Success returns a
 * generation-bound one-use authorization, checked at the actual handoff after await.
 * R104: preparation loads, pins and stages detached assets; claim synchronously assembles, runs
 * optional post-construction work and retires the lease before actor publication.
 * Unclaimed permits expire, or can be discarded without retiring a newer owner.
 * R105: monotonic absolute deadlines also reject late readiness/claims when
 * synchronous work delays timer dispatch. Timer expiry cannot notify over a newer owner.
 * R105 passes a current-owner predicate into physical staging; the manager
 * rejects supersession before its RAM/mesh/collision commit boundary.
 * Limit: cannot preempt synchronous construction or abort shared source fetch;
 * a claimed authorization does not roll back subsequently published scene changes.
 * Knowledge continuous-repair-loop.md, persistence.md; CHANGELOG.md v0.1.20-alpha.
 * Status experimental, browser acceptance pending.
 */
type Request={
 ids:readonly string[];
 reserve:(ids:readonly string[])=>()=>void;
 load:(id:string)=>Promise<boolean>;
 /** Warm detached assets under the same lease. This cannot publish player state. */
 prepareAssets?:()=>Promise<void>;
 /** Construction must recheck this predicate before irreversible publication. */
 construct:(canPublish:()=>boolean)=>void;
 /** Recheck exclusive physical ownership at the actual construction boundary. */
 canConstruct?:()=>boolean;
 notify:(message:string,durationMs:number)=>void;
};
type Pending={generation:number;release:()=>void;cancelWait:()=>void};
/** Readiness is not authority: a consumer must claim once immediately before mutation. */
export interface SpawnAuthorization{
 readonly isCurrent:()=>boolean;
 readonly claim:(afterConstruct?:()=>void)=>boolean;
 readonly discard:()=>void;
}
const yieldTask=()=>new Promise<void>(resolve=>setTimeout(resolve,0));

export class SpawnPreparation{
 private generation=0;
 private pending:Pending|null=null;
 constructor(private readonly timeoutMs=15000){
  if(!Number.isFinite(timeoutMs)||timeoutMs<=0)throw Error('Invalid spawn load deadline');
 }
 /** Cancellation invalidates only this request; verified shared IO may finish. */
 cancel():void{
  this.generation++;
  this.retirePending();
 }
 /** Retire only the detached prior owner, without changing a newer generation. */
 private retirePending():void{
  if(this.pending){
   // Detach before calling external cleanup; a callback may synchronously reenter.
   const retired=this.pending;this.pending=null;
   retired.cancelWait();retired.release();
  }
 }
 async prepare(input:Request):Promise<SpawnAuthorization|null>{
  // Claim the generation before retiring the old lease: its release callback
  // may synchronously enter prepare again and must own a distinct newer token.
  const generation=++this.generation;
  let timer:ReturnType<typeof setTimeout>|undefined;
  let permitTimer:ReturnType<typeof setTimeout>|undefined;
  let transferred=false;
  let release:()=>void=()=>{};
  let cancelWait:()=>void=()=>{};
  const cancelled=new Promise<boolean>(resolve=>{cancelWait=()=>resolve(false);});
  const current=()=>generation===this.generation;
  const start=performance.now();
  let phase:'reserve'|'load'|'construct'='reserve';
  // Emit bounded typed phase records around actual synchronous construction.
  // Never include arbitrary exception messages, URLs or source contents.
  const report=(event:'begin'|'load_ready'|'construct_begin'|'construct_end'|'failure'|'cancelled',reason:'none'|'deadline'|'chunk_unavailable'|'exception'|'superseded'='none')=>{
   console.info('SPAWN_PREPARATION_PHASE',JSON.stringify({event,phase,reason,generation,chunkCount:input.ids.length,elapsedMs:Math.round(performance.now()-start)}));
  };
  report('begin');
  try{
   this.retirePending();
   if(!current()){report('cancelled','superseded');return null;}
   // A lease protects ready destination records while the old view still streams.
   const acquired=input.reserve(input.ids);
   let released=false;
   // Both cancellation and finally may request cleanup; the lease is owned here.
   release=()=>{
    if(permitTimer!==undefined)clearTimeout(permitTimer);
    if(!released){released=true;acquired();}
   };
   if(!current()){report('cancelled','superseded');return null;}
   this.pending={generation,release,cancelWait};
   input.notify('Loading destination...',0);
   await yieldTask();
   if(!current()){report('cancelled','superseded');return null;}
   phase='load';
   // Establish the absolute deadline before invoking any loader callback.
   const loadDeadline=performance.now()+this.timeoutMs;
   const pendingIds=new Set(input.ids);
   let failedId:string|undefined;
   let deadline=false;
   // A single unavailable required chunk makes construction impossible. Do not
   // wait for unrelated slow/shared requests before releasing the destination lease.
   const loads=Promise.all(input.ids.map(async id=>{
    try{
     if(!await input.load(id))throw Error('Required chunk unavailable');
     pendingIds.delete(id);
    }catch(error){
     if(current()&&failedId===undefined)failedId=id;
     throw error;
    }
   })).then(()=>true,()=>false);
   const ready=await Promise.race([
    loads,
    new Promise<boolean>(resolve=>{timer=setTimeout(()=>{deadline=true;resolve(false);},this.timeoutMs);}),
    cancelled,
   ]);
   if(!current()){report('cancelled','superseded');return null;}
   // Promise resolution can win the timer race after a blocked event loop.
   // Late readiness must not admit a destination just because its timer is queued.
   deadline=deadline||performance.now()>=loadDeadline;
   if(!ready||deadline){
    report('failure',deadline?'deadline':'chunk_unavailable');
    console.warn('SPAWN_PREPARATION_FAILURE',JSON.stringify({
     reason:deadline?'deadline':'chunk_unavailable',failedId:failedId??null,
     pendingIds:[...pendingIds],timeoutMs:this.timeoutMs,
    }));
    input.notify('Destination infrastructure could not load. Retry when assets are available.',8000);
    return null;
   }
   report('load_ready');
   // The load deadline governs repository reads only. Asset preparation owns
   // its bounded worker deadline and cancellation still releases the RAM lease.
   if(timer!==undefined)clearTimeout(timer);
   if(input.prepareAssets){
    await Promise.race([input.prepareAssets(),cancelled]);
    if(!current()){report('cancelled','superseded');return null;}
   }
   // Let the original input event and loading feedback settle before CPU-heavy
   // construction. The lease protects data across the yield.
   await yieldTask();
   if(!current()){report('cancelled','superseded');return null;}
   // Transfer the live lease, not a previously constructed neighborhood. The
   // awaiting consumer can still be cancelled without publishing geometry.
   let claimed=false;
   const permitDeadline=performance.now()+this.timeoutMs;
   const ownsPermit=()=>!claimed&&current()&&this.pending?.generation===generation;
   const isCurrent=()=>ownsPermit()&&performance.now()<permitDeadline;
   const discard=()=>{
    // Even a wall-clock-expired permit still owns its lease until it is retired.
    if(ownsPermit()){report('cancelled','superseded');this.cancel();}
   };
   const expire=()=>{
    if(!ownsPermit())return;
    report('failure','deadline');this.cancel();
    // Reservation cleanup may synchronously start a newer destination.
    if(this.generation===generation+1)input.notify('Destination authorization expired. Retry travel.',8000);
   };
   const finish=()=>{
    if(this.pending?.generation===generation)this.pending=null;
    release();
   };
   const claim=(afterConstruct?:()=>void):boolean=>{
    if(!ownsPermit())return false;
    if(!isCurrent()){expire();return false;}
    claimed=true;
    try{
     // A player may acquire vehicle ownership while source IO is pending.
     if(input.canConstruct&&!input.canConstruct()){
      report('cancelled','superseded');
      if(current())input.notify('Destination no longer available for the current control owner.',8000);
      return false;
     }
     if(!current())return false;
     phase='construct';report('construct_begin');
     // Construction may invoke synchronous subscribers while attaching staged
     // objects. Give the real physical owner a guard at its commit boundary.
     const canPublish=()=>current()&&(!input.canConstruct||input.canConstruct())&&current();
     try{input.construct(canPublish);}catch(error){
      if(current()){
       report('failure','exception');console.error('Destination construction failed',error);
       input.notify('Destination preparation failed. Retry or inspect developer diagnostics.',8000);
      }
      return false;
     }
     if(!current()){report('cancelled','superseded');return false;}
     // Restore dependent props only after destination physical support exists.
     // A callback exception must propagate to the caller's explicit error path.
     afterConstruct?.();
     if(!current()){report('cancelled','superseded');return false;}
     if(input.canConstruct&&!input.canConstruct()){
      report('cancelled','superseded');return false;
     }
     if(!current())return false;
     // Release can synchronously retire this generation. Check again before
     // authorizing the actor; no await between construction and caller mutation.
     finish();
     if(!current()){report('cancelled','superseded');return false;}
     report('construct_end');return true;
    }finally{finish();}
   };
   // An abandoned permit must not pin RAM forever. Expiry is generation-scoped.
   permitTimer=setTimeout(expire,this.timeoutMs);
   transferred=true;
   return {isCurrent,claim,discard};
  }catch(error){
   if(current()){
    report('failure','exception');
    console.error('Destination preparation failed',error);
    input.notify('Destination preparation failed. Retry or inspect developer diagnostics.',8000);
   }
   return null;
  }finally{
   if(timer!==undefined)clearTimeout(timer);
   if(!transferred){
    if(this.pending?.generation===generation)this.pending=null;
    release();
   }
  }
 }
}
