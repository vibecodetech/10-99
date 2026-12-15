/**
 * R229 verifies malformed mapped masks fail before terrain publication and retry.
 * KB artifacts/r229-admission-audit.md.
 * File: tests/scene-simulation-routing.ts — exclusive control routing and warmup parity.
 * CPU integration of actual advanceSceneSimulation, FixedStepClock, FloatingOrigin,
 * SceneDiagnostics, prewarmSceneTerrain with injected controller boundaries.
 * Dependencies: src/planet/{sceneSimulation,sceneDiagnostics,sceneTerrainWarmup}.ts,
 * src/character/fixedStepClock.ts, src/geodesy/{floatingOrigin,wgs84}.ts, three/assert/fs.
 * Consumer scripts/validateGeometry.mjs. Seconds, WGS84 degrees, ECEF/local metres.
 * Deterministic, no DOM/WebGL or actual vehicle/character physics; verifies routing,
 * camera/rig origin delta, raw frame telemetry, and title/local warmup order.
 * Knowledge gameplay.md, planetary-continuity.md, quality-register.md; CHANGELOG R94.
 * R97: assert terrain capacity and admission telemetry from actual SceneDiagnostics.
 * R228: warmup uses the same resident-water policy as frame presentation;
 * artifacts/r228-handoff-audit.md.
 */
import assert from 'node:assert/strict';
import {cameraTerrainMetrics} from '../src/world/cameraTerrainMetrics.ts';
import fs from 'node:fs';
import * as THREE from 'three';
import {advanceSceneSimulation,type SceneSimulationFrame} from '../src/planet/sceneSimulation.ts';
import {SceneDiagnostics} from '../src/planet/sceneDiagnostics.ts';
import {prewarmSceneTerrain} from '../src/planet/sceneTerrainWarmup.ts';
import {FixedStepClock} from '../src/character/fixedStepClock.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {geodeticToEcef} from '../src/geodesy/wgs84.ts';
import type {CharacterController} from '../src/character/characterController.ts';
const origin=new FloatingOrigin(10),clock=new FixedStepClock(),camera=new THREE.PerspectiveCamera();
const geo={latDeg:27,lonDeg:86,altMeters:5002},ecef=geodeticToEcef(geo.latDeg,geo.lonDeg,geo.altMeters);
const flightGeo={...geo,altMeters:5100},flightEcef=geodeticToEcef(flightGeo.latDeg,flightGeo.lonDeg,flightGeo.altMeters);
const calls:string[]=[];let flightActive=false,driving=false;
const rig={position:new THREE.Vector3()} as CharacterController['rig'];
const systems:Parameters<typeof advanceSceneSimulation>[0]={clock,origin,
 flight:{isActive:()=>flightActive,positionEcef:flightEcef,geodetic:flightGeo,update:(_dt,_o,_c,sample)=>{assert.deepEqual(sample(27,86),{elevationMeters:5000,isLand:true});calls.push('flight');}},
 truck:{isDriving:()=>driving,update:(_dt,enabled,o,c)=>{calls.push(`truck:${enabled}`);o.ecefToLocal(ecef,c.position);}},
 character:{positionEcef:ecef,geodetic:geo,rig,update:(_dt,_o,_c,updateCam)=>{assert.equal(updateCam,false);calls.push('step');},updateCamera:(_dt,o,c)=>{o.ecefToLocal(ecef,c.position);c.position.x+=1;calls.push('camera');},shiftLocalCamera:()=>{calls.push('shift');}},
 pipeline:{samplePhysicalTerrain:()=>({elevationMeters:5000,isLand:true})}};
const base:SceneSimulationFrame={rawDt:1/30,dt:1/30,camera,appMode:'playing',fullMapOpen:false,drawerOpen:false,xrActive:false,
 cameraEcef:{x:0,y:0,z:0},cameraGeo:{latDeg:0,lonDeg:0,altMeters:0},updateTitleCamera:()=>calls.push('title')};
const run=(changes:Partial<SceneSimulationFrame>,expected:string[])=>{advanceSceneSimulation(systems,{...base,...changes});assert.deepEqual(calls.splice(0),expected);};
// Normal controller advances exactly two fixed steps; origin shift preserves ECEF camera.
origin.setOrigin({x:ecef.x-100,y:ecef.y,z:ecef.z});
run({},['step','step','camera','shift']);assert.equal(base.cameraEcef.x,ecef.x+1);assert.equal(rig.position.length(),0);
run({appMode:'paused'},['camera']);run({fullMapOpen:true},['camera']);run({xrActive:true},['step','step']);assert.deepEqual(base.cameraGeo,geo);
flightActive=true;driving=true;run({appMode:'title'},['title']);run({},['flight']);assert.deepEqual(base.cameraGeo,flightGeo);
run({fullMapOpen:true},[]);assert.deepEqual(base.cameraEcef,flightEcef);
flightActive=false;run({},['truck:true']);run({appMode:'paused'},['truck:false']);run({drawerOpen:true},['truck:false']);run({fullMapOpen:true},['truck:false']);
// Diagnostics sample raw wall time independently of capped step integration.
const diag=new SceneDiagnostics();diag.observe(.1);diag.observe(.02);diag.observe(Infinity);diag.observe(NaN);
const snap=diag.snapshot({terrain:{getStats:()=>({activeTiles:1,cachedTiles:2,queuedBuilds:3,maxLodLevel:4,visibleTriangles:5,terrainBuildMs:6,terrainBuildCount:7,terrainCoverageFailures:0,terrainCacheCapacity:760,terrainAdmissionDenials:2,terrainBufferBytes:123,terrainBufferCapacityBytes:456,terrainPeakBufferBytes:234})},localEnv:{getNativeTerrainReviewStatus:()=> 'fixture',getChunkBufferStats:()=>({stagedBytes:0,residentBytes:64,retiredBytes:0,uniqueBytes:64,peakBytes:128,owners:1})},freeFlight:{isActive:()=>true,getTravelledMeters:()=>12},clock,origin,location:null});
assert.equal(snap.terrainCacheCapacity,760);assert.equal(snap.terrainAdmissionDenials,2);assert.equal(snap.terrainBufferBytes,123);assert.equal(snap.terrainBufferCapacityBytes,456);assert.equal(snap.terrainPeakBufferBytes,234);
assert.equal(snap.chunkBufferStats?.uniqueBytes,64);assert.equal(snap.chunkBufferStats?.peakBytes,128);
assert.equal(snap.frameMs,20);assert.equal(snap.maxFrameMs,100);assert.equal(snap.flightDistanceM,12);assert.equal(snap.simulationSeconds,4/60);
// Entry/teleport prewarming preserves local cutout and the distinct height references.
const cutout:{center:THREE.Vector3;radius:number;up:THREE.Vector3;anchor:{latDeg:number;lonDeg:number};channelMask?:{texture:THREE.Texture;east:THREE.Vector3;south:THREE.Vector3;spanM:number}}={center:new THREE.Vector3(1,2,3),radius:289.2,up:new THREE.Vector3(0,0,1),anchor:{latDeg:17.5,lonDeg:-88.2}};let expectLocal=true;let expectMapped=true;
const warm:Parameters<typeof prewarmSceneTerrain>[0]={origin,pipeline:{samplePhysicalTerrain:()=>{calls.push('sample');return {elevationMeters:5000,isLand:true};}},
 localEnv:{update:(f,o,c,demand)=>{assert.equal(f,geo);assert.equal(c,geo);assert.equal(o,origin);assert.deepEqual(demand,{reviewPatch:false,requirePhysicalSupport:true});calls.push('hydrate');return cameraTerrainMetrics(5002,{elevationMeters:5000,isLand:true});},getCutoutState:()=>{calls.push('cutout');return cutout;}},
 terrain:{syncRenderState:(_sun,_t,heights,center,radius,_urban,up)=>{assert.deepEqual(heights,{absoluteAltitudeM:5002,altitudeAglM:2});assert.equal(center,expectLocal?cutout.center:null);assert.equal(radius,expectLocal?cutout.radius:0);assert.equal(up,expectLocal?cutout.up:undefined);assert.equal(_urban,expectMapped);calls.push('render');},prewarmAround:(e,c,o)=>{assert.equal(e,ecef);assert.equal(c,camera);assert.equal(o,origin);calls.push('warm');}}};
prewarmSceneTerrain(warm,camera,geo,ecef,new THREE.Vector3(),0,true,true);assert.deepEqual(calls.splice(0),['hydrate','cutout','render','warm']);
// Warmup uses the same complete admission before suppressing coarse terrain.
const badTexture=new THREE.Texture();
try{
 cutout.channelMask={texture:badTexture,east:new THREE.Vector3(1,0,0),south:new THREE.Vector3(0,1,0),spanM:0};
 assert.throws(()=>prewarmSceneTerrain(warm,camera,geo,ecef,new THREE.Vector3(),0,true,true),/Invalid mapped ocean channel mask/);
 assert.deepEqual(calls.splice(0),['hydrate','cutout'],'Rejected warmup published terrain state');
}finally{delete cutout.channelMask;badTexture.dispose();}
// Capacity overflow must be rejected before changing the shared cutout as well.
const validRadius=cutout.radius;
try{
 cutout.radius=58_000;
 assert.throws(()=>prewarmSceneTerrain(warm,camera,geo,ecef,new THREE.Vector3(),0,true,true),/Mapped ocean patch exceeds local disc capacity/);
 assert.deepEqual(calls.splice(0),['hydrate','cutout']);
}finally{cutout.radius=validRadius;}

prewarmSceneTerrain(warm,camera,geo,ecef,new THREE.Vector3(),0,true,true);assert.deepEqual(calls.splice(0),['hydrate','cutout','render','warm']);
expectLocal=false;expectMapped=false;prewarmSceneTerrain(warm,camera,geo,ecef,new THREE.Vector3(),0,false,false);assert.deepEqual(calls.splice(0),['sample','render','warm']);assert.equal(camera.near,.22);
const source=fs.readFileSync('src/planet/earthSceneScript.ts','utf8');const frame=source.slice(source.indexOf('  update(): void {'),source.indexOf('  private pushLiveHudSnapshot'));
assert.equal((frame.match(/advanceSceneSimulation\(/g)??[]).length,1);assert.ok(frame.indexOf('advanceSceneSimulation(')<frame.indexOf('this.worldPresentation.update('));
console.log('Scene simulation routing PASS: 11 owner/pause/map/XR cases, ECEF rebase, raw diagnostic time, two entry warmup sequences and real scene wiring');
