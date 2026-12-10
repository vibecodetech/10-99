/**
 * File: tests/terrain-water-support.ts — provisional bed/stage physical regression.
 * L3 CPU integration: real archived Belize DEM/river/drain records and cold coast;
 * independent synthetic stage/envelope cases; real collision and truck support queries.
 * Depends on fs/assert, geospatialPipeline.ts, terrainSampleCore.ts,
 * legacyTerrainSupport.ts, narcoHydrology.ts, narcoElevationGrid.ts,
 * worldCollisionSystem.ts, dumpTruckWorld.ts, localEnuOffset.ts, worldRegistryTypes.ts.
 * Consumer scripts/validateGeometry.mjs. No asset writes, network, survey,
 * actual renderer/water simulation or player acceptance. Degrees and legacy ASL metres.
 * Deterministic fixed fixtures; explicit assertion failure. R88 register,
 * unified-construction.md, geodesy-physics.md, CHANGELOG.md. Candidate.
 */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {sampleTerrainCore} from '../src/geospatial/terrainSampleCore.ts';
import {classifyLegacyTerrainSupport,isSubmergedSupport} from '../src/world/legacyTerrainSupport.ts';
import {narcoHydrology,type WaterwayQuery} from '../src/world/narcoHydrology.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {WorldCollisionSystem,type ChunkCollisionBundle} from '../src/planet/worldCollisionSystem.ts';
import {TruckWorld,offsetTruck} from '../src/vehicle/dumpTruckWorld.ts';
import {offsetLocalEnu} from '../src/geodesy/localEnuOffset.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const base='public/narco-world/regions/belize/';
const bytes=fs.readFileSync(base+'elevation_belize.bin');
const grid=parseNarcoElevationBinary('belize',bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
assert.ok(grid);narcoElevationGrid.setNationalGrid(grid);
const chunk=(JSON.parse(fs.readFileSync(base+'chunk_packs/pack_r7_c1.json','utf8')) as Record<string,NarcoChunkData>).bz_r72_c14;
const river=chunk.waterways.find(w=>w.id==='rw_206851171'),drain=chunk.waterways.find(w=>w.id==='rw_1298655374');
assert.ok(river&&drain);narcoHydrology.ingestChunk({...chunk,roads:[],buildings:[],waterways:[river,drain]});
const pipe=new GeospatialPipeline(),registry=new WorldCollisionSystem();
let positives=0,negatives=0,sourceControls=0;
// Independent explicit stage literals and bank geometry across the datum zero.
for(const [kind,bed,stage,expected] of [['river',-3.4,.04,'river_bed'],['canal',-2,.04,'canal_bed'],['drain',-.75,-.18,'canal_bed']] as const){
 for(const offset of [0,1,10,110,1000]){
  const channel:WaterwayQuery={kind,distM:0,halfWidthM:10,bedElevM:bed+offset,...(offset?{waterSurfaceElevM:stage+offset}:{})};
  const water=classifyLegacyTerrainSupport(bed+offset,channel,false);
  assert.equal(water.reference,'legacy-game-asl');assert.equal(water.kind,expected);assert.equal(water.waterSurfaceElevM,stage+offset);positives++;
  // No inundation inferred for the bank exactly at or above its local stage.
  for(const h of [stage+offset,stage+offset+.01]){
   const dry=classifyLegacyTerrainSupport(h,channel,false);assert.equal(dry.kind,'terrain');assert.equal(dry.waterSurfaceElevM,null);positives++;
  }
  // Exposed-only ownership excludes buried waterways even when they have a stage.
  const buried=classifyLegacyTerrainSupport(1,{...channel,subsurface:true},false);assert.equal(buried.kind,'terrain');positives++;
 }
}
const natural:WaterwayQuery={kind:'river',distM:11,halfWidthM:10,bedElevM:-3.4};
assert.equal(classifyLegacyTerrainSupport(-1,natural,false).kind,'river_bed');positives++;
assert.equal(classifyLegacyTerrainSupport(-1,natural,true).kind,'water_bed');positives++;
assert.equal(classifyLegacyTerrainSupport(-1,{...natural,distM:15.5},false).kind,'water_bed');positives++;
assert.equal(classifyLegacyTerrainSupport(.02,{...natural,distM:0},false).kind,'river_bed');positives++;
assert.equal(classifyLegacyTerrainSupport(0,null,false).kind,'terrain');positives++;
assert.equal(classifyLegacyTerrainSupport(-1,null,false).waterSurfaceElevM,0);positives++;
// Bad numerical inputs must not become dry or watery support silently.
for(const f of [()=>classifyLegacyTerrainSupport(NaN,null,false),()=>classifyLegacyTerrainSupport(Infinity,null,false),
 ()=>classifyLegacyTerrainSupport(1,{...natural,distM:-1},false),()=>classifyLegacyTerrainSupport(1,{...natural,halfWidthM:0},false),
 ()=>classifyLegacyTerrainSupport(1,{...natural,bedElevM:NaN},false),()=>classifyLegacyTerrainSupport(1,{...natural,waterSurfaceElevM:Infinity},false),
 ()=>classifyLegacyTerrainSupport(1,{...natural,waterSurfaceElevM:-3.4},false)]){assert.throws(f,RangeError);negatives++;}
// Archived river/drain midpoints are real mapped coordinates, not surveyed stage values.
for(const [feature,kind] of [[river,'river_bed'],[drain,'canal_bed']] as const){
 for(let i=1;i<feature.coords.length;i++){
  const a=feature.coords[i-1],b=feature.coords[i],lat=(a[0]+b[0])/2,lon=(a[1]+b[1])/2;
  const q=narcoHydrology.querySurfaceWaterway(lat,lon);assert.ok(q&&q.kind===feature.kind&&q.waterSurfaceElevM!==undefined);
  const t=pipe.sampleTerrain(lat,lon,true),coarse=pipe.sampleTerrain(lat,lon,false),h=pipe.sampleElevation(lat,lon);
  const s=registry.querySurface(lat,lon,h,h),spawn=registry.querySpawnSurface(lat,lon,h);
  assert.ok(h>0&&h<q.waterSurfaceElevM);assert.equal(t.isLand,false);assert.equal(t.waterSurfaceElevM,q.waterSurfaceElevM);
  assert.equal(coarse.waterSurfaceElevM,t.waterSurfaceElevM);assert.equal(coarse.elevationMeters,h);
  assert.equal(s.surfaceKind,kind);assert.deepEqual(spawn,s);assert.equal(s.waterSurfaceElevM,t.waterSurfaceElevM);assert.equal(s.elevM,h);sourceControls++;
 }
}
// Real existing cold coastal seed: shared rendered channel stage is +0.04 m, not zero.
const coast=pipe.sampleTerrain(17.4954,-88.187,true);assert.equal(coast.isLand,false);assert.equal(coast.waterSurfaceElevM,.04);
const coastSupport=registry.querySurface(17.4954,-88.187,coast.elevationMeters,coast.elevationMeters);
assert.equal(coastSupport.surfaceKind,'river_bed');assert.equal(coastSupport.waterSurfaceElevM,.04);sourceControls++;
// Compare actual pipeline and registry on transects crossing the wet/dry boundary.
const [a,b]=river.coords,lat=(a[0]+b[0])/2,lon=(a[1]+b[1])/2;
const center=pipe.sampleTerrain(lat,lon,true),bed=center.elevationMeters,stage=center.waterSurfaceElevM!;
for(let e=-30;e<=30;e+=.5){
 const p=offsetLocalEnu({latDeg:lat,lonDeg:lon,altMeters:0},e,0);
 const t=pipe.sampleTerrain(p.latDeg,p.lonDeg,true),core=sampleTerrainCore(p.latDeg,p.lonDeg,true);
 const s=registry.querySurface(p.latDeg,p.lonDeg,t.elevationMeters,t.elevationMeters);
 assert.equal(s.elevM,t.elevationMeters);assert.equal(s.surfaceKind,core.groundSupport.kind);
 assert.equal(s.waterSurfaceElevM,t.waterSurfaceElevM);assert.equal(t.isLand,!isSubmergedSupport(s));sourceControls++;
}
// Fixed-height six-wheel control on the real Macal footprint: geometry grade
// intentionally flat to isolate the water admission rule from road roughness.
const flat={sampleElevation:()=>bed} as unknown as GeospatialPipeline;
const truck=new TruckWorld(registry,flat),pose={geo:{latDeg:lat,lonDeg:lon,altMeters:bed},heading:0,pitch:0,roll:0};
assert.equal(truck.fit(pose.geo,0),null);assert.equal(truck.exit(pose),null);positives+=2;
// Real collision registry, synthetic straight deck. No infrastructure source
// is altered. Support above the same wet bed is allowed only above local stage.
const start=offsetTruck(pose.geo,0,0,-10),end=offsetTruck(pose.geo,0,0,10);
const deck=(height:number):ChunkCollisionBundle=>({chunkId:'r88-water-deck-fixture',minLat:start.latDeg-.001,maxLat:end.latDeg+.001,minLon:lon-.001,maxLon:lon+.001,
 strips:[{lat1:start.latDeg,lon1:start.lonDeg,lat2:end.latDeg,lon2:end.lonDeg,halfWidthM:5,startElevM:height,endElevM:height,kind:'bridge',roadName:'Synthetic deck',roadWidthM:10}],disks:[],barriers:[],buildings:[],culvertCount:0});
for(const h of [stage-1,stage+1]){
 registry.registerChunk(deck(h));const p={...pose,geo:{...pose.geo,altMeters:h}};
 const s=truck.surface(p.geo,h);assert.equal(s.surfaceKind,'bridge');assert.equal(s.waterSurfaceElevM,stage);
 assert.equal(isSubmergedSupport(s),h<stage);assert.equal(truck.fit(p.geo,0,true)!==null,h>stage);assert.equal(truck.exit(p)!==null,h>stage);positives+=3;
}
registry.unregisterChunk('r88-water-deck-fixture');
console.log(JSON.stringify({status:'PASS',positiveControls:positives,rejectionControls:negatives,sourceControls,bed,stage,submergedFlatTruckRejected:true,submergedDeckRejected:true,aboveStageDeckRetained:true}));
