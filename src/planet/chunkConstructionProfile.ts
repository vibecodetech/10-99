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
 * R200: partition mesh time into fixed builder subphases using the same clock delta;
 * consumers chunkGpuCandidate.ts and browser construction_diagnostics.py.
 * Knowledge r197-entry-profile-audit.md, r200-construction-breakdown-audit.md;
 * R199 deployed; R200 staged, no new gameplay speed claim.
 */
export const CHUNK_CONSTRUCTION_PHASES = [
  'prefetch','demand','context','topology','signature','retention','mesh',
  'accounting','index','attachment','publication','cleanup',
] as const;
// Mesh subphases partition the original aggregate, not extra elapsed time.
export const CHUNK_MESH_PHASES = [
  'setup','roads','nativeGround','roadProjection','buildings','buildingProjection',
  'signs','props','propProjection','landmarks','landmarkProjection','instances',
  'support','finalize','cleanup',
] as const;
export type ChunkMeshPhase=typeof CHUNK_MESH_PHASES[number];
export type ChunkConstructionPhase=typeof CHUNK_CONSTRUCTION_PHASES[number];
export type ChunkConstructionReport=Readonly<{
  outcome:'returned'|'failed'; timingValid:boolean; elapsedMs:number;
  readyChunks:number; retainedChunks:number; builtChunks:number; indexedChunks:number;
  phaseMs:Readonly<Record<ChunkConstructionPhase,number>>;
  meshPhaseMs:Readonly<Record<ChunkMeshPhase,number>>;
}>;

export class ChunkConstructionProfile {
  private readonly totals=Object.fromEntries(CHUNK_CONSTRUCTION_PHASES.map(p=>[p,0])) as Record<ChunkConstructionPhase,number>;
  private readonly meshTotals=Object.fromEntries(CHUNK_MESH_PHASES.map(p=>[p,0])) as Record<ChunkMeshPhase,number>;
  private phase:ChunkConstructionPhase='prefetch';
  private meshPhase:ChunkMeshPhase='setup';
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
    // Every new builder begins in setup, including repeated chunks.
    if(phase==='mesh')this.meshPhase='setup';
  }
  /** Partition only the active mesh interval; never charge outside CPU work. */
  enterMesh(phase:ChunkMeshPhase,now=performance.now()):void{
    if(this.sealed||this.phase!=='mesh')return;
    this.accrue(now);this.meshPhase=phase;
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
    // One observed delta feeds both the aggregate and its disjoint partition.
    const delta=now-this.last;
    const next=this.totals[this.phase]+delta;
    if(!Number.isFinite(next)){this.valid=false;return;}
    if(this.phase==='mesh'){
      const sub=this.meshTotals[this.meshPhase]+delta;
      if(!Number.isFinite(sub)){this.valid=false;return;}
      this.meshTotals[this.meshPhase]=sub;
    }
    this.totals[this.phase]=next;this.last=now;
  }
  /** Seal once; report detached totals and distinguish return from actor success. */
  finish(outcome:ChunkConstructionReport['outcome'],now=performance.now()):ChunkConstructionReport{
    if(this.sealed)return this.sealed;
    this.accrue(now);
    const elapsedMs=CHUNK_CONSTRUCTION_PHASES.reduce((sum,p)=>sum+this.totals[p],0);
    this.sealed=Object.freeze({outcome,timingValid:this.valid&&Number.isFinite(elapsedMs),
      elapsedMs:Number.isFinite(elapsedMs)?elapsedMs:0,readyChunks:this.ready,retainedChunks:this.retained,
      builtChunks:this.built,indexedChunks:this.indexed,phaseMs:Object.freeze({...this.totals}),
      meshPhaseMs:Object.freeze({...this.meshTotals})});
    return this.sealed;
  }
}
