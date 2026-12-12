/**
 * File: src/planet/constructionElevationMemo.ts — exact revision-scoped construction sampling.
 * L3 derived cache owned by NarcoChunk3dManager; no world data or GPU ownership.
 * Depends on the structural sampleElevation/getElevationRevision contract.
 * Consumers narcoChunk3dManager.ts, chunkCorridorTopology.ts, chunkRoadBuilder.ts,
 * chunkBuildingBuilder.ts, chunkUrbanPropsBuilder.ts, chunkLandmarkBuilder.ts,
 * chunkResidencyPlan.ts and constructionElevationTrace.ts.
 * Public ElevationSampler, RevisionElevationMemo; WGS84 degrees, metres ASL.
 * Deterministic per source revision; no IO, quantization, interpolation or
 * mutation of permanent data. Exact coordinates only; bounded LRU residency;
 * saturated caches retain recent construction locality instead of first samples.
 * R190: tests/terrain-physical-projection.ts; KB r190-entry-performance-audit.md.
 * Explicitly reject nonfinite data.
 * Tests tests/construction-elevation-dependencies.ts; CHANGELOG v0.1.33-alpha;
 * knowledge operations.md and unified-construction.md. CI/performance pending.
 */
export interface ElevationSampler{sampleElevation(lat:number,lon:number):number}
type RevisionSampler=ElevationSampler&{getElevationRevision():number};
export function elevationSampleKey(lat:number,lon:number):string{
 if(!Number.isFinite(lat)||!Number.isFinite(lon))throw Error('Nonfinite construction sample coordinate');
 return lat+':'+lon;
}
/** Share exact samples between topology, signature, and physical builders.
 * Revision is read on every access because retained corridor closures can be
 * used after a DEM/hydrology revision, not just during their original build. */
export class RevisionElevationMemo implements ElevationSampler{
 private revision:number|undefined;
 private readonly values=new Map<string,number>();
 constructor(private readonly source:RevisionSampler,private readonly capacity=32768){
  if(!Number.isInteger(capacity)||capacity<1)throw Error('Invalid elevation cache capacity');
 }
 get size():number{return this.values.size;}
 clear():void{this.values.clear();this.revision=undefined;}
 sampleElevation(lat:number,lon:number):number{
  const key=elevationSampleKey(lat,lon),revision=this.source.getElevationRevision();
  if(!Number.isFinite(revision))throw Error('Invalid elevation revision');
  if(revision!==this.revision){this.values.clear();this.revision=revision;}
  const existing=this.values.get(key);
  if(existing!==undefined){
   // Touch the entry: later building/road phases revisit nearby exact points.
   this.values.delete(key);this.values.set(key,existing);return existing;
  }
  const value=this.source.sampleElevation(lat,lon);
  if(!Number.isFinite(value))throw Error('Nonfinite construction elevation at '+key);
  // Make room before publication. Eviction loses only derived sample reuse,
  // never a physical source or a sealed elevation dependency trace.
  if(this.values.size===this.capacity){
   const oldest=this.values.keys().next();
   if(oldest.done)throw Error('Construction sample cache ownership mismatch');
   this.values.delete(oldest.value);
  }
  this.values.set(key,value);
  return value;
 }
}
