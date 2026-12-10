/**
 * File: src/planet/residentCorridorCache.ts — exact active corridor reuse.
 * L3 construction cache; owns only active topology snapshots and sampled
 * elevation dependencies, never source data, geometry, GPU or collision.
 * Depends on chunkCorridorTopology.ts, constructionElevationTrace.ts,
 * constructionElevationMemo.ts, localWgs84Metric.ts, worldRegistryTypes.ts.
 * Consumer narcoChunk3dManager.ts; tests/construction-elevation-dependencies.ts.
 * Public ResidentCorridorCache.resolve, retain, clear, size. WGS84 degrees,
 * local metres and ASL. Deterministic for immutable source identity and sampler.
 * Unchanged active neighbors do not rerun topology after residency changes.
 * Changed source identity always rebuilds; elevation revision changes compare
 * exact actual sample dependencies; overflow conservatively rebuilds.
 * R110: exact co-resident road/building context is also an input identity;
 * cache never holds departed chunks after reconciliation; failures propagate.
 * Builder projection closures read the live sampler; sealed traces do not
 * grow after topology construction. No IO or persisted data modification.
 * Knowledge core-dependencies.md/recording-audit-register.md; v0.1.108 candidate.
 */
import type {NarcoBuilding,NarcoChunkData} from '../world/worldRegistryTypes.ts';
import {roadBuildingInput,sameRoadBuildingInputs} from './residentRoadBuildingContext.ts';
import {localWgs84Metric} from '../geodesy/localWgs84Metric.ts';
import {resolveChunkCorridorTopology,type ResolvedChunkCorridor} from './chunkCorridorTopology.ts';
import {createConstructionElevationTrace,elevationTraceChanged,type ElevationTrace} from './constructionElevationTrace.ts';
import type {ElevationSampler} from './constructionElevationMemo.ts';

type Entry={source:NarcoChunkData;roadBuildings:readonly NarcoBuilding[];revision:number;corridor:ResolvedChunkCorridor;trace:ElevationTrace};

export class ResidentCorridorCache{
 private readonly entries=new Map<string,Entry>();
 get size(){return this.entries.size;}
 /** Reuse only immutable source identity with proven unchanged dependencies. */
 resolve(chunk:NarcoChunkData,revision:number,sampler:ElevationSampler,roadBuildings:NarcoBuilding[]=chunk.buildings):ResolvedChunkCorridor{
  if(!Number.isFinite(revision))throw Error('Invalid corridor elevation revision');
  const old=this.entries.get(chunk.id);
  if(old?.source===chunk&&sameRoadBuildingInputs(old.roadBuildings,roadBuildings)&&(old.revision===revision||!elevationTraceChanged(old.trace,sampler))){
   old.revision=revision;
   return old.corridor;
  }
  // Keep the same local ellipsoid frame used by GPU mesh construction.
  const lat=(chunk.bounds.minLat+chunk.bounds.maxLat)*.5,lon=(chunk.bounds.minLon+chunk.bounds.maxLon)*.5;
  const {metersPerLat,metersPerLon}=localWgs84Metric(lat);
  const trace=createConstructionElevationTrace(sampler);
  const corridor=resolveChunkCorridorTopology(roadBuildingInput(chunk,roadBuildings),lat,lon,metersPerLat,metersPerLon,trace);
  this.entries.set(chunk.id,{source:chunk,roadBuildings,revision,corridor,trace:trace.finish()});
  return corridor;
 }
 /** Evict only derived topology; permanent data remains repository-owned. */
 retain(ids:ReadonlySet<string>):void{
  for(const id of this.entries.keys())if(!ids.has(id))this.entries.delete(id);
 }
 clear():void{this.entries.clear();}
}
