/**
 * File: tests/terrain-stage-eligibility.ts — native presentation and support regression.
 * L3 CPU integration: actual terrain tile builder, character spawn/controller,
 * truck fit/exit and registry; synthetic datum-offset and archived Macal samples.
 * Depends on terrainTile.ts, characterSpawnLocation.ts, characterController.ts,
 * dumpTruckWorld.ts, worldCollisionSystem.ts, geospatialPipeline.ts, WGS84,
 * narcoElevationGrid.ts, narcoHydrology.ts, types.ts and node assert/fs.
 * Consumer: scripts/validateGeometry.mjs. Legacy metres, WGS84 degrees, ECEF metres.
 * Owns transient meshes/fixtures; no persistent source changes, GPU or survey claim.
 * Deterministic controls; assertion failures propagate. R90 register, planetary-continuity.md,
 * geodesy-physics.md, dump-truck.md, CHANGELOG.md. Candidate.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildTerrainTile,TILE_GRID_SEGMENTS,type TerrainTileKey} from '../src/planet/terrainTile.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {resolveCharacterSpawnLocation} from '../src/character/characterSpawnLocation.ts';
import {terrainWaterStage,isSubmergedSupport} from '../src/world/legacyTerrainSupport.ts';
import {CharacterController} from '../src/character/characterController.ts';
import {TruckWorld,offsetTruck} from '../src/vehicle/dumpTruckWorld.ts';
import {WorldCollisionSystem} from '../src/planet/worldCollisionSystem.ts';
import {geodeticToEcef,geodesicDistanceMeters} from '../src/geodesy/wgs84.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {narcoHydrology} from '../src/world/narcoHydrology.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
import type {TerrainSample} from '../src/types.ts';
const makeSample=(elevationMeters:number,isLand:boolean,waterSurfaceElevM?:number):TerrainSample=>({elevationMeters,isLand,waterSurfaceElevM,landMask:1,biome:isLand?'urban_coastal':'continental_shelf',colorR:.2,colorG:.3,colorB:.4,temperatureC:0,moisture:0,vegetationDensity:0,provenance:'procedural-detail'});
const pipe=new GeospatialPipeline(),mid=(TILE_GRID_SEGMENTS+1)**2/2-.5;
// Independent center coordinate: face +X, level 0 is 0N 0E. For all tiles
// use the emitted center unit vector to independently verify geodetic heights.
function tileSample(s:TerrainSample,key:TerrainTileKey){
 pipe.sampleTerrain=()=>s;const tile=buildTerrainTile(key,pipe,false);
 const p=tile.geometry.getAttribute('position'),d=tile.geometry.getAttribute('aUnitDir'),l=tile.geometry.getAttribute('aSeaLift');
 const nx=d.getX(mid),ny=d.getY(mid),nz=d.getZ(mid),lat=Math.asin(nz)*180/Math.PI,lon=Math.atan2(ny,nx)*180/Math.PI;
 // Center ECEF is exact; the stored normal has Float32 precision, so use
 // the full precision center normal for independent geodetic reconstruction.
 const n=tile.centerNormal,la=Math.asin(n.z)*180/Math.PI,lo=Math.atan2(n.y,n.x)*180/Math.PI;
 const zero=geodeticToEcef(la,lo,0);
 const h=(tile.centerEcef.x+p.getX(mid)-zero.x)*n.x+(tile.centerEcef.y+p.getY(mid)-zero.y)*n.y+(tile.centerEcef.z+p.getZ(mid)-zero.z)*n.z;
 const lift=l.getX(mid)*n.x+l.getY(mid)*n.y+l.getZ(mid)*n.z;
 // The bounding sphere must enclose both original and fully lifted vertices.
 const bound=tile.boundingRadiusMeters;let maxDistance=0;
 for(let i=0;i<p.count;i++)maxDistance=Math.max(maxDistance,Math.hypot(p.getX(i),p.getY(i),p.getZ(i)),Math.hypot(p.getX(i)+l.getX(i),p.getY(i)+l.getY(i),p.getZ(i)+l.getZ(i)));
 assert.ok(Number.isFinite(lat+lon));tile.geometry.dispose();return {h,lift,bound,maxDistance};
}
const coarse={face:0,level:0,x:0,y:0},detail={face:0,level:10,x:512,y:512};
const lowDry=makeSample(-3,true),highWet=makeSample(109,false,112.44);
const dryCoarse=tileSample(lowDry,coarse),dryDetail=tileSample(lowDry,detail),wetCoarse=tileSample(highWet,coarse),wetDetail=tileSample(highWet,detail);
const geo={latDeg:25,lonDeg:25,altMeters:-3};
// A dry position must not relocate merely because a neighboring point is higher.
pipe.sampleTerrain=(lat,lon)=>geodesicDistanceMeters(geo,{latDeg:lat,lonDeg:lon})<.1?lowDry:makeSample(2,true);
const spawn=resolveCharacterSpawnLocation(geo.latDeg,geo.lonDeg,pipe);
// Actual controller's final altitude clamp, independent of ring selection.
pipe.sampleTerrain=()=>lowDry;pipe.sampleElevation=()=>-3;
const player=new CharacterController(pipe);player.spawnAt(geo.latDeg,geo.lonDeg);const spawnAlt=player.geodetic.altMeters;player.dispose();
// Real registry, a dry near-zero road (not a submerged bed) must remain drivable.
const roadGeo={...geo,altMeters:.01},a=offsetTruck(roadGeo,0,0,-20),b=offsetTruck(roadGeo,0,0,20),registry=new WorldCollisionSystem();
registry.registerChunk({chunkId:'r90-low-road',minLat:a.latDeg-.001,maxLat:b.latDeg+.001,minLon:geo.lonDeg-.001,maxLon:geo.lonDeg+.001,strips:[{lat1:a.latDeg,lon1:a.lonDeg,lat2:b.latDeg,lon2:b.lonDeg,halfWidthM:5,startElevM:.01,endElevM:.01,kind:'road',roadName:'controlled low road',roadWidthM:10}],disks:[],barriers:[],buildings:[],culvertCount:0});
pipe.sampleElevation=()=>.01;const truck=new TruckWorld(registry,pipe),pose={geo:roadGeo,heading:0,pitch:0,roll:0};
const fit=truck.fit(roadGeo,0,true),exit=truck.exit(pose);
console.log(JSON.stringify({dryCoarse,dryDetail,wetCoarse,wetDetail,spawnDistance:geodesicDistanceMeters(geo,spawn),spawnAlt,truckFit:!!fit,truckExit:!!exit}));
assert.ok(Math.abs(dryCoarse.h+3)<1e-6);assert.equal(dryDetail.lift,0);
assert.ok(Math.abs(wetCoarse.h-112.44)<1e-6);assert.ok(Math.abs(wetDetail.lift-3.44)<1e-5);
assert.equal(spawn.latDeg,geo.latDeg);assert.equal(spawn.lonDeg,geo.lonDeg);assert.equal(spawnAlt,-3);assert.ok(fit&&exit);

// Verify the same policy at negative, zero and positive local stages, and
// explicit malformed input rejection; no water inferred for dry terrain.
let positiveControls=8,rejectionControls=0;
for(const base of [-100,-3,0,100,1000]){
 const wet=makeSample(base-3,false,base),dry=makeSample(base-3,true);
 for(const key of [coarse,detail]){
  const d=tileSample(dry,key),w=tileSample(wet,key);
  assert.ok(Math.abs(d.h-(base-3))<1e-6);assert.equal(d.lift,0);
  assert.ok(Math.abs(w.h-(key.level<7?base:base-3))<1e-6);
  assert.ok(Math.abs(w.lift-(key.level<7?0:3))<1e-5);
  assert.ok(d.maxDistance<=d.bound&&w.maxDistance<=w.bound);positiveControls+=5;
 }
 // Both the initial support and the building-escape search must admit dry
 // land even when below zero. Actual wet support still requires clearance.
 pipe.sampleTerrain=()=>dry;
 const direct=resolveCharacterSpawnLocation(geo.latDeg,geo.lonDeg,pipe);
 assert.equal(direct.surfaceElev,base-3);assert.equal(direct.latDeg,geo.latDeg);positiveControls++;
 pipe.sampleTerrain=(lat,lon)=>geodesicDistanceMeters(geo,{latDeg:lat,lonDeg:lon})<.1?wet:dry;
 const ring=resolveCharacterSpawnLocation(geo.latDeg,geo.lonDeg,pipe);
 assert.ok(Math.abs(geodesicDistanceMeters(geo,ring)-6)<.00001);assert.equal(ring.surfaceElev,base-3);positiveControls++;
 // A physical deck above local stage is eligible even if its altitude is negative.
 pipe.sampleTerrain=()=>wet;
 const hit={elevM:base+.3,surfaceKind:'bridge' as const,waterSurfaceElevM:base,visibleElevM:null,colliderElevM:base+.3,deltaM:null,roadName:null,roadWidthM:null,hasCollider:true};
 const bridge=resolveCharacterSpawnLocation(geo.latDeg,geo.lonDeg,pipe,{querySpawnSurface:()=>hit,isPointInsideBuilding:()=>false});
 assert.equal(bridge.latDeg,geo.latDeg);assert.equal(bridge.surfaceElev,base+.3);positiveControls++;
}
for(const bad of [makeSample(NaN,true),makeSample(1,false),makeSample(1,true,2),makeSample(1,false,1),makeSample(1,false,0),makeSample(1,false,Infinity),makeSample(-1,false,null as unknown as number)]){
 assert.throws(()=>terrainWaterStage(bad),RangeError);assert.throws(()=>tileSample(bad,coarse),RangeError);rejectionControls+=2;
}
assert.throws(()=>resolveCharacterSpawnLocation(geo.latDeg,geo.lonDeg,pipe,undefined,NaN),RangeError);rejectionControls++;
for(const bad of [{...registry.querySpawnSurface(geo.latDeg,geo.lonDeg,.01),elevM:NaN},{...registry.querySpawnSurface(geo.latDeg,geo.lonDeg,.01),waterSurfaceElevM:Infinity}]){assert.throws(()=>isSubmergedSupport(bad),RangeError);rejectionControls++;}
// Actual archived DEM and river, not the flat synthetic source above. Inspect
// independently projected coordinates for every sampled vertex on four tiles.
const base='public/narco-world/regions/belize/',bytes=fs.readFileSync(base+'elevation_belize.bin');
const grid=parseNarcoElevationBinary('belize',bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));assert.ok(grid);narcoElevationGrid.setNationalGrid(grid);
const chunk=(JSON.parse(fs.readFileSync(base+'chunk_packs/pack_r7_c1.json','utf8')) as Record<string,NarcoChunkData>).bz_r72_c14;
const river=chunk.waterways.find(w=>w.id==='rw_206851171');assert.ok(river);narcoHydrology.ingestChunk({...chunk,roads:[],buildings:[],waterways:[river]});
const [ra,rb]=river.coords,rlat=(ra[0]+rb[0])/2,rlon=(ra[1]+rb[1])/2;
const real=new GeospatialPipeline(),sourceSample=real.sampleTerrain.bind(real);
const center=sourceSample(rlat,rlon,true);assert.ok(center.elevationMeters>0&&center.waterSurfaceElevM!==undefined&&!center.isLand);
let actualVertices=0,actualWet=0,actualPositiveWet=0,maxBedError=0,maxStageError=0;
for(const level of [6,10,12,13]){
 const rad=Math.PI/180,span=2/(1<<level),u=Math.atan(-Math.cos(rlon*rad)/Math.sin(rlon*rad))/(Math.PI/4),v=Math.atan(-Math.tan(rlat*rad)/Math.sin(rlon*rad))/(Math.PI/4);
 const key={face:3,level,x:Math.floor((u+1)/span),y:Math.floor((v+1)/span)};
 const records:{lat:number;lon:number;s:TerrainSample}[]=[];
 real.sampleTerrain=(lat,lon,detail)=>{const s=sourceSample(lat,lon,detail);records.push({lat,lon,s});return s;};
 const tile=buildTerrainTile(key,real,false),p=tile.geometry.getAttribute('position'),lift=tile.geometry.getAttribute('aSeaLift');
 assert.equal(records.length,(TILE_GRID_SEGMENTS+1)**2+1);
 for(let i=0;i<records.length-1;i++){
  const {lat,lon,s}=records[i+1],stage=s.waterSurfaceElevM;
  assert.equal(s.isLand,stage===undefined);
  const expectedBed=geodeticToEcef(lat,lon,level<7&&stage!==undefined?stage:s.elevationMeters);
  const expectedStage=geodeticToEcef(lat,lon,stage??s.elevationMeters);
  const x=tile.centerEcef.x+p.getX(i),y=tile.centerEcef.y+p.getY(i),z=tile.centerEcef.z+p.getZ(i);
  const bedError=Math.hypot(x-expectedBed.x,y-expectedBed.y,z-expectedBed.z);
  const stageError=Math.hypot(x+lift.getX(i)-expectedStage.x,y+lift.getY(i)-expectedStage.y,z+lift.getZ(i)-expectedStage.z);
  // Float32 tile-local storage scales its quantization bound with tile size.
  const tolerance=tile.boundingRadiusMeters*2**-22+1e-6;
  assert.ok(bedError<=tolerance&&stageError<=tolerance);
  if(stage===undefined)assert.equal(Math.hypot(lift.getX(i),lift.getY(i),lift.getZ(i)),0);
  else{actualWet++;if(s.elevationMeters>0)actualPositiveWet++;}
  maxBedError=Math.max(maxBedError,bedError);maxStageError=Math.max(maxStageError,stageError);actualVertices++;
 }
 tile.geometry.dispose();
}
assert.ok(actualPositiveWet>0);
// Negative-height mapped drain fixture: preserve raw bed, then prove that a
// registered deck above the local stage can support all six wheels below zero.
narcoHydrology.ingestChunk({...chunk,roads:[],buildings:[],waterways:[{id:'r90-controlled-drain',kind:'drain',name:'Controlled drain',width:20,widthEvidence:{source:'local_corridor_estimate',value:'20 m controlled fixture'},coords:[[a.latDeg,a.lonDeg],[b.latDeg,b.lonDeg]]}]});
const drain=narcoHydrology.querySurfaceWaterway(geo.latDeg,geo.lonDeg);assert.ok(drain&&drain.kind==='drain');
pipe.sampleElevation=()=>-.5;
for(const height of [-.3,-.1]){
 const pack=registry.getActiveBundles().find(b=>b.chunkId==='r90-low-road');assert.ok(pack);
 registry.registerChunk({...pack,strips:pack.strips.map(strip=>({...strip,startElevM:height,endElevM:height}))});
 const g={...geo,altMeters:height},p={geo:g,heading:0,pitch:0,roll:0};
 const h=truck.surface(g,height);assert.equal(h.waterSurfaceElevM,-.18);
 const f=truck.fit(g,0,true);const e=truck.exit(p);console.log(JSON.stringify({height,drain,h,fit:!!f,exit:!!e,reason:truck.getLastFitFailure()}));assert.equal(!!f,height>-.18);assert.equal(!!e,height>-.18);positiveControls+=3;
}
// Explicit underwater spawn retains its exact requested altitude. Teleporting
// from it onto dry negative terrain must reset the eye-state immediately.
pipe.sampleTerrain=()=>makeSample(100,false,110);pipe.sampleElevation=()=>100;
const swimmer=new CharacterController(pipe);swimmer.spawnAt(geo.latDeg,geo.lonDeg,102);
assert.equal(swimmer.geodetic.altMeters,102);assert.equal(swimmer.getTelemetry().isSubmerged,true);
pipe.sampleTerrain=()=>lowDry;pipe.sampleElevation=()=>-3;swimmer.spawnAt(geo.latDeg,geo.lonDeg);
assert.equal(swimmer.geodetic.altMeters,-3);assert.equal(swimmer.getTelemetry().isSubmerged,false);swimmer.dispose();positiveControls+=4;
console.log(JSON.stringify({status:'PASS',positiveControls,rejectionControls,actualVertices,actualWet,actualPositiveWet,maxBedError,maxStageError,archivedCenterBed:center.elevationMeters,archivedCenterStage:center.waterSurfaceElevM}));
