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
