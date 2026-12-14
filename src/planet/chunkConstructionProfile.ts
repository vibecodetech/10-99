/**
 * File: src/planet/chunkConstructionProfile.ts — bounded destination CPU timing.
 * L3 diagnostics only; owns one attempt's numeric phase totals, not scene state.
 * Depends on monotonic Performance.now; consumers localEnvironment.ts and
 * narcoChunk3dManager.ts; tests/chunk-construction-profile.ts.
 * Public ChunkConstructionProfile, ChunkConstructionPhase, ChunkConstructionReport.
 * Milliseconds, integer chunk counts; fixed phase keys and constant space.
 * Explicit timestamps support deterministic tests. No network, console, timers,
 * callbacks, GPU timing, actor admission or physical ownership decisions.
 * Repeated phases accumulate; finish seals the report; failed attempts retain
 * their measured partial work. Invalid clocks mark timing invalid, never change
 * a physical transaction. Counters describe completed CPU steps only.
 * Knowledge r197-entry-profile-audit.md; CHANGELOG pending R199; staged.
 */
export const CHUNK_CONSTRUCTION_PHASES = [
  'prefetch','demand','context','topology','signature','retention','mesh',
  'accounting','index','attachment','publication','cleanup',
] as const;
export type ChunkConstructionPhase=typeof CHUNK_CONSTRUCTION_PHASES[number];
export type ChunkConstructionReport=Readonly<{
  outcome:'returned'|'failed'; timingValid:boolean; elapsedMs:number;
  readyChunks:number; retainedChunks:number; builtChunks:number; indexedChunks:number;
  phaseMs:Readonly<Record<ChunkConstructionPhase,number>>;
}>;

export class ChunkConstructionProfile {
  private readonly totals=Object.fromEntries(CHUNK_CONSTRUCTION_PHASES.map(p=>[p,0])) as Record<ChunkConstructionPhase,number>;
  private phase:ChunkConstructionPhase='prefetch';
  private last:number;
  private valid:boolean;
  private sealed:ChunkConstructionReport|undefined;
  private ready=0;
  private retained=0;
  private built=0;
  private indexed=0;
  constructor(now=performance.now()){
    this.last=now;this.valid=Number.isFinite(now)&&now>=0;
  }
  /** Charge elapsed time to the previous phase; no geometry or callback work. */
  enter(phase:ChunkConstructionPhase,now=performance.now()):void{
    if(this.sealed)return;
    this.accrue(now);this.phase=phase;
  }
  /** Record ready and retained counts after the corresponding decisions. */
  setReady(count:number):void{if(!this.sealed)this.ready=count;}
  setRetained(count:number):void{if(!this.sealed)this.retained=count;}
  /** Increment only after a complete builder/index operation returns. */
  builtOne():void{if(!this.sealed)this.built++;}
  indexedOne():void{if(!this.sealed)this.indexed++;}
  /** Invalid time observations are explicit and never interrupt CPU publication. */
  private accrue(now:number):void{
    if(!this.valid)return;
    if(!Number.isFinite(now)||now<this.last){this.valid=false;return;}
    const next=this.totals[this.phase]+(now-this.last);
    if(!Number.isFinite(next)){this.valid=false;return;}
    this.totals[this.phase]=next;this.last=now;
  }
  /** Seal once; report detached totals and distinguish return from actor success. */
  finish(outcome:ChunkConstructionReport['outcome'],now=performance.now()):ChunkConstructionReport{
    if(this.sealed)return this.sealed;
    this.accrue(now);
    const elapsedMs=CHUNK_CONSTRUCTION_PHASES.reduce((sum,p)=>sum+this.totals[p],0);
    this.sealed=Object.freeze({outcome,timingValid:this.valid&&Number.isFinite(elapsedMs),
      elapsedMs:Number.isFinite(elapsedMs)?elapsedMs:0,readyChunks:this.ready,retainedChunks:this.retained,
      builtChunks:this.built,indexedChunks:this.indexed,phaseMs:Object.freeze({...this.totals})});
    return this.sealed;
  }
}
