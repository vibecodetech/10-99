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
 * Status: candidate; Cloudflare validation pending.
 */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {buildTerrainTile} from '../src/planet/terrainTile.ts';
import {needsNationalTerrainRefresh} from '../src/geospatial/persistentTerrainRefresh.ts';
import {narcoHydrology} from '../src/world/narcoHydrology.ts';
import {inlandRiverOffset} from '../src/world/inlandRiverDatum.ts';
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
