/**
 * File: scripts/benchmarkWorldEntry.ts — archived physical construction CPU benchmark.
 * Purpose: reproduce dense entry CPU work and independently hash returned geometry/physics.
 * Engineering-only; owns decoded archive fixtures, timing and output digest, no renderer,
 * UI, GPU, complete entry timing, source writes or survey. No external IO.
 * Depends on ../src/geospatial/geospatialPipeline.ts, ../src/world/narcoElevationGrid.ts,
 * ../src/world/narcoHydrology.ts, ../src/world/worldRegistryTypes.ts,
 * ../src/planet/constructionElevationMemo.ts, ../src/planet/residentRoadBuildingContext.ts,
 * ../src/planet/chunkBuildingBuilder.ts, ../src/geodesy/localWgs84Metric.ts,
 * node:fs, node:crypto, node:assert/strict, three. Consumer manual engineering review.
 * CLI: node --import tsx scripts/benchmarkWorldEntry.ts [recordCount=600]; run at repository root.
 * WGS84 degrees, legacy ASL and local metres, monotonic milliseconds, counts and SHA-256.
 * Deterministic input order, bounded 600 default subset; timings are not acceptance gates.
 * Digest includes attributes, index and serialized returned non-mesh records, not GPU state.
 * Failure: malformed inputs, missing archives or builder errors throw; dispose returned buffers.
 * Tests terrain-physical-projection.ts, construction-elevation-dependencies.ts;
 * KB r190-entry-performance-audit.md; CHANGELOG v0.1.145-alpha. CPU benchmark only.
 */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {BufferGeometry} from 'three';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {narcoHydrology} from '../src/world/narcoHydrology.ts';
import {RevisionElevationMemo} from '../src/planet/constructionElevationMemo.ts';
import {mergeResidentRoadBuildings,mergeResidentAccessRoads} from '../src/planet/residentRoadBuildingContext.ts';
import {buildChunkBuildingsGeometry} from '../src/planet/chunkBuildingBuilder.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

const base='public/narco-world/regions/belize/';
// Reuse only authenticated packaged input; no live acquisition.
for(const id of ['belize','belize_city'] as const){
 const bytes=fs.readFileSync(base+'elevation_'+id+'.bin');
 const grid=parseNarcoElevationBinary(id,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
 assert.ok(grid);if(id==='belize')narcoElevationGrid.setNationalGrid(grid);else narcoElevationGrid.setCityInsetGrid(grid);
}
narcoHydrology.ingestOverview(JSON.parse(fs.readFileSync(base+'overview_vectors.json','utf8')));
const all=Object.assign({},...['pack_r8_c5.json','pack_r9_c5.json'].map(p=>JSON.parse(fs.readFileSync(base+'chunk_packs/'+p,'utf8')))) as Record<string,NarcoChunkData>;
const focus=all.bz_r89_c58,chunk=all.bz_r89_c57;assert.ok(focus&&chunk);
const active=Object.values(all).filter(c=>Math.abs(c.row-focus.row)<=1&&Math.abs(c.col-focus.col)<=1);
for(const c of active)narcoHydrology.ingestChunk(c);
const buildings=mergeResidentRoadBuildings(active),roads=mergeResidentAccessRoads(active);
const count=Number(process.argv[2]??600);
if(!Number.isInteger(count)||count<1||count>chunk.buildings.length)throw Error('Invalid benchmark building count');
const lat=(chunk.bounds.minLat+chunk.bounds.maxLat)/2,lon=(chunk.bounds.minLon+chunk.bounds.maxLon)/2;
const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const pipeline=new GeospatialPipeline();let calls=0;
// Count source calls independently of the internal memo's implementation.
const memo=new RevisionElevationMemo({getElevationRevision:()=>pipeline.getElevationRevision(),sampleElevation:(a,b)=>{
 calls++;return pipeline.sampleElevation(a,b);
}});
// Reproduce pressure from other construction phases without changing source geometry.
for(const b of buildings)for(const [a,o] of b.footprint)memo.sampleElevation(a,o);
const warmCalls=calls,points=chunk.buildings.flatMap(b=>b.footprint).slice(0,10000);
let time=performance.now(),checksum=0;
for(const [a,o] of points)checksum+=pipeline.sampleElevation(a,o);
const sampleMs=performance.now()-time;
const before=calls;time=performance.now();
const result=buildChunkBuildingsGeometry({...chunk,buildings:chunk.buildings.slice(0,count)},lat,lon,my,mx,memo,{roads,buildings});
const buildingMs=performance.now()-time,hash=createHash('sha256');
try{
 // Hash returned raw attributes and full serializable physical/inspection metadata.
 for(const [key,value] of Object.entries(result)){
  hash.update(key);
  if(value instanceof BufferGeometry){
   for(const [name,attribute] of Object.entries(value.attributes)){
    hash.update(name);const array=attribute.array;
    hash.update(Buffer.from(array.buffer,array.byteOffset,array.byteLength));
   }
   if(value.index){const a=value.index.array;hash.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));}
  }else hash.update(JSON.stringify(value));
 }
 console.log(JSON.stringify({activeChunks:active.length,sharedBuildings:buildings.length,sharedRoads:roads.length,samples:points.length,sampleMs,checksum,cacheWarmCalls:warmCalls,buildingRecords:count,buildingColliders:result.colliders.length,buildingMs,samplerCalls:calls-before,hash:hash.digest('hex')}));
}finally{
 // The benchmark never retains a mesh or GPU resource after completion.
 for(const value of Object.values(result))if(value instanceof BufferGeometry)value.dispose();
}
