/**
 * File: src/planet/residentRoadBuildingContext.ts — shared road occupancy inputs.
 * L3 planning, immutable L2 references; no geometry, building emission, IO,
 * acquisition, source relocation, persistence or actor/physics mutation.
 * Depends on ../world/worldRegistryTypes.ts. Consumers narcoChunk3dManager.ts,
 * residentCorridorCache.ts, chunkGpuCandidate.ts, chunkResidencyPlan.ts (context
 * signature). Public mergeResidentRoadBuildings, roadBuildingInput,
 * sameRoadBuildingInputs. WGS84 source degrees; no coordinate conversion.
 * Invariants: whole-way road owners see every co-resident footprint, exactly
 * one centre-owned building emission remains in its original chunk; source
 * objects never change. Deterministic lexical chunk order, native ring order.
 * Duplicate building identity is invalid (centre-owned L2 contract); explicit
 * error before publication. Identity comparison assumes immutable L2 records.
 * R111: shared architectural access and prop clearance also consume ready
 * roads and buildings. Road copies deduplicate by exact immutable source
 * content; conflicting identities are rejected before staging.
 * Public ResidentArchitectureContext, mergeResidentAccessRoads and
 * residentAccessRoadsForChunk; consumers also chunkBuildingBuilder.ts, chunkUrbanPropsBuilder.ts,
 * chunkMilepostBuilder.ts (context contracts via chunkGpuCandidate.ts).
 * Limits: ready neighborhood only; does not resolve off-neighborhood sources,
 * real parcel/width conflicts, ground/overhang grade or new source provenance.
 * Tests tests/resident-building-road-context.ts, construction-elevation-dependencies.ts;
 * knowledge artifacts/physical-world-roadmap.md, unified-construction.md, R110 register.
 * Tests also tests/resident-building-access-context.ts.
 * Status: R111 candidate, live/owner and regional performance not verified.
 */
import type {NarcoBuilding,NarcoChunkData,NarcoRoad} from '../world/worldRegistryTypes.ts';

/** Retain original building records, never a second physical building owner. */
export function mergeResidentRoadBuildings(chunks:readonly NarcoChunkData[]):NarcoBuilding[]{
 const result:NarcoBuilding[]=[],seen=new Set<string>();
 // The source importer assigns buildings to exactly one centre chunk. A
 // duplicate would also publish duplicate building geometry; fail explicitly.
 for(const chunk of [...chunks].sort((a,b)=>a.id.localeCompare(b.id)))for(const building of chunk.buildings){
  if(seen.has(building.id))throw Error('Duplicate resident building owner '+building.id+' at '+chunk.id);
  seen.add(building.id);result.push(building);
 }
 return result;
}

/** A shallow road-only input view. Never pass it to the architecture emitter. */
export function roadBuildingInput(chunk:NarcoChunkData,buildings:NarcoBuilding[]):NarcoChunkData{
 return sameRoadBuildingInputs(chunk.buildings,buildings)?chunk:{...chunk,buildings};
}

/** Compare actual immutable input identities, not only source IDs or count. */
export function sameRoadBuildingInputs(a:readonly NarcoBuilding[],b:readonly NarcoBuilding[]):boolean{
 return a===b||(a.length===b.length&&a.every((record,i)=>record===b[i]));
}

/** Shared read-only architecture input, not an emission-owner list. */
export type ResidentArchitectureContext={roads:readonly NarcoRoad[];buildings:readonly NarcoBuilding[]};

/** Whole-way copies can have distinct object identities after pack decoding.
 * Reject differing content instead of arbitrarily choosing a geometry for
 * building access. Stable ordering makes source-set signatures reproducible. */
export function mergeResidentAccessRoads(chunks:readonly NarcoChunkData[]):NarcoRoad[]{
 const records=new Map<string,{road:NarcoRoad;serialized?:string}>();
 for(const chunk of [...chunks].sort((a,b)=>a.id.localeCompare(b.id)))for(const road of chunk.roads){
  const previous=records.get(road.id);
  if(!previous){records.set(road.id,{road});continue;}
  if(previous.road===road)continue;
  previous.serialized??=JSON.stringify(previous.road);
  if(previous.serialized!==JSON.stringify(road))throw Error('Conflicting resident road source '+road.id+' at '+chunk.id);
 }
 return [...records.values()].map(r=>r.road);
}

/** Chunks without architecture or mileposts do not consume remote roads.
 * Preserve their existing residency identity when unrelated roads arrive or
 * depart. Architecture-bearing chunks conservatively see all ready roads. */
export function residentAccessRoadsForChunk(chunk:NarcoChunkData,roads:readonly NarcoRoad[]):readonly NarcoRoad[]{
 return chunk.buildings.length||chunk.pois.some(p=>p.kind==='highway_milepost')?roads:chunk.roads;
}
