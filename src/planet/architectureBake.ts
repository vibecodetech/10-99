/**
 * File: src/planet/architectureBake.ts — one isolated construction batch.
 * Replays an immutable source snapshot and builds missing architecture packets.
 * No scene state, asset eviction or independent world requests. One worker/job.
 * Depends on architectureStore.ts, architectureAsset.ts, ../world/narcoIndexedDb.ts,
 * chunkBuildingBuilder.ts, residentRoadBuildingContext.ts, constructionElevationMemo.ts,
 * ../geodesy/localWgs84Metric.ts, ../geospatial/terrainSampleCore.ts and
 * ../world/{narcoHydrology,narcoElevationGrid,worldRegistryTypes}.ts.
 * Public ArchitectureJob, ArchitectureResult, bakeArchitecture,
 * architectureContextKey and architecturePacketKey. Offline consumer scripts/bakeArchitecture.ts.
 * Consumers
 * architecture.worker.ts, architectureStream.ts, tests/architecture-stream.ts.
 * WGS84 degrees, ASL and local metres. Fresh worker required for source replay.
 * Cache faults warn and recompute. Source/geometry faults reject the batch.
 * Implemented R210. R213 candidate changes the terrain authority; v2 prevents
 * stale geometry/collision packets from v1. Re-bake static catalog before release.
 * R214 shares exact identity with offline archive admission; r214-release-audit.md.
 * See r211-release-audit.md, r213-coast-audit.md and CHANGELOG.md.
 */
import {sha256HexBrowser} from '../world/narcoIndexedDb.ts';
import {narcoElevationGrid} from '../world/narcoElevationGrid.ts';
import {narcoHydrology} from '../world/narcoHydrology.ts';
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';
import {sampleTerrainPhysicalCore} from '../geospatial/terrainSampleCore.ts';
import {localWgs84Metric} from '../geodesy/localWgs84Metric.ts';
import {RevisionElevationMemo} from './constructionElevationMemo.ts';
import {mergeResidentAccessRoads,mergeResidentRoadBuildings} from './residentRoadBuildingContext.ts';
import {buildChunkBuildingsGeometry} from './chunkBuildingBuilder.ts';
import {pack,type ArchitecturePacket} from './architectureAsset.ts';
import type {StoredPacket} from './architectureStore.ts';
import {digest,packetChecksum,checkedPacket,openArchitectureStore,type ArchitectureStore} from './architectureStore.ts';

export type ArchitectureJob={
 chunks:readonly NarcoChunkData[];
 masks:Map<string,string>;
 grids:ReturnType<typeof narcoElevationGrid.constructionInputs>;
 water:ReturnType<typeof narcoHydrology.constructionInputs>;
};
export type ArchitectureResult={packets:Map<string,ArchitecturePacket>;hits:number;writes:number;archives:number};

// Include all terrain inputs and all shared road/building sources. A revision
// counter alone can collide across sessions. Bump the schema for builder changes.
export async function architectureContextKey(job:ArchitectureJob){
 const grids=await Promise.all([job.grids.national,job.grids.city].map(async grid=>{
  if(!grid)return null;
  const {samples,...header}=grid;
  const bytes=new Uint8Array(samples.buffer,samples.byteOffset,samples.byteLength);
  return [header,samples.constructor.name,await sha256HexBrowser(bytes.slice().buffer)];
 }));
 return digest(['architecture-v2',job.chunks,job.water,grids]);
}

// Use exactly the same packet identity in offline archive admission and runtime.
export function architecturePacketKey(sourceKey:string,chunkId:string,mask:string):Promise<string>{
 return digest([sourceKey,chunkId,mask]);
}

// Each task has its own terrain singletons. Reject accidental worker reuse.
export async function bakeArchitecture(job:ArchitectureJob,open=openArchitectureStore,readStatic?:(key:string)=>Promise<StoredPacket|undefined>):Promise<ArchitectureResult>{
 if(narcoElevationGrid.isLoaded()||narcoHydrology.constructionInputs().length)throw Error('Construction worker must be fresh');
 if(job.grids.national)narcoElevationGrid.setNationalGrid(job.grids.national);
 if(job.grids.city)narcoElevationGrid.setCityInsetGrid(job.grids.city);
 for(const input of job.water){
  if('coastlines' in input)narcoHydrology.ingestOverview(input);
  else narcoHydrology.ingestChunk(input);
 }
 const terrain=new RevisionElevationMemo({
  getElevationRevision:()=>narcoElevationGrid.getRevision()+narcoHydrology.getRevision(),
  sampleElevation:(lat,lon)=>sampleTerrainPhysicalCore(lat,lon).elevationMeters
 });
 const context={buildings:mergeResidentRoadBuildings(job.chunks),roads:mergeResidentAccessRoads(job.chunks)};
 const result:ArchitectureResult={packets:new Map(),hits:0,writes:0,archives:0};
 let store:ArchitectureStore|undefined;
 try{
  // Offline/private-mode storage may be unavailable. The same builder remains
  // authoritative and the caller still receives complete physical geometry.
  const sourceKey=await architectureContextKey(job);
  try{store=await open();}catch(error){console.warn('Architecture persistence unavailable',error);}
  // A single shared budget covers every static request in this job.
  // The optional archive reader only fetches keys listed by the engine.
  const archiveUntil=performance.now()+4500;
  for(const chunk of job.chunks){
   const mask=job.masks.get(chunk.id);
   if(mask===undefined||!chunk.buildings.length)continue;
   const key=await architecturePacketKey(sourceKey,chunk.id,mask);
   try{
    const saved=await store?.read(key);
    if(saved){
     result.packets.set(chunk.id,await checkedPacket(key,saved));
     result.hits++;
     continue;
    }
   }catch(error){console.warn('Rebuilding unreadable architecture',chunk.id,error);}
   // Local mirrors have priority. An archive miss or failure must never
   // suppress an owner, change the detail mask or omit collision.
   if(readStatic&&performance.now()<archiveUntil){
    try{
     const archived=await readStatic(key);
     if(archived){
      result.packets.set(chunk.id,archived.packet);
      result.archives++;
      if(store)try{await store.write(archived);result.writes++;}
      catch(error){console.warn('Architecture mirror failed',chunk.id,error);}
      continue;
     }
    }catch(error){console.warn('Rebuilding unavailable architecture',chunk.id,error);}
   }
   // Use the candidate's exact chart and source order. Keep positions in
   // local metres until the main scene performs its single projection pass.
   const bounds=chunk.bounds;
   const lat=(bounds.minLat+bounds.maxLat)*.5,lon=(bounds.minLon+bounds.maxLon)*.5;
   const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
   const packet=pack(buildChunkBuildingsGeometry(chunk,lat,lon,my,mx,terrain,context,mask));
   result.packets.set(chunk.id,packet);
   if(store)try{
    await store.write({key,packet,checksum:await packetChecksum(key,packet)});
    result.writes++;
   }catch(error){console.warn('Architecture write failed',chunk.id,error);}
  }
  return result;
 }finally{store?.close();}
}
