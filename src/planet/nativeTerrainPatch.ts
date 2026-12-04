/**
 * File: src/planet/nativeTerrainPatch.ts — candidate local terrain geometry from reviewed heights.
 * L3 construction preflight. Owns bounded immutable-input grid sampling, projected positions
 * and coverage statistics. Depends on localTerrainFrame.ts, microTerrainGrid.ts
 * and world/nativeTerrainQueryBatch.ts.
 * Consumers playerTerrainPatchReview.ts and tests/player-terrain-patch-review.ts.
 * Public buildNativeTerrainPatch, buildReferencedNativeTerrainPatch, NativePatchCandidate,
 * NativePatchInput, PatchHeightSampler, PatchReferenceSampler, NativePatchVerticalReference.
 * R68 physicalVerticalReference.ts retains source datum, H, N and h in complete candidate arrays;
 * reference records are checked and copied before cooperative yielding.
 * WGS84 degrees, ellipsoidal metres, local east/up/south metres; no legacy ASL substitution.
 * Sequential <=8192 sample batches, <=16641 vertices (128-segment production micro grid).
 * Yield between bounded CPU slices; immutable coordinate arrays survive asynchronous callbacks.
 * All required vertices must exist before any candidate positions are published. Null is
 * coverage absence, never zero. Cancellation, malformed input/output and nonfinite values fail.
 * No renderer, GPU allocation, live collision, hydrology, source mutation or authority transfer.
 * R67 register, world-reconstruction.md, geodesy-physics.md. Experimental candidate only.
 */
import {LocalTerrainFrame} from './localTerrainFrame.ts';
import {readNormalizedTerrainHeight,type NormalizedTerrainHeight,type PhysicalVerticalDatum} from '../geodesy/physicalVerticalReference.ts';
import type {NativeTerrainQuery} from '../world/nativeTerrainQueryBatch.ts';

export {MAX_MICRO_TERRAIN_VERTICES as MAX_NATIVE_PATCH_VERTICES} from './microTerrainGrid.ts';
import {MAX_MICRO_TERRAIN_VERTICES as MAX_NATIVE_PATCH_VERTICES} from './microTerrainGrid.ts';
const MAX_BATCH=8192,CPU_SLICE=512;
/** Cooperatively release the main thread between bounded chart/projection slices. */
async function yieldPatchWork(signal:AbortSignal):Promise<void>{
 await new Promise<void>(resolve=>setTimeout(resolve,0));signal.throwIfAborted();
}
export interface NativePatchInput {
 readonly lat:number;readonly lon:number;readonly grid:Float32Array;
 readonly legacyPositions?:Float32Array;
}
export type PatchHeightSampler=(queries:readonly NativeTerrainQuery[],signal:AbortSignal)=>Promise<(number|null)[]>;
export type PatchReferenceSampler=(queries:readonly NativeTerrainQuery[],signal:AbortSignal)=>Promise<(NormalizedTerrainHeight|null)[]>;
/** Retain native height, geoid contribution and normalized height on the exact patch grid. */
export interface NativePatchVerticalReference {
 readonly sourceDatum:PhysicalVerticalDatum;readonly sourceHeightsM:Float64Array;
 readonly ellipsoidHeightsM:Float64Array;readonly undulationsM:Float64Array|null;
}
export interface NativePatchCandidate {
 readonly count:number;readonly valid:number;readonly missing:number;
 readonly minimumHeightM:number|null;readonly maximumHeightM:number|null;
 readonly maximumLegacyUpDifferenceM:number|null;
 /** Never returned for incomplete coverage. Private candidate; caller owns buffer. */
 readonly positions:Float64Array|null;
 readonly reference:NativePatchVerticalReference|null;
}
/** Construct from the exact local chart and immutable metre grid used by the live mesh. */
export function buildNativeTerrainPatch(input:NativePatchInput,sample:PatchHeightSampler,signal:AbortSignal):Promise<NativePatchCandidate>{
 return buildPatch(input,sample,signal,false);
}
/** Reviewed production-demand migration path retains the exact vertical reference at each vertex. */
export function buildReferencedNativeTerrainPatch(input:NativePatchInput,sample:PatchReferenceSampler,signal:AbortSignal):Promise<NativePatchCandidate>{
 return buildPatch(input,sample,signal,true);
}
async function buildPatch(input:NativePatchInput,sample:PatchHeightSampler|PatchReferenceSampler,signal:AbortSignal,referenced:boolean):Promise<NativePatchCandidate>{
 signal.throwIfAborted();
 const {lat,lon,grid,legacyPositions}=input,count=grid?.length/2;
 if(!(grid instanceof Float32Array)||!Number.isInteger(count)||count<1||count>MAX_NATIVE_PATCH_VERTICES||
 (legacyPositions!==undefined&&(!(legacyPositions instanceof Float32Array)||legacyPositions.length!==count*3)))throw RangeError('Invalid native patch grid');
 const frame=new LocalTerrainFrame(lat,lon),xz=grid.slice(),legacy=legacyPositions?.slice();
 const coordinates:NativeTerrainQuery[]=[];
 // Complete finite chart admission before any geographical I/O, preserving exact grid order.
 for(let i=0;i<count;i++){
  const point=frame.coordinate(xz[i*2],xz[i*2+1]);
  if(legacy&&!Number.isFinite(legacy[i*3+1]))throw RangeError('Invalid legacy patch position');
  coordinates.push(Object.freeze([point.latDeg,point.lonDeg] as const));
  if((i+1)%CPU_SLICE===0)await yieldPatchWork(signal);
 }
 let valid=0,min=Infinity,max=-Infinity,delta=0;
 const positions=new Float64Array(count*3),projected={x:0,y:0,z:0};
 let reference:NativePatchVerticalReference|null=null;
 // Serial bounded requests avoid violating the shared one-batch session contract.
 for(let start=0;start<count;start+=MAX_BATCH){
  signal.throwIfAborted();const batch=Object.freeze(coordinates.slice(start,start+MAX_BATCH));
  const response=await sample(batch,signal);signal.throwIfAborted();
  if(!Array.isArray(response)||response.length!==batch.length)throw RangeError('Invalid native patch batch result');
  // Capture the exact returned values before cooperative projection yields.
  const heights=Array.from(response as (number|NormalizedTerrainHeight|null)[],value=>{
   if(value===null)return null;
   if(referenced)return readNormalizedTerrainHeight(value as NormalizedTerrainHeight);
   if(typeof value!=='number'||!Number.isFinite(value))throw RangeError('Nonfinite native patch elevation');
   return value;
  });
  for(let j=0;j<batch.length;j++){
   // Yield by index even for an entirely missing source region.
   if(j>0&&j%CPU_SLICE===0)await yieldPatchWork(signal);
   const value=heights[j];if(value===null)continue;
   const i=start+j,[la,lo]=batch[j],h=typeof value==='number'?value:value.ellipsoidHeightM;
   if(typeof value!=='number'){
    // A candidate cannot silently mix source references at different vertices or batches.
    if(!reference)reference={sourceDatum:value.sourceDatum,sourceHeightsM:new Float64Array(count),ellipsoidHeightsM:new Float64Array(count),undulationsM:value.undulationM===null?null:new Float64Array(count)};
    if(reference.sourceDatum!==value.sourceDatum)throw RangeError('Mixed native patch source datums');
    reference.sourceHeightsM[i]=value.sourceHeightM;reference.ellipsoidHeightsM[i]=h;
    if(reference.undulationsM)reference.undulationsM[i]=value.undulationM!;
   }
   frame.pointEllipsoidal(la,lo,{datum:'EPSG:4979',metres:h},projected);
   if(![projected.x,projected.y,projected.z].every(Number.isFinite))throw RangeError('Nonfinite projected native patch');
   positions.set([projected.x,projected.y,projected.z],i*3);
   valid++;min=Math.min(min,h);max=Math.max(max,h);
   // This compares different current/reference datum contracts and seating policies;
   // the difference is a migration diagnostic, not a surveyed elevation error.
   if(legacy)delta=Math.max(delta,Math.abs(projected.y-legacy[i*3+1]));
  }
 }
 signal.throwIfAborted();
 return {count,valid,missing:count-valid,minimumHeightM:valid?min:null,maximumHeightM:valid?max:null,
  maximumLegacyUpDifferenceM:legacy&&valid?delta:null,positions:valid===count?positions:null,reference:valid===count?reference:null};
}
