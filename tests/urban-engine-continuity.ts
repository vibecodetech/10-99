/**
 * File: tests/urban-engine-continuity.ts — actual DEM LOD sampling and entrance policy.
 * Responsibilities: real packaged city DEM/hydrology coarse/fine equality,
 * verify real land/water controls, cache freshness policy, finite facade clearance
 * and conservative road marking choices. Test actual coarse and boundary tile
 * vertices before/after source hydration. Not a GPU screenshot or owner test.
 * Depends on: src/geospatial/geospatialPipeline.ts, src/geospatial/urbanTerrainPolicy.ts,
 * src/planet/terrainTile.ts, src/planet/roadMarkingPolicy.ts, src/planet/buildingRoadClearance.ts,
 * src/geodesy/wgs84.ts, src/world/narcoElevationGrid.ts, src/world/narcoHydrology.ts,
 * src/world/worldRegistryTypes.ts, public/narco-world/regions/belize/.
 * Consumer: scripts/validateGeometry.mjs. State: process-local test hydration only.
 * Units WGS84 degrees, metres ASL; deterministic read-only.
 * Failure: assertion blocks release. Knowledge:
 * .aistudio/knowledge/project_engineering_reference/artifacts/planetary-continuity.md;
 * CHANGELOG.md (0.1.7-alpha).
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
import {buildTerrainTile,TILE_GRID_SEGMENTS} from '../src/planet/terrainTile.ts';
import {ecefToGeodetic,unitDirToLatLon} from '../src/geodesy/wgs84.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const base='public/narco-world/regions/belize/';
const pipe=new GeospatialPipeline();
// Real cube-sphere keys with city vertices but centres outside the envelope.
// The first is below the old refresh threshold; the last is a remote control.
const tileFixtures=[
 {key:{face:3,level:6,x:33,y:44},urban:true},
 {key:{face:3,level:9,x:266,y:355},urban:true},
 {key:{face:3,level:6,x:0,y:0},urban:false},
];
const coldTiles=tileFixtures.map(f=>buildTerrainTile(f.key,pipe,false));
for(const id of ['belize','belize_city'] as const){
 const b=fs.readFileSync(base+'elevation_'+id+'.bin'),g=parseNarcoElevationBinary(id,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 assert.ok(g);if(id==='belize')narcoElevationGrid.setNationalGrid(g);else narcoElevationGrid.setCityInsetGrid(g);
}
narcoHydrology.ingestOverview(JSON.parse(fs.readFileSync(base+'overview_vectors.json','utf8')));
const chunks=Object.assign({},...['pack_r8_c5.json','pack_r9_c5.json'].map(p=>JSON.parse(fs.readFileSync(base+'chunk_packs/'+p,'utf8')))) as Record<string,NarcoChunkData>;
for(const c of Object.values(chunks))narcoHydrology.ingestChunk(c);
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
// Inspect actual emitted direction attributes independently of the new flag.
// Exclude skirts: their direction attributes duplicate the grid edge.
for(let i=0;i<tileFixtures.length;i++){
 const {key,urban}=tileFixtures[i],old=coldTiles[i];
 const dirs=old.geometry.getAttribute('aUnitDir');
 let hits=0;
 for(let j=0;j<(TILE_GRID_SEGMENTS+1)**2;j++){
  const g=unitDirToLatLon(dirs.getX(j),dirs.getY(j),dirs.getZ(j));
  if(g.latDeg>=17.465&&g.latDeg<=17.540&&g.lonDeg>=-88.255&&g.lonDeg<=-88.165)hits++;
 }
 const center=ecefToGeodetic(old.centerEcef.x,old.centerEcef.y,old.centerEcef.z);
 assert.equal(inBelizeCityTerrainRegion(center.latDeg,center.lonDeg),false);
 assert.equal(hits>0,urban);
 assert.equal(old.samplesUrbanTerrain,urban);
 assert.notEqual(old.elevationRevision,pipe.getElevationRevision());
 assert.equal(needsUrbanTileRefresh(old.elevationRevision,pipe.getElevationRevision(),old.samplesUrbanTerrain),urban);
 const fresh=buildTerrainTile(key,pipe,false);
 assert.equal(fresh.samplesUrbanTerrain,urban);
 assert.equal(needsUrbanTileRefresh(fresh.elevationRevision,pipe.getElevationRevision(),fresh.samplesUrbanTerrain),false);
 console.log('Urban refresh fixture',key,'urban grid vertices',hits,'eligible',urban);
 old.geometry.dispose();fresh.geometry.dispose();
}
assert.equal(needsUrbanTileRefresh(1,2,true),true);
assert.equal(needsUrbanTileRefresh(2,2,true),false);
assert.equal(needsUrbanTileRefresh(1,2,false),false);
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
