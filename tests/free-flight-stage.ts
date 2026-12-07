/**
 * File: tests/free-flight-stage.ts — stage-relative camera and presentation regression.
 * L3 CPU integration; controls actual free-flight input, camera, HUD projection,
 * atmosphere and archived physical sampler. No GPU, survey or browser acceptance.
 * Depends on dev/freeFlightController.ts, world/cameraTerrainMetrics.ts,
 * planet/sceneFlightTelemetry.ts, planet/atmosphereSystem.ts, planet/oceanSystem.ts,
 * planet/sceneCameraNear.ts, geospatialPipeline.ts,
 * floatingOrigin.ts, wgs84.ts, narcoHydrology.ts, narcoElevationGrid.ts, types.ts.
 * Consumer: scripts/validateGeometry.mjs. Legacy positive-up metres, ECEF metres,
 * degrees, seconds. Owns temporary fixtures, restores globals and disposes meshes.
 * Deterministic assertions propagate; R93 register, gameplay.md, geodesy-physics.md,
 * planetary-continuity.md and CHANGELOG.md. Candidate CPU evidence.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {FreeFlightController} from '../src/dev/freeFlightController.ts';
import {cameraTerrainMetrics} from '../src/world/cameraTerrainMetrics.ts';
import {buildFlightTelemetry,getTerrainSurfacePoint,sampleCameraTerrainMetrics} from '../src/planet/sceneFlightTelemetry.ts';
import {AtmosphereSystem} from '../src/planet/atmosphereSystem.ts';
import {OceanSystem} from '../src/planet/oceanSystem.ts';
import {syncCameraNear} from '../src/planet/sceneCameraNear.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {geodeticToEcef,getGeodeticNormal} from '../src/geodesy/wgs84.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {narcoHydrology} from '../src/world/narcoHydrology.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
import type {TerrainSample,PlayerTelemetry} from '../src/types.ts';
const sample=(elevationMeters:number,isLand:boolean,waterSurfaceElevM?:number):TerrainSample=>({elevationMeters,isLand,waterSurfaceElevM,landMask:1,biome:'urban_coastal',colorR:.2,colorG:.3,colorB:.4,temperatureC:0,moisture:0,vegetationDensity:0,provenance:'procedural-detail'});
class FakeElement extends EventTarget{constructor(readonly tagName:string){super();}}
const canvas=new FakeElement('CANVAS'),win=new EventTarget();
const old=Object.fromEntries(['window','document','HTMLElement'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
const flight=new FreeFlightController(),origin=new FloatingOrigin(),camera=new THREE.PerspectiveCamera(62),atmosphere=new AtmosphereSystem(false),scene=new THREE.Scene(),ocean=new OceanSystem();
const records:unknown[]=[];let detach:(()=>void)|undefined;
const near=(a:number,b:number,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<tolerance,`${a} != ${b}`);
try{
 // Exercise real listeners, descent and floating-origin projection across hemispheres.
 for(const [key,value] of Object.entries({window:win,document:{pointerLockElement:null},HTMLElement:FakeElement}))Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 detach=flight.bindInputEvents(canvas as unknown as HTMLElement);flight.setActive(true);flight.setAutoAltitudeSpeed(false);flight.setBaseSpeed(1);
 win.dispatchEvent(Object.assign(new Event('keydown'),{code:'KeyQ'}));
 const pipe=new GeospatialPipeline();
 for(const [index,stage] of [-100,-3,0,100,1000].entries()){
  const lat=-80+index*40,lon=-170+index*80;
  for(const wet of [false,true]){
   const bed=stage-3,s=sample(bed,!wet,wet?stage:undefined),margin=wet?2:2.2;
   flight.teleportTo(lat,lon,bed+margin+.1,0);origin.setOrigin(flight.positionEcef);
   flight.update(1,origin,camera,()=>s);near(flight.geodetic.altMeters,bed+margin);near(flight.getTravelledMeters(),.1);near(flight.getActualSpeed(),.1);
   const e=origin.localToEcef(camera.position);near(Math.hypot(e.x-flight.positionEcef.x,e.y-flight.positionEcef.y,e.z-flight.positionEcef.z),0);
   const geo={...flight.geodetic};pipe.sampleTerrain=()=>s;pipe.samplePhysicalTerrain=()=>s;
   const player:PlayerTelemetry={geodetic:geo,terrainElevationMeters:bed,altitudeAglMeters:margin,speedMetersPerSec:0,locomotion:'idle',perspective:'first-person',biome:s.biome,headingDeg:0,isSubmerged:false,provenance:s.provenance};
   const hud=buildFlightTelemetry(pipe,geo,player,flight.getActualSpeed(),0),medium=sampleCameraTerrainMetrics(pipe,geo);
   assert.equal(hud.isSubmerged,wet);near(hud.altitudeAglMeters,margin);near(getTerrainSurfacePoint(pipe,geo).altMeters,wet?stage:bed);
   atmosphere.update(0,0,flight.positionEcef,getGeodeticNormal(lat,lon),origin,geo.altMeters,scene,medium);
   const fog=atmosphere.getFogDensity();if(wet)near(fog,.022);else assert.ok(fog<.001);
   // Actual ocean uniform and adaptive projection share the camera classification.
   ocean.update(0,geo,origin,new THREE.Vector3(0,0,1),geo.altMeters,medium.isSubmerged);
   const oceanMesh=ocean.children[0] as THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>;
   assert.equal(oceanMesh.material.uniforms.uIsUnderwater.value,wet?1:0);
   camera.near=5;syncCameraNear(camera,medium.nearestSurfaceClearanceM);near(camera.near,.22);

   // Rebase independently; the clamped altitude and camera ECEF position must not jump.
   origin.setOrigin(geodeticToEcef(lat,lon,bed+20));flight.update(0,origin,camera,()=>s);near(flight.geodetic.altMeters,geo.altMeters);
   const after=origin.localToEcef(camera.position);near(Math.hypot(after.x-e.x,after.y-e.y,after.z-e.z),0);
   records.push({lat,lon,bed,stage:wet?stage:null,altitude:geo.altMeters,agl:hud.altitudeAglMeters,submerged:hud.isSubmerged,fog,oceanUnderwater:oceanMesh.material.uniforms.uIsUnderwater.value,nearM:camera.near});
  }
 }
 // Invalid destination samples and rejected inputs must not move the camera.
 const before={geo:{...flight.geodetic},ecef:{...flight.positionEcef},travel:flight.getTravelledMeters()};
 for(const bad of [sample(NaN,true),sample(3,false),sample(1,false,1),sample(1,true,2)])assert.throws(()=>flight.update(1,origin,camera,()=>bad),RangeError);
 assert.throws(()=>flight.update(1,origin,camera,()=>{throw Error('source unavailable');}),/source unavailable/);
 assert.throws(()=>flight.update(NaN,origin,camera,()=>sample(1,true)),RangeError);
 assert.throws(()=>flight.setBaseSpeed(NaN),RangeError);assert.throws(()=>flight.teleportTo(0,0,NaN),RangeError);
 assert.deepEqual(flight.geodetic,before.geo);assert.deepEqual(flight.positionEcef,before.ecef);assert.equal(flight.getTravelledMeters(),before.travel);
 // Exact stage boundary and below-bed position are not water volume.
 assert.equal(cameraTerrainMetrics(112.44,sample(109,false,112.44)).isSubmerged,false);
 assert.equal(cameraTerrainMetrics(108.9,sample(109,false,112.44)).isSubmerged,false);
 assert.equal(cameraTerrainMetrics(110,sample(109,false,112.44)).isSubmerged,true);
 // Compare lightweight physical queries to full terrain presentation against
 // the archived national DEM and actual Macal River geometry, not fake coordinates.
 const base='public/narco-world/regions/belize/',bytes=fs.readFileSync(base+'elevation_belize.bin');
 const grid=parseNarcoElevationBinary('belize',bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));assert.ok(grid);narcoElevationGrid.setNationalGrid(grid);
 const chunk=(JSON.parse(fs.readFileSync(base+'chunk_packs/pack_r7_c1.json','utf8')) as Record<string,NarcoChunkData>).bz_r72_c14;
 const river=chunk.waterways.find(w=>w.id==='rw_206851171');assert.ok(river);narcoHydrology.ingestChunk({...chunk,roads:[],buildings:[],waterways:[river]});
 const [a,b]=river.coords,lat=(a[0]+b[0])/2,lon=(a[1]+b[1])/2,real=new GeospatialPipeline();let wetCount=0,dryCount=0;
 for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
  const la=lat+i*.00005,lo=lon+j*.00005,full=real.sampleTerrain(la,lo,true),physical=real.samplePhysicalTerrain(la,lo);
  assert.equal(physical.elevationMeters,full.elevationMeters);assert.equal(physical.isLand,full.isLand);assert.equal(physical.waterSurfaceElevM,full.waterSurfaceElevM);
  if(full.isLand)dryCount++;else wetCount++;
 }
 const center=real.samplePhysicalTerrain(lat,lon);assert.ok(center.elevationMeters>0&&center.waterSurfaceElevM!==undefined&&!center.isLand);
 const altitude=(center.elevationMeters+center.waterSurfaceElevM)/2,metric=cameraTerrainMetrics(altitude,center);assert.equal(metric.isSubmerged,true);
 atmosphere.update(0,0,geodeticToEcef(lat,lon,altitude),getGeodeticNormal(lat,lon),origin,altitude,scene,metric);near(atmosphere.getFogDensity(),.022);
 console.log(JSON.stringify({status:'PASS',controlled:records,negativeControls:8,archive:{samples:121,wetCount,dryCount,lat,lon,bed:center.elevationMeters,stage:center.waterSurfaceElevM,altitude,fog:atmosphere.getFogDensity()}}));
}finally{
 detach?.();atmosphere.dispose();ocean.dispose();
 for(const [key,descriptor] of Object.entries(old)){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);}
}
