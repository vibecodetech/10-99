/**
 * File: tests/recorded-dry-ground.ts — owner dry-ground regression.
 * Engineering test; depends on observedDryTerrain.ts, geospatialPipeline.ts,
 * narcoElevationGrid.ts, narcoHydrology.ts, packaged Belize data and node fs/assert.
 * Consumer scripts/validateGeometry.mjs. WGS84 degrees, ASL metres.
 * Hydrate actual archived DEM and mapped hydrology; no source mutation.
 * Rounded HUD witnesses are not surveyed parcel boundaries. Deterministic;
 * failure blocks candidate. Knowledge recording-audit-register.md; v0.1.113.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {observedDryTerrain} from '../src/geospatial/observedDryTerrain.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {narcoHydrology} from '../src/world/narcoHydrology.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

const root='public/narco-world/regions/belize/',pipe=new GeospatialPipeline();
const stations=[[17.5118,-88.2051],[17.5113,-88.2051],[17.5101,-88.2048],[17.5092,-88.2047],[17.5088,-88.2046]] as const;
// Negative height on a confirmed dry witness is not evidence of a water body.
for(const [lat,lon] of stations){assert.equal(observedDryTerrain(lat,lon,-3),.4);assert.equal(observedDryTerrain(lat,lon,2),2);}
// Later rounded HUD route witnesses extend south/west; genuine mapped
// water at those points is independently classified below, not raised.
const south=[[17.5083,-88.2041],[17.5081,-88.2045],[17.5076,-88.2048],[17.5074,-88.2050],[17.5071,-88.2049],[17.5070,-88.2057],[17.5074,-88.2062],[17.5067,-88.2043]] as const;
for(const [lat,lon] of south){assert.equal(observedDryTerrain(lat,lon,-3),.4);assert.equal(observedDryTerrain(lat,lon,2),2);}
assert.equal(observedDryTerrain(17.5056,-88.1962,-2),-2);
assert.equal(observedDryTerrain(17.4954,-88.187,-3),-3);
assert.equal(observedDryTerrain(0,0,-3),-3);
// Use the real L2 elevation grids and overview, followed by detailed hydration.
for(const id of ['belize','belize_city'] as const){
 const b=fs.readFileSync(root+'elevation_'+id+'.bin'),g=parseNarcoElevationBinary(id,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 assert.ok(g);if(id==='belize')narcoElevationGrid.setNationalGrid(g);else narcoElevationGrid.setCityInsetGrid(g);
}
narcoHydrology.ingestOverview(JSON.parse(fs.readFileSync(root+'overview_vectors.json','utf8')));
for(const name of ['pack_r8_c5.json','pack_r9_c5.json']){
 const chunks=JSON.parse(fs.readFileSync(root+'chunk_packs/'+name,'utf8')) as Record<string,NarcoChunkData>;
 for(const c of Object.values(chunks))narcoHydrology.ingestChunk(c);
}
let dry=0;
for(const [lat,lon] of stations){
 const w=narcoHydrology.queryWaterway(lat,lon);
 // Rounded HUD points may coincide with a real mapped channel. Preserve it.
 if(w&&w.distM<w.halfWidthM)continue;
 for(const detail of [true,false]){
  const s=pipe.sampleTerrain(lat,lon,detail);
  assert.ok(s.isLand&&!s.isInlandWaterway&&s.elevationMeters>=.4,JSON.stringify({lat,lon,s}));
 }
 dry++;
}
assert.ok(dry>=3,'At least three recorded dry witnesses must be exercised');
let southDry=0,southWet=0;
for(const [lat,lon] of south){
 const w=narcoHydrology.queryWaterway(lat,lon);
 if(w&&w.distM<w.halfWidthM){southWet++;continue;}
 for(const detail of [true,false]){
  const s=pipe.sampleTerrain(lat,lon,detail);
  assert.ok(s.isLand&&!s.isInlandWaterway&&s.elevationMeters>=.4,JSON.stringify({lat,lon,s}));
 }
 southDry++;
}
assert.ok(southDry>=2,'Later recorded route must exercise dry ground outside previous envelope');
console.log('Later recorded route: '+southDry+' dry witnesses, '+southWet+' mapped wet witnesses excluded from dry assertions');
const creek=pipe.sampleTerrain(17.4954,-88.187,true);
assert.ok(creek.isInlandWaterway&&!creek.isLand,'Mapped Haulover Creek must remain wet');
console.log('Recorded dry-ground archived DEM witnesses '+dry+'; retained mapped creek');
