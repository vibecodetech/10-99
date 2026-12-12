/**
 * File: src/world/bootstrapMirrorBatch.ts — bounded verified bootstrap mirrors.
 * L2 browser mirror/L3 startup boundary; owns one candidate's deferred write
 * callbacks, not authoritative source assets, read/verification, runtime data,
 * database connection or retry policy. Consumers narcoWorldRepo.ts and
 * narcoRepoStorage.ts (stage type). Depends on ECMAScript promises/timers.
 * Exports BootstrapMirrorBatch, StageBootstrapMirror. Units: write counts.
 * Stage at most the declared number of verified artifact copies; dispatch once
 * after runtime publication. Advance the offline manifest only when every
 * staged artifact write succeeds. Failed candidates never dispatch writes.
 * No runtime readiness dependency on optional mirror completion; errors are
 * reported, not swallowed. A process/tab exit may leave an incomplete mirror;
 * preserve the previous accepted manifest in that case. No L2 deletion.
 * Tests tests/bootstrap-mirror-readiness.ts; KB r189-bootstrap-mirror-audit.md;
 * CHANGELOG v0.1.144-alpha baseline. Candidate; browser latency not measured.
 */
export type StageBootstrapMirror=(write:()=>Promise<boolean>)=>void;
type Dispatch=(task:()=>Promise<void>)=>void;

/** One bounded batch per candidate; rejected candidates remain undispatched. */
export class BootstrapMirrorBatch {
  private readonly writes:(()=>Promise<boolean>)[]=[];
  private dispatched=false;
  constructor(private readonly capacity:number,
    private readonly dispatch:Dispatch=task=>{setTimeout(()=>{void task();},0);}) {
    if(!Number.isSafeInteger(capacity)||capacity<1)throw new RangeError('Invalid bootstrap mirror capacity');
  }
  readonly stage:StageBootstrapMirror=write=>{
    // Admission is structural: the caller knows its finite artifact inventory.
    if(this.dispatched||this.writes.length>=this.capacity)throw Error('Bootstrap mirror staging unavailable');
    this.writes.push(write);
  };
  schedule(acceptManifest:()=>Promise<boolean>):void {
    if(this.dispatched)throw Error('Bootstrap mirror batch already dispatched');
    this.dispatched=true;
    const writes=this.writes.splice(0);
    try{
      // Start only after the coherent runtime snapshot has been accepted.
      this.dispatch(async()=>{
        try{
          // Await every transaction, including failures, before advancing the
          // durable offline pointer. A rejected write cannot bypass this gate.
          const results=await Promise.allSettled(writes.map(write=>Promise.resolve().then(write)));
          if(results.some(result=>result.status!=='fulfilled'||!result.value)){
            console.warn('World bootstrap mirror incomplete; previous offline manifest retained',results.filter(r=>r.status==='rejected'||!r.value).length);
            return;
          }
          if(!await acceptManifest())console.warn('World bootstrap manifest mirror failed');
        }catch(error){console.warn('World bootstrap mirror failed',error);}
      });
    }catch(error){console.warn('World bootstrap mirror dispatch failed',error);}
  }
}
