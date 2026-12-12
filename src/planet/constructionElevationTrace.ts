/**
 * File: src/planet/constructionElevationTrace.ts — actual construction dependencies.
 * L3 geometry validity; owns finite sample snapshots and temporary lookup rows,
 * not DEM, meshes, GPU resources, source revision policy or permanent assets.
 * Depends on constructionElevationMemo.ts (error key and ElevationSampler), ECMAScript Map.
 * Consumers chunkGpuCandidate.ts, residentCorridorCache.ts, narcoChunk3dManager.ts (snapshot validation),
 * tests/construction-elevation-dependencies.ts and tests/construction-elevation-trace.ts.
 * Public createConstructionElevationTrace, elevationTraceChanged, ElevationTrace.
 * WGS84 degrees, metres ASL; synchronous deterministic first-seen order.
 * Exact finite numeric pairs; signed zero coordinate keys equivalent; elevations
 * use Object.is. 50000 unique positions per default trace; overflow conservatively
 * invalidates on later revision. Seal drops lookup ownership and prevents mutation.
 * Non-responsibilities: spatial invalidation, asynchronous scheduling, L2 persistence,
 * acquisition, or physical acceptance. No IO. Errors propagate; no silent clipping.
 * R194: avoid decimal keys and per-unique-latitude inner Map allocation; retain
 * insertion order independently of lookup rows. No sample or invalidation change.
 * Knowledge operations.md, unified-construction.md, r194-elevation-trace-audit.md;
 * CHANGELOG v0.1.33-alpha; R194 staged, scoped regression required, browser unverified.
 */
import {elevationSampleKey,type ElevationSampler} from './constructionElevationMemo.ts';
type Sample=readonly[number,number,number];
type Row=Sample|Map<number,Sample>;
export type ElevationTrace=Readonly<{samples:readonly Sample[];overflow:boolean}>;
/** Seal detaches the snapshot from any retained builder closures. */
export function createConstructionElevationTrace(source:ElevationSampler,capacity=50000){
 if(!Number.isInteger(capacity)||capacity<1)throw Error('Invalid elevation trace capacity');
 const rows=new Map<number,Row>();
 let samples:Sample[]=[];
 let overflow=false,sealed=false;
 const record=(lat:number,lon:number,elev:number):void=>{
  // Retained corridor callbacks may still sample after publication, but cannot grow the trace.
  if(sealed)return;
  if(!Number.isFinite(lat)||!Number.isFinite(lon))throw Error('Nonfinite construction sample coordinate');
  if(!Number.isFinite(elev))throw Error('Nonfinite traced elevation at '+elevationSampleKey(lat,lon));
  // A singleton row avoids allocating a second Map for every distinct latitude.
  // Numeric equality matches the original finite decimal keys, including signed zero.
  const row=rows.get(lat);
  const old=row instanceof Map?row.get(lon):row?.[1]===lon?row:undefined;
  // Check previously retained dependencies even after saturation.
  if(old){if(!Object.is(old[2],elev))throw Error('Elevation changed during synchronous construction: '+elevationSampleKey(lat,lon));return;}
  if(samples.length>=capacity){overflow=true;return;}
  const sample:Sample=[lat,lon,elev];
  // Promote a singleton only when a distinct longitude needs the same latitude.
  if(row instanceof Map)row.set(lon,sample);
  else if(row)rows.set(lat,new Map([[row[1],row],[lon,sample]]));
  else rows.set(lat,sample);
  // Row order differs from first-seen pair order; preserve the original snapshot contract.
  samples.push(sample);
 };
 return {
  record,
  sampleElevation(lat:number,lon:number):number{
   // Preserve source evaluation, including after seal and on failing records.
   const y=source.sampleElevation(lat,lon);record(lat,lon,y);return y;
  },
  finish():ElevationTrace{
   if(sealed)throw Error('Construction elevation trace already sealed');
   // Transfer the ordered snapshot; retained callbacks own no lookup or sample array.
   sealed=true;const result=samples;samples=[];rows.clear();
   return {samples:result,overflow};
  }
 };
}
/** Called only when the source elevation revision changes. Exact equality
 * preserves even small real geometric changes; no approximate threshold. */
export function elevationTraceChanged(trace:ElevationTrace,source:ElevationSampler):boolean{
 return trace.overflow||trace.samples.some(([lat,lon,elev])=>!Object.is(source.sampleElevation(lat,lon),elev));
}
