/**
 * File: src/planet/constructionElevationTrace.ts — actual construction dependencies.
 * L3 geometry validity; owns finite sample snapshots, not DEM, meshes or assets.
 * Depends on constructionElevationMemo.ts (exact coordinate key and sampler).
 * Consumers narcoChunk3dManager.ts, residentCorridorCache.ts, tests/construction-elevation-dependencies.ts.
 * Public createConstructionElevationTrace, elevationTraceChanged, ElevationTrace.
 * WGS84 degrees, metres ASL; synchronous deterministic snapshot. Trace every
 * actual builder sample, including off-centre foundation/entry and bridge
 * projection samples. Bounded at 50000 unique positions per chunk; overflow
 * conservatively invalidates on later revision, never claims unchanged.
 * Non-responsibilities: spatial terrain invalidation, asynchronous scheduling,
 * L2 persistence, source acquisition or physical acceptance. No IO.
 * Knowledge operations.md, unified-construction.md; CHANGELOG v0.1.33-alpha.
 * Status: implementation, CI and measured runtime cost pending.
 */
import {elevationSampleKey,type ElevationSampler} from './constructionElevationMemo.ts';
type Sample=readonly[number,number,number];
export type ElevationTrace=Readonly<{samples:readonly Sample[];overflow:boolean}>;
/** Seal detaches the snapshot from any retained builder closures. */
export function createConstructionElevationTrace(source:ElevationSampler,capacity=50000){
 if(!Number.isInteger(capacity)||capacity<1)throw Error('Invalid elevation trace capacity');
 const values=new Map<string,Sample>();
 let overflow=false,sealed=false;
 const record=(lat:number,lon:number,elev:number):void=>{
  if(sealed)return;
  const key=elevationSampleKey(lat,lon);
  if(!Number.isFinite(elev))throw Error('Nonfinite traced elevation at '+key);
  const old=values.get(key);
  if(old){if(!Object.is(old[2],elev))throw Error('Elevation changed during synchronous construction: '+key);return;}
  if(values.size>=capacity){overflow=true;return;}
  values.set(key,[lat,lon,elev]);
 };
 return {
  record,
  sampleElevation(lat:number,lon:number):number{
   const y=source.sampleElevation(lat,lon);record(lat,lon,y);return y;
  },
  finish():ElevationTrace{
   if(sealed)throw Error('Construction elevation trace already sealed');
   sealed=true;const samples=[...values.values()];values.clear();
   return {samples,overflow};
  }
 };
}
/** Called only when the source elevation revision changes. Exact equality
 * preserves even small real geometric changes; no approximate threshold. */
export function elevationTraceChanged(trace:ElevationTrace,source:ElevationSampler):boolean{
 return trace.overflow||trace.samples.some(([lat,lon,elev])=>!Object.is(source.sampleElevation(lat,lon),elev));
}
