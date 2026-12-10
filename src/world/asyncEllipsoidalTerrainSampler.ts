/**
 * File: src/world/asyncEllipsoidalTerrainSampler.ts — async vertical normalization.
 * L2/L3 research; depends on terrainVerticalContract.ts, asyncGeoidUndulationGrid.ts and nativeTerrainQueryBatch.ts.
 * Consumers terrainCatalogueSession.ts, tests/async-geoid-normalization.ts and R60 actual source replay.
 * Exports AsyncTerrainVerticalReader, createAsyncEllipsoidalTerrainSampler. R68 sampleReference/
 * sampleReferenceBatch retain the native datum and signed geoid contribution; numeric wrappers
 * use those same operations. Depends on geodesy/physicalVerticalReference.ts (record type).
 * WGS84 degrees and metres; h=H+N, missing terrain short-circuits before geoid access.
 * Max 32 active queries and one bounded 8192-query batch; propagates abort and errors; callers own range readers/lifecycle.
 * No transport, cache, resampling, production authority, rendering or collision.
 * Tests and knowledge: R60–R63 register, world-reconstruction.md, geodesy-physics.md. Experimental.
 */
import {isOpenedAsyncGeoidUndulationGrid,type AsyncGeoidUndulationGrid} from './asyncGeoidUndulationGrid.ts';
import {admitTerrainVerticalSource,validTerrainCoordinate,validateTerrainHeight,referenceTerrainHeight,type TerrainVerticalReaderOf} from './terrainVerticalContract.ts';
import type {NormalizedTerrainHeight} from '../geodesy/physicalVerticalReference.ts';
import {planNativeTerrainQueries,type NativeTerrainQuery} from './nativeTerrainQueryBatch.ts';
export type AsyncTerrainVerticalReader=TerrainVerticalReaderOf<Promise<number|null>>&{
 sampleBatch?(queries:readonly NativeTerrainQuery[],signal?:AbortSignal):Promise<(number|null)[]>;
};
/** Admit only an explicitly reviewed asynchronous source and matching branded geoid. */
export function createAsyncEllipsoidalTerrainSampler(source:AsyncTerrainVerticalReader,geoid?:AsyncGeoidUndulationGrid){
 if(geoid!==undefined&&!isOpenedAsyncGeoidUndulationGrid(geoid))throw new RangeError('Terrain datum: matching reviewed geoid required');
 const {sourceSample,output}=admitTerrainVerticalSource(source,geoid);
 // Optional batch method is captured once, just like the admitted scalar method.
 const method=source.sampleBatch;
 if(method!==undefined&&typeof method!=='function')throw new RangeError('Terrain datum: invalid source batch method');
 const sourceBatch=method?.bind(source);let active=0,batchActive=false;
 const sampleReference=async(lat:number,lon:number,signal?:AbortSignal):Promise<NormalizedTerrainHeight|null>=>{
  const check=()=>{if(signal?.aborted)throw new DOMException('Normalized terrain cancelled','AbortError');};
  check();if(!validTerrainCoordinate(lat,lon))return null;
  if(active>=32)throw new RangeError('Async terrain datum: active query budget exhausted');active++;
  try{
   const H=validateTerrainHeight(await sourceSample(lat,lon,signal));check();if(H===null)return null;
   // Await exactly the matching signed undulation, then recheck cancellation before publication.
   const N=geoid===undefined?undefined:await geoid.sample(lat,lon,signal);check();return referenceTerrainHeight(output.sourceVerticalDatum,H,N);
  }finally{active--;}
 };
 /** Normalize in two locality-aware passes, preserving absent terrain and caller order. */
 const sampleReferenceBatch=async(queries:readonly NativeTerrainQuery[],signal?:AbortSignal):Promise<(NormalizedTerrainHeight|null)[]>=>{
  const check=()=>{if(signal?.aborted)throw new DOMException('Normalized terrain cancelled','AbortError');};
  check();if(batchActive||active>=32)throw new RangeError('Async terrain datum: active batch budget exhausted');
  batchActive=true;active++;
  try{
   // Complete validation before calling either source; out-of-world positions stay null.
   const {count,pending}=planNativeTerrainQueries(queries,(lat,lon)=>validTerrainCoordinate(lat,lon)?[lon,lat]:null,()=>0);
   const results=new Array<NormalizedTerrainHeight|null>(count).fill(null);
   const coordinates:readonly NativeTerrainQuery[]=Object.freeze(pending.map(q=>Object.freeze([q.native[1],q.native[0]] as const)));
   if(!coordinates.length)return results;
   let heights:(number|null)[];
   if(sourceBatch){
    heights=await sourceBatch(coordinates,signal);check();
    if(!Array.isArray(heights)||heights.length!==coordinates.length)throw new RangeError('Terrain datum: invalid source batch result');
   }else{
    // Scalar-only providers remain compatible; no unbounded Promise fanout.
    heights=[];for(const [lat,lon] of coordinates){check();heights.push(await sourceSample(lat,lon,signal));}
   }
   check();
   const validQueries:NativeTerrainQuery[]=[],validHeights:{index:number;height:number}[]=[];
   for(let i=0;i<coordinates.length;i++){
    const H=validateTerrainHeight(heights[i]);if(H===null)continue;
    validQueries.push(coordinates[i]);validHeights.push({index:pending[i].index,height:H});
   }
   // No geoid query for absent terrain. Batch order restored independently by the geoid.
   const undulations=geoid&&validQueries.length?await geoid.sampleBatch(validQueries,signal):undefined;
   check();for(let i=0;i<validHeights.length;i++){
    const {index,height}=validHeights[i];results[index]=referenceTerrainHeight(output.sourceVerticalDatum,height,undulations?.[i]);
   }
   return results;
  }finally{batchActive=false;active--;}
 };
 // Numeric compatibility methods are views over the same reference-preserving operation.
 const sample=async(lat:number,lon:number,signal?:AbortSignal)=>(await sampleReference(lat,lon,signal))?.ellipsoidHeightM??null;
 const sampleBatch=async(queries:readonly NativeTerrainQuery[],signal?:AbortSignal)=>(await sampleReferenceBatch(queries,signal)).map(value=>value?.ellipsoidHeightM??null);
 return Object.freeze({...output,sample,sampleBatch,sampleReference,sampleReferenceBatch});
}
