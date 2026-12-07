/**
 * File: src/planet/spawnPreparation.ts — generation-safe destination preparation.
 * Layer L3 scene coordination; owns one pending request and RAM lease, not
 * player coordinates, renderer, UI, world data or geometry.
 * Depends on injected repository reserve/load, construction and feedback contracts.
 * Consumer earthSceneScript.ts; tests/spawn-preparation.ts.
 * Public SpawnPreparation.prepare/cancel. Units: chunk IDs, monotonic scheduling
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
 * Limit: cannot preempt synchronous construction or abort shared source fetch.
 * Knowledge continuous-repair-loop.md, persistence.md; CHANGELOG.md v0.1.20-alpha.
 * Status experimental, browser acceptance pending.
 */
type Request={
 ids:readonly string[];
 reserve:(ids:readonly string[])=>()=>void;
 load:(id:string)=>Promise<boolean>;
 construct:()=>void;
 notify:(message:string,durationMs:number)=>void;
};
type Pending={generation:number;release:()=>void;cancelWait:()=>void};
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
  if(this.pending){
   // Detach before calling external cleanup; a callback may synchronously reenter.
   const retired=this.pending;this.pending=null;
   retired.cancelWait();retired.release();
  }
 }
 async prepare(input:Request):Promise<boolean>{
  this.cancel();const generation=this.generation;
  let timer:ReturnType<typeof setTimeout>|undefined;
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
   // A lease protects ready destination records while the old view still streams.
   const acquired=input.reserve(input.ids);
   let released=false;
   // Both cancellation and finally may request cleanup; the lease is owned here.
   release=()=>{if(!released){released=true;acquired();}};
   if(!current()){report('cancelled','superseded');return false;}
   this.pending={generation,release,cancelWait};
   input.notify('Loading destination...',0);
   await yieldTask();
   if(!current()){report('cancelled','superseded');return false;}
   phase='load';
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
   if(!current()){report('cancelled','superseded');return false;}
   if(!ready){
    report('failure',deadline?'deadline':'chunk_unavailable');
    console.warn('SPAWN_PREPARATION_FAILURE',JSON.stringify({
     reason:deadline?'deadline':'chunk_unavailable',failedId:failedId??null,
     pendingIds:[...pendingIds],timeoutMs:this.timeoutMs,
    }));
    input.notify('Destination infrastructure could not load. Retry when assets are available.',8000);
    return false;
   }
   report('load_ready');
   // Let the original input event and loading feedback settle before CPU-heavy
   // construction. The lease protects data across the yield.
   await yieldTask();
   if(!current()){report('cancelled','superseded');return false;}
   phase='construct';report('construct_begin');
   input.construct();
   // Construction itself can notify subscribers that supersede this request.
   // Do not authorize an obsolete actor relocation after that notification.
   if(!current()){report('cancelled','superseded');return false;}
   report('construct_end');return true;
  }catch(error){
   if(current()){
    report('failure','exception');
    console.error('Destination preparation failed',error);
    input.notify('Destination preparation failed. Retry or inspect developer diagnostics.',8000);
   }
   return false;
  }finally{
   if(timer!==undefined)clearTimeout(timer);
   release();
   if(this.pending?.generation===generation)this.pending=null;
  }
 }
}
