/**
 * File: src/planet/playerTerrainPatchReview.ts — player-demand candidate patch lifecycle.
 * L3 experimental review, called by localEnvironment.ts on its actual visible patch anchor.
 * Depends on nativeTerrainPatch.ts; session contract supplied by world/terrainReviewSession.ts.
 * Consumers localEnvironment.ts, tests/player-terrain-patch-review.ts. Public controller,
 * request, suspend, dispose, status, copyCandidatePositions and copyCandidateReference.
 * R68 detailed session sampling retains datum arrays; numeric-only fixture compatibility. WGS84 degrees/metres.
 * Owns one active job plus latest pending demand and one explicit reviewed session; snapshots
 * bounded grid inputs, cancels obsolete work, publishes only current complete candidate.
 * Errors and incomplete coverage are distinct diagnostics; no silent fallback or retries.
 * On suspension/disposal aborts session and query, discards candidate and closes readers.
 * No physical-world changes, GPU/mesh/collision ownership, source writes or production admission.
 * R67 register, architecture.md, tests/player-terrain-patch-review.ts. Experimental.
 */
import {buildNativeTerrainPatch,buildReferencedNativeTerrainPatch,MAX_NATIVE_PATCH_VERTICES,type NativePatchInput,type NativePatchCandidate,type PatchHeightSampler,type PatchReferenceSampler,type NativePatchVerticalReference} from './nativeTerrainPatch.ts';
export interface PatchReviewSession {sampleBatch:PatchHeightSampler;sampleReferenceBatch?:PatchReferenceSampler;close():void}
export type PatchReviewSessionFactory=(signal:AbortSignal)=>Promise<PatchReviewSession>;
export type PatchReviewStatus=Readonly<{state:'idle'|'loading'|'ready'|'incomplete'|'failed'|'suspended'|'disposed';detail:string}>;
type Demand={key:string;input:NativePatchInput};
export class PlayerTerrainPatchReview{
 private currentKey:string|null=null;
 private pending:Demand|null=null;
 private active:AbortController|null=null;
 private session:PatchReviewSession|null=null;
 private sessionLifetime:AbortController|null=null;
 private running=false;
 private disposed=false;
 private candidate:NativePatchCandidate|null=null;
 private currentStatus:PatchReviewStatus={state:'idle',detail:'Awaiting visible player patch'};
 constructor(private readonly open:PatchReviewSessionFactory){}
 /** Frame call is a no-op for identical patch identity; snapshots only on change. */
 request(key:string,lat:number,lon:number,grid:ArrayLike<number>,legacyPositions:ArrayLike<number>):void{
  if(this.disposed||key===this.currentKey)return;
  if(!Number.isInteger(grid.length/2)||grid.length<2||grid.length>MAX_NATIVE_PATCH_VERTICES*2||legacyPositions.length!==grid.length/2*3)throw RangeError('Invalid player patch extent');
  this.currentKey=key;this.candidate=null;this.active?.abort();
  this.pending={key,input:{lat,lon,grid:Float32Array.from(grid),legacyPositions:Float32Array.from(legacyPositions)}};
  this.currentStatus={state:'loading',detail:'Sampling reviewed ellipsoid patch; live terrain unchanged'};
  if(!this.running)void this.drain();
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
     if(this.currentKey!==demand.key||this.disposed)continue;
     this.candidate=value.positions?value:null;
     const difference=value.maximumLegacyUpDifferenceM;
     const detail=`${value.valid}/${value.count} native vertices; ${value.missing} missing`+(difference===null?'':`; max legacy up difference ${difference.toFixed(2)} m`)+(value.reference?`; source datum ${value.reference.sourceDatum}`:'')+'; not installed';
     this.currentStatus={state:value.positions?'ready':'incomplete',detail};
    }catch(error){
     // Cancellation is supersession, not evidence of missing data or a failed new patch.
     if(!query.signal.aborted&&!this.disposed&&this.currentKey===demand.key){
      this.currentStatus={state:'failed',detail:error instanceof Error?error.message:String(error)};
      this.closeSession();
     }
    }finally{if(this.active===query)this.active=null;}
   }
  }finally{this.running=false;}
 }
 private closeSession():void{
  this.sessionLifetime?.abort();this.sessionLifetime=null;this.session?.close();this.session=null;
 }
 /** Stop local demand at altitude/title; do not retain candidate or geographical resources. */
 suspend():void{
  if(this.disposed)return;
  this.currentKey=null;this.pending=null;this.candidate=null;this.active?.abort();this.closeSession();
  this.currentStatus={state:'suspended',detail:'No visible player patch; review inactive'};
 }
 dispose():void{if(this.disposed)return;this.suspend();this.disposed=true;this.currentStatus={state:'disposed',detail:'Review closed'};}
 status():PatchReviewStatus{return {...this.currentStatus};}
 /** Explicit caller copy prevents mutation of the current candidate; no live mesh consumer yet. */
 copyCandidatePositions():Float64Array|null{return this.candidate?.positions?.slice()??null;}
 /** Reference arrays stay isolated from consumers preparing future infrastructure support. */
 copyCandidateReference():NativePatchVerticalReference|null{
  const r=this.candidate?.reference;if(!r)return null;
  return {sourceDatum:r.sourceDatum,sourceHeightsM:r.sourceHeightsM.slice(),ellipsoidHeightsM:r.ellipsoidHeightsM.slice(),undulationsM:r.undulationsM?.slice()??null};
 }
}
