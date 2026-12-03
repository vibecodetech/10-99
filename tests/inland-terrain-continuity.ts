/**
 * File: tests/inland-terrain-continuity.ts — actual Belize source terrain regression.
 * Purpose: prevent stale inland tiles from retaining pre-hydration relief.
 * Responsibilities: archived DEM relief, actual cold/hydrated tile dependency.
 * Non-responsibilities: new DEM, survey, physical gameplay acceptance.
 * Layer: engineering fixture; process-local source hydration only.
 * Depends on packaged Belize DEM, geospatialPipeline.ts, terrainTile.ts,
 * persistentTerrainRefresh.ts, narcoElevationGrid.ts, node fs/assert.
 * Consumer: scripts/validateGeometry.mjs. Units: metres and WGS84 degrees.
 * Deterministic. Failure: assertion fails CI. Knowledge: recording-audit-register.md.
 * R32: independent source-vertex excavation bounds across lowland transitions;
 * tests the production datum helper without changing source terrain.
 * Status: candidate; native/Cloudflare validation pending.
 */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {buildTerrainTile} from '../src/planet/terrainTile.ts';
import {needsNationalTerrainRefresh} from '../src/geospatial/persistentTerrainRefresh.ts';
import {narcoHydrology} from '../src/world/narcoHydrology.ts';
import {channelDatumOffsetFromElevation,inlandRiverOffset} from '../src/world/inlandRiverDatum.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {cameraSurfaceFloor} from '../src/character/cameraSurfaceFloor.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const base='public/narco-world/regions/belize/',pipe=new GeospatialPipeline();
// Face -Y includes Belize. Independently invert the face parameterization.
const la=16.97,lo=-88.95,rad=Math.PI/180,level=9,span=2/(1<<level);
const u=Math.atan(-Math.cos(lo*rad)/Math.sin(lo*rad))/(Math.PI/4);
const v=Math.atan(-Math.tan(la*rad)/Math.sin(lo*rad))/(Math.PI/4);
const key={face:3,level,x:Math.floor((u+1)/span),y:Math.floor((v+1)/span)};
// Cold fallback is physical at every quality setting, even outside the imported region.
for(const [lat,lon] of [[16.97,-88.95],[40,30],[-23,25],[65,-25],[0,-150]] as const){
 assert.equal(pipe.sampleTerrain(lat,lon,false).elevationMeters,pipe.sampleElevation(lat,lon),'cold LOD height parity');
}
const cold=buildTerrainTile(key,pipe,false);
assert.ok(cold.samplesNationalTerrain&&!cold.samplesUrbanTerrain);
const b=fs.readFileSync(base+'elevation_belize.bin');
const grid=parseNarcoElevationBinary('belize',b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
assert.ok(grid);narcoElevationGrid.setNationalGrid(grid);
assert.ok(needsNationalTerrainRefresh(cold.demRevision,pipe.getDemRevision(),cold.samplesNationalTerrain));
const fresh=buildTerrainTile(key,pipe,false);
assert.ok(!needsNationalTerrainRefresh(fresh.demRevision,pipe.getDemRevision(),true));
assert.ok(!needsNationalTerrainRefresh(0,1,false));
assert.ok(Math.hypot(fresh.centerEcef.x-cold.centerEcef.x,fresh.centerEcef.y-cold.centerEcef.y,fresh.centerEcef.z-cold.centerEcef.z)>1);
cold.geometry.dispose();fresh.geometry.dispose();
// Mountain Pine Ridge is an actual archived source sample, not a fake mountain.
const mountain=narcoElevationGrid.sampleElevation(la,lo)!;
assert.ok(mountain>400&&mountain<700);
assert.ok(Math.abs(pipe.sampleTerrain(la,lo,false).elevationMeters-mountain)<.001);
// These coordinates sample the real national grid, not a fabricated relief multiplier.
for(const [lat,lon,min,max] of [[16.95,-88.94,500,650],[16.489,-89.046,850,1085],[16.814,-88.618,700,850],[17.158,-89.069,70,130],[18.081,-88.563,0,30],[16.967,-88.23,0,30],[16.1,-88.81,0,30]] as const){
 const raw=narcoElevationGrid.sampleElevation(lat,lon);assert.ok(raw!==null&&raw>=min&&raw<=max,'archived relief bounds');
 assert.equal(pipe.sampleTerrain(lat,lon,false).elevationMeters,pipe.sampleElevation(lat,lon),'persistent LOD height parity');
 assert.equal(pipe.sampleElevation(lat,lon),raw,'preserve DEM metres away from mapped corrections');
}
console.log('INLAND_TERRAIN',JSON.stringify({mountain,key}));
console.log('National DEM refresh and real archived relief PASS; high-resolution terrain and gameplay remain OPEN.');

// Actual archived Macal River source feature, isolated from other candidates.
const chunk=(JSON.parse(fs.readFileSync(base+'chunk_packs/pack_r7_c1.json','utf8')) as Record<string,NarcoChunkData>).bz_r72_c14;
const river=chunk.waterways.find(w=>w.id==='rw_206851171')!;
assert.ok(river&&river.coords.length>2);
const fixture={...chunk,roads:[],waterways:[river],buildings:[]};
narcoHydrology.ingestChunk(fixture);
const [a,c]=river.coords,lat=(a[0]+c[0])/2,lon=(a[1]+c[1])/2;
const raw=narcoElevationGrid.sampleElevation(lat,lon)!;
assert.ok(raw>20);
const query=narcoHydrology.queryWaterway(lat,lon)!;
assert.ok(query&&query.waterSurfaceElevM!==undefined&&query.waterSurfaceElevM>20);
const terrain=pipe.sampleTerrain(lat,lon,true);
assert.ok(terrain.isInlandWaterway&&!terrain.isLand&&terrain.waterSurfaceElevM!==undefined);
assert.ok(terrain.elevationMeters>0&&terrain.elevationMeters<terrain.waterSurfaceElevM);
const coarseRiver=pipe.sampleTerrain(lat,lon,false);
assert.equal(coarseRiver.elevationMeters,terrain.elevationMeters,'inland river bed LOD parity');
assert.equal(coarseRiver.waterSurfaceElevM,terrain.waterSurfaceElevM,'inland river stage LOD parity');
assert.equal(coarseRiver.isInlandWaterway,terrain.isInlandWaterway,'inland water LOD classification');
assert.ok(raw-terrain.elevationMeters<15,'not a sea-level trench');
const metric=localWgs84Metric(lat),corridor=resolveChunkCorridorTopology(fixture,lat,lon,metric.metersPerLat,metric.metersPerLon,pipe);
const seg=corridor.waterwaySegments[0];
assert.ok(seg.inlandRiver);
assert.ok(Math.abs((seg.inlandRiver.startAsl+seg.inlandRiver.endAsl)/2-query.waterSurfaceElevM)<.05);
assert.equal(inlandRiverOffset(17.4954,-88.187),0);
assert.equal(inlandRiverOffset(0,0),0);
assert.ok(cameraSurfaceFloor(terrain.elevationMeters,true,false,terrain.waterSurfaceElevM)>terrain.waterSurfaceElevM);
console.log('MACAL_STAGE',JSON.stringify({raw,bed:terrain.elevationMeters,water:terrain.waterSurfaceElevM,source:river.id}));
console.log('Macal source terrain/stage continuity PASS; survey and traversal remain OPEN.');

// Source drain near the recorded San Ignacio below-ground view; exact source
// centreline, not the rounded HUD coordinate or an invented geographical exception.
const drain=chunk.waterways.find(w=>w.id==='rw_1298655374');assert.ok(drain);
const drainFixture={...chunk,roads:[],buildings:[],waterways:[drain]};
narcoHydrology.ingestChunk(drainFixture);
const [da,db]=drain.coords.slice(1,3),dlat=(da[0]+db[0])/2,dlon=(da[1]+db[1])/2;
const dm=localWgs84Metric(dlat);
const dc=resolveChunkCorridorTopology(drainFixture,dlat,dlon,dm.metersPerLat,dm.metersPerLon,pipe);
assert.ok(dc.waterwaySegments.length>0);
for(const seg of dc.waterwaySegments){
 const lat=(seg.a.lat+seg.b.lat)/2,lon=(seg.a.lon+seg.b.lon)/2;
 const q=narcoHydrology.querySurfaceWaterway(lat,lon),raw=narcoElevationGrid.sampleElevation(lat,lon);
 assert.ok(q&&q.kind==='drain'&&raw!==null&&raw>90&&q.bedElevM>90&&q.waterSurfaceElevM!==undefined);
 assert.ok(seg.inlandRiver&&seg.bankTopAsl>90);
 assert.ok(Math.abs((seg.inlandRiver.startAsl+seg.inlandRiver.endAsl)/2-q.waterSurfaceElevM)<.05);
 assert.ok(Math.abs(pipe.sampleElevation(lat,lon)-q.bedElevM)<.05);
 assert.equal(pipe.sampleTerrain(lat,lon,false).elevationMeters,pipe.sampleElevation(lat,lon));
 assert.ok(raw-pipe.sampleElevation(lat,lon)<5,'no excavation to sea level');
}

// R32: the old 8–16 m attenuation manufactured a deep inland trench even
// when the local source datum was known. All channel kinds must retain the
// same source-relative highland depth budget at any noncoastal source vertex.
for(let raw=0;raw<=20;raw+=.125){
 const offset=channelDatumOffsetFromElevation(raw);
 // Independently specified legacy bed offsets and maximum source depths (m).
 for(const [legacyBed,maxDepth] of [[-.75,1.79],[-2,3.04],[-3.4,4.44]]){
  assert.ok(raw-(legacyBed+offset)<=maxDepth+1e-9,'source-relative bed depth bound');
 }
}
// Preserve null/sea-level fallback and reject invalid source data explicitly.
for(const raw of [null,-2,0,1.04])assert.equal(channelDatumOffsetFromElevation(raw),0);
for(const raw of [NaN,Infinity,-Infinity])assert.throws(()=>channelDatumOffsetFromElevation(raw),RangeError);
console.log('R32 global source-vertex datum bound PASS; tidal/mesh/collision remain OPEN.');
