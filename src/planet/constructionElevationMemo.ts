/**
 * File: src/planet/constructionElevationMemo.ts — exact revision-scoped construction sampling.
 * L3 derived cache owned by NarcoChunk3dManager; no world data or GPU ownership.
 * Depends on constructionCoordinateLru.ts and the structural sampleElevation/getElevationRevision contract.
 * Consumers narcoChunk3dManager.ts, chunkCorridorTopology.ts, chunkRoadBuilder.ts,
 * chunkBuildingBuilder.ts, chunkUrbanPropsBuilder.ts, chunkLandmarkBuilder.ts,
 * chunkResidencyPlan.ts and constructionElevationTrace.ts.
 * Public ElevationSampler, RevisionElevationMemo; WGS84 degrees, metres ASL.
 * Deterministic per source revision; no IO, quantization, interpolation or
 * mutation of permanent data. Exact coordinates only; bounded LRU residency;
 * saturated caches retain recent construction locality instead of first samples.
 * R190: tests/terrain-physical-projection.ts; KB r190-entry-performance-audit.md.
 * R191: exact numeric pair LRU avoids hot-path decimal string keys;
 * tests/construction-coordinate-lru.ts; KB r191-release-audit.md.
 * Explicitly reject nonfinite data.
 * Tests tests/construction-elevation-dependencies.ts; CHANGELOG v0.1.33-alpha;
 * knowledge operations.md and unified-construction.md. CI/performance pending.
 */
import {ConstructionCoordinateLru} from './constructionCoordinateLru.ts';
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
 private readonly values:ConstructionCoordinateLru;
 constructor(private readonly source:RevisionSampler,capacity=32768){
  this.values=new ConstructionCoordinateLru(capacity);
 }
 get size():number{return this.values.size;}
 clear():void{this.values.clear();this.revision=undefined;}
 sampleElevation(lat:number,lon:number):number{
  // Validate before consulting the source, preserving the previous key contract.
  if(!Number.isFinite(lat)||!Number.isFinite(lon))throw Error('Nonfinite construction sample coordinate');
  const revision=this.source.getElevationRevision();
  if(!Number.isFinite(revision))throw Error('Invalid elevation revision');
  if(revision!==this.revision){this.values.clear();this.revision=revision;}
  const existing=this.values.get(lat,lon);
  if(existing!==undefined)return existing;
  const value=this.source.sampleElevation(lat,lon);
  if(!Number.isFinite(value))throw Error('Nonfinite construction elevation at '+elevationSampleKey(lat,lon));
  this.values.set(lat,lon,value);
  return value;
 }
}
