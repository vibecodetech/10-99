/**
 * File: tests/micro-terrain-seating.ts — shared bed/stage and physical top seating.
 * L3 CPU integration; production mesh writer and collision registry, archived
 * Macal hydrology and DEM with controlled infrastructure strips, plus global
 * synthetic dry/wet samples. No surveyed infrastructure or GPU acceptance.
 * Depends on GeospatialPipeline, narcoElevationGrid, narcoHydrology, legacyTerrainSupport,
 * LocalTerrainFrame, microTerrainGeometry/Grid, WorldCollisionSystem, localWgs84Metric.
 * Consumer: scripts/validateGeometry.mjs. WGS84 degrees, provisional legacy metres.
 * Fixed fixtures, temporary meshes; assertion failures propagate; no permanent writes.
 * R234 verifies every immutable chart coordinate reaches the sampling callback.
 * R235 checks grade-controlled hidden vertices bypass unrelated seating. r235-audit.md.
 * Knowledge: unified-construction.md, geodesy-physics.md, R89 register, r234-audit.md. Candidate.
 * R237 integration and dependencies in artifacts/r237-audit.md and CHANGELOG.md.
 */
import {canalGradeSample} from '../src/planet/canalTerrainGrade.ts';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {narcoHydrology} from '../src/world/narcoHydrology.ts';
import {classifyLegacyTerrainSupport} from '../src/world/legacyTerrainSupport.ts';
import {LocalTerrainFrame} from '../src/planet/localTerrainFrame.ts';
import {createMicroTerrainGrid} from '../src/planet/microTerrainGrid.ts';
import {rebuildMicroTerrainGeometry} from '../src/planet/microTerrainGeometry.ts';
import {WorldCollisionSystem,type SurfaceStripCollider,type SurfaceDiskCollider} from '../src/planet/worldCollisionSystem.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {TerrainSample} from '../src/types.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const root='public/narco-world/regions/belize/';
const bytes=fs.readFileSync(root+'elevation_belize.bin');
const grid=parseNarcoElevationBinary('belize',bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
assert.ok(grid);narcoElevationGrid.setNationalGrid(grid);
const chunk=(JSON.parse(fs.readFileSync(root+'chunk_packs/pack_r7_c1.json','utf8')) as Record<string,NarcoChunkData>).bz_r72_c14;
const river=chunk.waterways.find(w=>w.id==='rw_206851171');assert.ok(river);
narcoHydrology.ingestChunk({...chunk,roads:[],buildings:[],waterways:[river]});
const [a,b]=river.coords,lat=(a[0]+b[0])/2,lon=(a[1]+b[1])/2;
const pipe=new GeospatialPipeline(),frame=new LocalTerrainFrame(lat,lon),g=createMicroTerrainGrid(true);
const center=(g.getAttribute('position').count-1)/2;
assert.equal(g.getAttribute('aMicroXZ').getX(center),0);assert.equal(g.getAttribute('aMicroXZ').getY(center),0);
const terrain=pipe.sampleTerrain(lat,lon,true),bed=terrain.elevationMeters,stage=terrain.waterSurfaceElevM!;
assert.ok(bed>0&&stage>bed&&!terrain.isLand);
const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const registry=new WorldCollisionSystem();
const strip:SurfaceStripCollider={lat1:lat-10/my,lon1:lon,lat2:lat+10/my,lon2:lon,halfWidthM:2,startElevM:bed-1,endElevM:bed-1,kind:'road',roadName:'controlled ground top',roadWidthM:4};
const publish=(strips:SurfaceStripCollider[],disks:SurfaceDiskCollider[]=[])=>registry.registerChunk({chunkId:'r89-seating-fixture',minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,strips,disks,barriers:[],buildings:[],culvertCount:0});
const support=(la:number,lo:number)=>registry.queryInfrastructureSupportElev(la,lo);
const result=(s:TerrainSample,cap:()=>number|null)=>{rebuildMicroTerrainGeometry(g,frame,()=>s,cap);return g.getAttribute('position').getY(center);};
// GPU buffers store Float32; compare the encoded centre height directly.
// Centre is the anchor (no curvature offset), not an arbitrary widened tolerance.
const near=(v:number,h:number)=>v===Math.fround(h);
// Actual archived wet bed, synthetic submerged road: old sign policy cuts the bed.
publish([strip]);rebuildMicroTerrainGeometry(g,frame,(la,lo)=>pipe.sampleTerrain(la,lo,true),support);
const wetMesh=g.getAttribute('position').getY(center);
// An explicit below-sea mapped dry bank must still be seated to its ground top.
const dry=classifyLegacyTerrainSupport(-.8,{kind:'drain',distM:0,halfWidthM:4,bedElevM:-2,waterSurfaceElevM:-1},false);
assert.equal(dry.kind,'terrain');
const sample=(h:number,isLand:boolean,waterSurfaceElevM?:number):TerrainSample=>({...terrain,elevationMeters:h,isLand,...(waterSurfaceElevM===undefined?{waterSurfaceElevM:undefined}:{waterSurfaceElevM})});
const dryMesh=result(sample(dry.elevM,true),()=>-1);
// Exact collider footprint vs historic seating-only expansion. Points outside
// width/radius or beyond finite endpoints must not be lowered by an absent top.
const stripOutside=support(lat,lon+2.25/mx),stripBeyond=support(lat+11/my,lon);
const stripPhysical=registry.querySpawnSurface(lat,lon+2.25/mx,bed);
publish([],[{centerLat:lat,centerLon:lon,outerRadiusM:2,innerRadiusM:0,elevM:bed-1,kind:'junction',name:'controlled disk'}]);
const diskOutside=support(lat,lon+2.2/mx),diskPhysical=registry.querySpawnSurface(lat,lon+2.2/mx,bed);
console.log(JSON.stringify({bed,stage,wetMesh,dryMesh,stripOutside,stripBeyond,diskOutside,stripPhysical:stripPhysical.hasCollider,diskPhysical:diskPhysical.hasCollider}));
assert.ok(near(wetMesh,bed),'Wet bed changed by ground top');assert.ok(near(dryMesh,-1.08),'Dry negative bank not seated');
assert.equal(stripOutside,null);assert.equal(stripBeyond,null);assert.equal(diskOutside,null);assert.equal(stripPhysical.hasCollider,false);assert.equal(diskPhysical.hasCollider,false);
let positives=5,negatives=0;
// Source-independent height offsets: preserve wet beds at every elevation;
// dry land seats downward only, never raises, and avoids unnecessary queries.
for(const offset of [-100,-1,0,100,1000]){
 let calls=0;
 assert.ok(near(result(sample(offset+.1,false,offset+1),()=>{calls++;return offset-1;}),offset+.1));assert.equal(calls,0);positives++;
 assert.ok(near(result(sample(offset+.1,true),()=>offset-.2),offset-.28));positives++;
 assert.ok(near(result(sample(offset+.1,true),()=>offset+2),offset+.1));positives++;
 assert.ok(near(result(sample(offset+.1,true),()=>null),offset+.1));positives++;
}
// Identical physical and seating footprints on analytic strips and disks.
publish([strip]);for(const [n,e] of [[0,0],[5,1.9],[10.15,0],[0,2.2],[11,0],[0,-2.2]]){
 const la=lat+n/my,lo=lon+e/mx,hit=registry.querySpawnSurface(la,lo,bed),top=support(la,lo);
 assert.equal(top,hit.hasCollider?hit.elevM:null);positives++;
}
publish([],[{centerLat:lat,centerLon:lon,outerRadiusM:3,innerRadiusM:1,elevM:bed-1,kind:'roundabout',name:'controlled ring'}]);
for(const e of [0,.8,1.2,2.8,3.2]){const lo=lon+e/mx,hit=registry.querySpawnSurface(lat,lo,bed);assert.equal(support(lat,lo),hit.hasCollider?hit.elevM:null);positives++;}
// Elevated decks and buried covers do not own terrain seating.
for(const s of [{...strip,kind:'bridge' as const},{...strip,kind:'overpass' as const},{...strip,kind:'culvert' as const},{...strip,isElevated:true}]){publish([s]);assert.equal(support(lat,lon),null);positives++;}
// Inconsistent explicit stage must reject without publishing a partial mesh.
const before=g.getAttribute('position').array.slice();
for(const s of [sample(1,true,2),sample(1,false,1),sample(1,false,0),sample(1,false,NaN),sample(1,false,Infinity)]){assert.throws(()=>result(s,()=>0));assert.deepEqual(g.getAttribute('position').array,before);negatives++;}
// Check the actual mesh writer forwards the exact grid chart at centre and edges.
let chartCalls=0;
const immutableChart=g.getAttribute('aMicroXZ');
rebuildMicroTerrainGeometry(g,frame,(_la,_lo,x,z)=>{
 assert.equal(x,immutableChart.getX(chartCalls));assert.equal(z,immutableChart.getY(chartCalls));
 chartCalls++;return sample(1,true);
});
assert.equal(chartCalls,immutableChart.count);
// Hidden grade-controlled vertices cannot be lowered by a seating callback.
let hiddenCalls=0;
rebuildMicroTerrainGeometry(g,frame,()=>canalGradeSample(sample(-2,false,0),1.42),()=>{hiddenCalls++;return -5;});
assert.equal(hiddenCalls,0);assert.ok(near(g.getAttribute('position').getY(center),1.42));
g.dispose();console.log(JSON.stringify({status:'PASS',positiveControls:positives,rejectionControls:negatives,actualMacalBed:bed,actualMacalStage:stage,wetMesh,dryMesh}));
