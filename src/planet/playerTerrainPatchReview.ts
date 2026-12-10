/**
 * File: src/planet/playerTerrainPatchReview.ts — player-demand candidate patch lifecycle.
 * L3 experimental review, called by localEnvironment.ts on its actual visible patch anchor.
 * Depends on nativeTerrainPatch.ts and playerTerrainPatchDemand.ts; session contract supplied by world/terrainReviewSession.ts.
 * Consumers localEnvironment.ts, tests/player-terrain-patch-review.ts and
 * tests/player-terrain-patch-lifecycle-reentry.ts. Public controller,
 * request, suspend, dispose, status, copyCandidatePositions and copyCandidateReference.
 * R68 detailed session sampling retains datum arrays; numeric-only fixture compatibility. WGS84 degrees/metres.
 * Owns one active job plus latest pending demand and one explicit reviewed session; snapshots
 * bounded grid inputs before mutating lifecycle state (R70), cancels obsolete work,
 * publishes only current complete candidate. Rejected input leaves previous demand intact.
 * R71 generation checks and detached cleanup preserve newer synchronous lifecycle
 * transitions during accessor, cancellation and session-close callbacks.
 * Errors and incomplete coverage are distinct diagnostics; no silent fallback or retries.
 * On suspension/disposal aborts session and query, discards candidate and closes readers.
 * No physical-world changes, GPU/mesh/collision ownership, source writes or production admission.
 * R67/R70/R71 register, architecture.md, tests/player-terrain-patch-review.ts. Experimental.
 */
import {buildNativeTerrainPatch,buildReferencedNativeTerrainPatch,type NativePatchInput,type NativePatchCandidate,type PatchHeightSampler,type PatchReferenceSampler,type NativePatchVerticalReference} from './nativeTerrainPatch.ts';
import {capturePlayerTerrainPatchDemand} from './playerTerrainPatchDemand.ts';
export interface PatchReviewSession {sampleBatch:PatchHeightSampler;sampleReferenceBatch?:PatchReferenceSampler;close():void}
export type PatchReviewSessionFactory=(signal:AbortSignal)=>Promise<PatchReviewSession>;
export type PatchReviewStatus=Readonly<{state:'idle'|'loading'|'ready'|'incomplete'|'failed'|'suspended'|'disposed';detail:string}>;
type Demand={input:NativePatchInput;generation:number};
export class PlayerTerrainPatchReview{
 private currentKey:string|null=null;
 private pending:Demand|null=null;
 private active:AbortController|null=null;
 private session:PatchReviewSession|null=null;
 private sessionLifetime:AbortController|null=null;
 private running=false;
 // Generation orders admitted requests, suspension and disposal; cleanup blocks
 // a reentrant request from opening a session before old resources retire.
 private generation=0;
 private cleanupDepth=0;
 private disposed=false;
 private candidate:NativePatchCandidate|null=null;
 private currentStatus:PatchReviewStatus={state:'idle',detail:'Awaiting visible player patch'};
 constructor(private readonly open:PatchReviewSessionFactory){}
 /** Frame call is a no-op for identical patch identity; snapshots only on change. */
 request(key:string,lat:number,lon:number,grid:ArrayLike<number>,legacyPositions:ArrayLike<number>):void{
  if(this.disposed||key===this.currentKey)return;
  // Capture/validate before changing identity, aborting work or discarding a ready
  // candidate. A throwing accessor or malformed snapshot must not poison retries.
  const generation=this.generation;
  const input=capturePlayerTerrainPatchDemand(key,lat,lon,grid,legacyPositions);
  // Caller accessors may synchronously dispose, suspend or admit a newer demand.
  // Superseded capture has no publication authority, even with valid values.
  if(this.disposed||this.generation!==generation)return;
  const obsolete=this.active;
  this.currentKey=key;this.candidate=null;
  this.pending={input,generation:++this.generation};
  this.currentStatus={state:'loading',detail:'Sampling reviewed ellipsoid patch; live terrain unchanged'};
  // Abort listeners execute synchronously. Publish all state first so a newer
  // callback request cannot be overwritten by the older outer request.
  obsolete?.abort();this.kick();
 }
 /** Only start the serial worker after pending cleanup finishes. */
 private kick():void{
  if(!this.running&&!this.cleanupDepth&&this.pending&&!this.disposed)void this.drain();
 }
 /** One asynchronous worker. Obsolete transport work must settle before starting a new batch. */
 private async drain():Promise<void>{
  this.running=true;
  try{
   while(this.pending&&!this.disposed){
    const demand=this.pending;this.pending=null;
    const query=new AbortController();this.active=query;
    try{
     if(!this.session){
      const lifetime=new AbortController();this.sessionLifetime=lifetime;
      const opened=await this.open(lifetime.signal);
      // A suspension or disposal can occur while session admission is pending.
      if(lifetime.signal.aborted){opened.close();lifetime.signal.throwIfAborted();}
      this.session=opened;
     }
     query.signal.throwIfAborted();
     // Actual catalogue sessions expose the typed reference sampler; numeric-only
     // fixtures/historical consumers retain the explicitly ellipsoidal compatibility path.
     const method=this.session.sampleReferenceBatch;
     const value=method?await buildReferencedNativeTerrainPatch(demand.input,method.bind(this.session),query.signal):
      await buildNativeTerrainPatch(demand.input,this.session.sampleBatch.bind(this.session),query.signal);
     query.signal.throwIfAborted();
     if(this.generation!==demand.generation||this.disposed)continue;
     this.candidate=value.positions?value:null;
     const difference=value.maximumLegacyUpDifferenceM;
     const detail=`${value.valid}/${value.count} native vertices; ${value.missing} missing`+(difference===null?'':`; max legacy up difference ${difference.toFixed(2)} m`)+(value.reference?`; source datum ${value.reference.sourceDatum}`:'')+'; not installed';
     this.currentStatus={state:value.positions?'ready':'incomplete',detail};
    }catch(error){
     // Cancellation is supersession, not evidence of missing data or a failed new patch.
     if(!query.signal.aborted&&!this.disposed&&this.generation===demand.generation){
      this.currentStatus={state:'failed',detail:error instanceof Error?error.message:String(error)};
      // Cleanup failure must remain observable without an unhandled worker rejection.
      try{this.closeSession();}catch(cleanupError){
       if(this.generation===demand.generation&&!this.disposed)this.currentStatus={state:'failed',detail:this.currentStatus.detail+'; session cleanup: '+String(cleanupError)};
      }
     }
    }finally{if(this.active===query)this.active=null;}
   }
  }finally{this.running=false;this.kick();}
 }
 /** Detach ownership before any user/transport callbacks; never clear a newly opened session. */
 private closeSession():void{
  const lifetime=this.sessionLifetime,session=this.session;
  this.sessionLifetime=null;this.session=null;
  this.cleanupDepth++;
  try{try{lifetime?.abort();}finally{session?.close();}}
  finally{this.cleanupDepth--;this.kick();}
 }
 /** Publish suspension/disposal first, then retire the detached old resources.
  * Cleanup callbacks may admit a newer demand during suspension, but not disposal. */
 private stop(dispose:boolean):void{
  if(this.disposed)return;
  const obsolete=this.active;
  this.generation++;this.currentKey=null;this.pending=null;this.candidate=null;
  this.disposed=dispose;
  this.currentStatus=dispose?{state:'disposed',detail:'Review closed'}:{state:'suspended',detail:'No visible player patch; review inactive'};
  // Block worker startup until both the old session and active query are retired.
  this.cleanupDepth++;
  try{try{this.closeSession();}finally{obsolete?.abort();}}
  finally{this.cleanupDepth--;this.kick();}
 }
 /** Stop local demand at altitude/title; do not retain candidate or geographical resources. */
 suspend():void{this.stop(false);}
 dispose():void{this.stop(true);}
 status():PatchReviewStatus{return {...this.currentStatus};}
 /** Explicit caller copy prevents mutation of the current candidate; no live mesh consumer yet. */
 copyCandidatePositions():Float64Array|null{return this.candidate?.positions?.slice()??null;}
 /** Reference arrays stay isolated from consumers preparing future infrastructure support. */
 copyCandidateReference():NativePatchVerticalReference|null{
  const r=this.candidate?.reference;if(!r)return null;
  return {sourceDatum:r.sourceDatum,sourceHeightsM:r.sourceHeightsM.slice(),ellipsoidHeightsM:r.ellipsoidHeightsM.slice(),undulationsM:r.undulationsM?.slice()??null};
 }
}
