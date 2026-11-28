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
 * Failure: timeout/load/construct failure explicitly reports, never claims spawn.
 * Limit: cannot preempt synchronous construction or abort shared source fetch.
 * Knowledge operations.md, persistence.md; CHANGELOG.md v0.1.18-alpha.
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
   this.pending.release();this.pending.cancelWait();this.pending=null;
  }
 }
 async prepare(input:Request):Promise<boolean>{
  this.cancel();const generation=this.generation;
  let timer:ReturnType<typeof setTimeout>|undefined;
  let release:()=>void=()=>{};
  let cancelWait:()=>void=()=>{};
  const cancelled=new Promise<boolean>(resolve=>{cancelWait=()=>resolve(false);});
  const current=()=>generation===this.generation;
  try{
   // A lease protects ready destination records while the old view still streams.
   release=input.reserve(input.ids);
   this.pending={generation,release,cancelWait};
   input.notify('Loading destination...',0);
   await yieldTask();
   if(!current())return false;
   const ready=await Promise.race([
    Promise.all(input.ids.map(input.load)).then(results=>results.every(Boolean)),
    new Promise<boolean>(resolve=>{timer=setTimeout(()=>resolve(false),this.timeoutMs);}),
    cancelled,
   ]);
   if(!current())return false;
   if(!ready){
    input.notify('Destination infrastructure could not load. Retry when assets are available.',8000);
    return false;
   }
   // Let the original input event and loading feedback settle before CPU-heavy
   // construction. The lease protects data across the yield.
   await yieldTask();
   if(!current())return false;
   input.construct();return true;
  }catch(error){
   if(current()){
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
