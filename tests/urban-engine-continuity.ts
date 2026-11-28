/**
 * File: tests/urban-engine-continuity.ts — actual DEM LOD sampling and entrance policy.
 * Responsibilities: real packaged city DEM/hydrology coarse/fine equality,
 * verify real land/water controls, cache freshness policy, finite facade clearance
 * and conservative road marking choices. Not a GPU screenshot or owner test.
 * Depends on geospatialPipeline, urbanTerrainPolicy, roadMarkingPolicy,
 * buildingRoadClearance, actual Belize data. Consumer validateGeometry.mjs.
 * Units WGS84 degrees, metres ASL; deterministic read-only.
 * Failure: assertion blocks release. Knowledge planetary-continuity.md.
 * Status: CI pending.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {narcoHydrology} from '../src/world/narcoHydrology.ts';
import {inBelizeCityTerrainRegion,needsUrbanTileRefresh,useMappedHydrology} from '../src/geospatial/urbanTerrainPolicy.ts';
import {buildFacadeClearance} from '../src/planet/buildingRoadClearance.ts';
import {shouldDrawOpposingCenterline} from '../src/planet/roadMarkingPolicy.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const base='public/narco-world/regions/belize/';
for(const id of ['belize','belize_city'] as const){
 const b=fs.readFileSync(base+'elevation_'+id+'.bin'),g=parseNarcoElevationBinary(id,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 assert.ok(g);if(id==='belize')narcoElevationGrid.setNationalGrid(g);else narcoElevationGrid.setCityInsetGrid(g);
}
narcoHydrology.ingestOverview(JSON.parse(fs.readFileSync(base+'overview_vectors.json','utf8')));
const chunks=Object.assign({},...['pack_r8_c5.json','pack_r9_c5.json'].map(p=>JSON.parse(fs.readFileSync(base+'chunk_packs/'+p,'utf8')))) as Record<string,NarcoChunkData>;
for(const c of Object.values(chunks))narcoHydrology.ingestChunk(c);
const pipe=new GeospatialPipeline();
let land=0,water=0,probes=0;
// Span the observed aerial route and surrounding coastline; do not assert all
// low terrain is land. Genuine mapped water must remain negative.
for(let i=0;i<=24;i++)for(let j=0;j<=24;j++){
 const la=17.486+i*.00075,lo=-88.205+j*.0009;
 const a=pipe.sampleTerrain(la,lo,true),b=pipe.sampleTerrain(la,lo,false);
 assert.equal(a.elevationMeters,b.elevationMeters);assert.equal(a.isLand,b.isLand);
 assert.equal(a.isInlandWaterway,b.isInlandWaterway);
 if(a.isLand)land++;else water++;probes++;
}
assert.ok(land>0&&water>0);
assert.ok(inBelizeCityTerrainRegion(17.4999,-88.1895));
assert.equal(useMappedHydrology(false,0,0),false);
assert.equal(needsUrbanTileRefresh(1,2,10,17.4999,-88.1895),true);
assert.equal(needsUrbanTileRefresh(2,2,10,17.4999,-88.1895),false);
assert.equal(needsUrbanTileRefresh(1,2,6,17.4999,-88.1895),false);
assert.equal(needsUrbanTileRefresh(1,2,10,0,0),false);
const la=17.49,lo=-88.188,my=111132,mx=106200;
const road:NarcoRoad={...chunks.bz_r89_c58.roads[0],id:'fixture',name:'Test',highway:'residential',bridge:false,width:4,widthEvidence:{source:'osm_width',value:'4'},coords:[[la,lo],[la-20/my,lo]]};
const clearance=buildFacadeClearance([road],la,lo,my,mx);
assert.ok(clearance(2.1,10,0,1,1)<.001);
assert.ok(Math.abs(clearance(3.25,10,0,1,1)-1)<1e-6);
assert.equal(clearance(10,10,0,1,1),2);
assert.equal(shouldDrawOpposingCenterline({...road,oneway:'yes'}),false);
assert.equal(shouldDrawOpposingCenterline({...road,lanes:1}),false);
assert.equal(shouldDrawOpposingCenterline({...road,oneway:'no',lanes:2}),true);
const actual=Object.values(chunks).flatMap(c=>c.roads).find(r=>r.id==='w_30669714');
assert.ok(actual);assert.equal(shouldDrawOpposingCenterline(actual),false);
console.log('Urban LOD sampling '+probes+' probes; land='+land+' water='+water+'; facade clearance and marking controls PASS');
