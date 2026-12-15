/**
 * R229 verifies malformed mapped masks fail before terrain publication and retry.
 * KB artifacts/r229-admission-audit.md.
 * File: tests/scene-world-presentation.ts — per-frame hydration/medium/cutout wiring.
 * L3 CPU integration of actual SceneWorldPresentation and perspective camera with
 * instrumented subsystem boundaries; no WebGL, real player physics or source mutation.
 * Depends on sceneWorldPresentation.ts, floatingOrigin.ts, wgs84.ts, types.ts, three,
 * node assert/fs. Consumer: scripts/validateGeometry.mjs. Legacy metres, seconds, ECEF.
 * R94 camera geodetic contract and explicit AGL render/vehicle admission.
 * Each frame changes sample availability during hydration and checks order/identity;
 * deterministic assertions propagate. R93 register, planetary-continuity.md, CHANGELOG.
 * R96 asserts the actual patch up-vector contract. R178 exercises near-plane
 * mode handoff and high-airborne demand without changing parked actor ownership.
 * Knowledge artifacts/r178-orbit-audit.md. R228 checks resident water ownership
 * across camera/patch boundaries, see artifacts/r228-handoff-audit.md. Status: candidate.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {SceneWorldPresentation} from '../src/planet/sceneWorldPresentation.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {geodeticToEcef} from '../src/geodesy/wgs84.ts';
import type {GeodeticCoord,PlayerTelemetry} from '../src/types.ts';
import {cameraTerrainMetrics} from '../src/world/cameraTerrainMetrics.ts';
const playerGeo={latDeg:17.4958,lonDeg:-88.1862,altMeters:1},cameraGeo={...playerGeo,altMeters:111};
const telemetry:PlayerTelemetry={geodetic:playerGeo,terrainElevationMeters:1,altitudeAglMeters:0,speedMetersPerSec:3,locomotion:'idle',perspective:'third-person',biome:'urban_coastal',headingDeg:0,isSubmerged:false,provenance:'procedural-detail'};
const origin=new FloatingOrigin(),camera=new THREE.PerspectiveCamera(),scene=new THREE.Scene(),calls:string[]=[];
const cutout:{center:THREE.Vector3;radius:number;up:THREE.Vector3;anchor:{latDeg:number;lonDeg:number};channelMask?:{texture:THREE.Texture;east:THREE.Vector3;south:THREE.Vector3;spanM:number}}={center:new THREE.Vector3(1,2,3),radius:30,up:new THREE.Vector3(0,0,1),anchor:{latDeg:17.4958,lonDeg:-88.1862}};let expectedMapped=true;let hydrated=false,wet=true,expectedFocus:GeodeticCoord=cameraGeo,expectedDemand=true,expectedActor=false,expectedVisible=false,expectedSpeed=2,expectedTruck=true,clearance=2;
const presenter=new SceneWorldPresentation({origin,getTelemetry:()=>telemetry,
 localEnv:{update:(focus,o,alt,demand)=>{assert.deepEqual(focus,expectedFocus);assert.equal(o,origin);assert.equal(alt,cameraGeo);assert.deepEqual(demand,{reviewPatch:expectedDemand,requirePhysicalSupport:expectedActor});hydrated=true;calls.push('hydrate');calls.push('sample');return cameraTerrainMetrics(cameraGeo.altMeters,{elevationMeters:109,isLand:!wet,...(wet?{waterSurfaceElevM:113}:{})});},getCutoutState:()=>{calls.push('cutout');return cutout;}},
 atmosphere:{sunDirection:new THREE.Vector3(0,0,1),horizonColor:new THREE.Color(),zenithColor:new THREE.Color(),getFogDensity:()=>.022,
  update:(_dt,_t,_ecef,_normal,_origin,alt,_scene,medium)=>{assert.equal(alt,cameraGeo.altMeters);assert.equal(medium.isSubmerged,wet);if(clearance===2)assert.equal(camera.near,.22);calls.push('atmosphere');}},
 terrain:{syncRenderState:(_sun,_t,height,center,radius,urban,up)=>{assert.deepEqual(height,{absoluteAltitudeM:cameraGeo.altMeters,altitudeAglM:clearance});assert.equal(center,cutout.center);assert.equal(radius,30);assert.equal(urban,expectedMapped);assert.equal(up,cutout.up);calls.push('terrain-state');},updateStreaming:()=>{calls.push('terrain-stream');}},
 ocean:{update:(_t,_geo,_origin,_sun,_alt,submerged,_fog,_sky,_density,patch)=>{assert.equal(submerged,wet);assert.equal(patch,expectedMapped?cutout:undefined);calls.push('ocean');}},
 truck:{sync:(_origin,visible)=>{assert.equal(visible,expectedTruck);calls.push('truck-sync');},showHud:visible=>{assert.equal(visible,expectedVisible);calls.push('truck-hud');}},
 measurer:{update:()=>{calls.push('measure');}},audio:{update:(_t,_alt,speed,submerged)=>{assert.equal(speed,expectedSpeed);assert.equal(submerged,wet);calls.push('audio');}}
});
const base={dt:1/60,elapsedSec:1,camera,scene,cameraGeo,cameraEcef:geodeticToEcef(cameraGeo.latDeg,cameraGeo.lonDeg,cameraGeo.altMeters),appMode:'playing' as const,inFreeFlight:true,flightSpeedMps:8,fullMapOpen:false,drawerOpen:false};
const sequence=['hydrate','sample','atmosphere','truck-sync','truck-hud','cutout','terrain-state','terrain-stream','ocean','measure','audio'];
// The second frame must rehydrate and reclassify, not retain the previous water flag.
for(const flight of [true,false]){
 hydrated=false;wet=flight;expectedFocus=flight?cameraGeo:playerGeo;expectedActor=!flight;expectedVisible=!flight;expectedSpeed=flight?2:3;
 const result=presenter.update({...base,inFreeFlight:flight});assert.equal(result.cameraMetrics.isSubmerged,flight);assert.equal(result.telemetry,telemetry);assert.deepEqual(calls.splice(0),sequence);
}
// A paused frame keeps the visual world up to date but does not request player review.
hydrated=false;expectedDemand=false;expectedVisible=false;presenter.update({...base,appMode:'paused',inFreeFlight:false});assert.deepEqual(calls.splice(0),sequence);
// Title owns the actual camera focus, not the parked actor.
expectedFocus=cameraGeo;expectedActor=false;expectedTruck=false;presenter.update({...base,appMode:'title',inFreeFlight:false});assert.deepEqual(calls.splice(0),sequence);
// At high camera clearance an actor still owns its paired road and parked-vehicle
// demand; detached inspection retains ordinary visual-detail eviction.
clearance=5000;cameraGeo.altMeters=5109;expectedFocus=playerGeo;expectedActor=true;expectedDemand=true;expectedTruck=true;expectedVisible=true;
presenter.update({...base,cameraEcef:geodeticToEcef(cameraGeo.latDeg,cameraGeo.lonDeg,cameraGeo.altMeters),inFreeFlight:false});assert.deepEqual(calls.splice(0),sequence);
expectedFocus=cameraGeo;expectedActor=false;expectedTruck=false;expectedVisible=false;expectedSpeed=2;
presenter.update({...base,cameraEcef:geodeticToEcef(cameraGeo.latDeg,cameraGeo.lonDeg,cameraGeo.altMeters),inFreeFlight:true});assert.deepEqual(calls.splice(0),sequence);
// Airborne actor at orbital clearance retains its focus and close camera, but
// releases forced street-detail residency. Descent reacquires it before ground.
telemetry.locomotion='fly';telemetry.altitudeAglMeters=100000;clearance=100000;
cameraGeo.altMeters=100109;expectedFocus=playerGeo;expectedActor=false;expectedTruck=false;expectedVisible=true;expectedSpeed=3;
presenter.update({...base,cameraEcef:geodeticToEcef(cameraGeo.latDeg,cameraGeo.lonDeg,cameraGeo.altMeters),inFreeFlight:false});
assert.equal(camera.near,.22);assert.deepEqual(calls.splice(0),sequence);
telemetry.altitudeAglMeters=17999;clearance=17999;cameraGeo.altMeters=18108;expectedActor=true;expectedTruck=true;
presenter.update({...base,cameraEcef:geodeticToEcef(cameraGeo.latDeg,cameraGeo.lonDeg,cameraGeo.altMeters),inFreeFlight:false});
assert.equal(camera.near,.22);assert.deepEqual(calls.splice(0),sequence);
// Camera and actor may straddle the supported hydrology boundary while the
// same revision-current terrain patch remains resident. Ownership follows the
// published anchor, not the detached camera or moving actor coordinate.
telemetry.locomotion='idle';telemetry.altitudeAglMeters=0;clearance=2;cameraGeo.altMeters=111;
cutout.anchor.latDeg=17.5399;cameraGeo.latDeg=17.5401;expectedMapped=true;
presenter.update({...base,cameraEcef:geodeticToEcef(cameraGeo.latDeg,cameraGeo.lonDeg,cameraGeo.altMeters),inFreeFlight:false});
assert.deepEqual(calls.splice(0),sequence);
// Conversely, a nonmapped resident patch may not acquire mapped ownership
// merely because the camera enters the mapped coverage rectangle.
cutout.anchor.latDeg=17.5401;cameraGeo.latDeg=17.5399;expectedMapped=false;
presenter.update({...base,cameraEcef:geodeticToEcef(cameraGeo.latDeg,cameraGeo.lonDeg,cameraGeo.altMeters),inFreeFlight:false});
assert.deepEqual(calls.splice(0),sequence);
// The coarse cutout must not publish before the mapped ocean's frame admits.
cutout.anchor.latDeg=17.5;expectedMapped=true;
const badTexture=new THREE.Texture();
try{
 cutout.channelMask={texture:badTexture,east:new THREE.Vector3(1,0,0),south:new THREE.Vector3(1,0,0),spanM:620};
 assert.throws(()=>presenter.update({...base,inFreeFlight:false}),/Invalid mapped ocean channel mask/);
 assert.deepEqual(calls.splice(0),sequence.slice(0,6),'Rejected frame reached terrain/ocean publication');
}finally{delete cutout.channelMask;badTexture.dispose();}
// Capacity overflow must be rejected before changing the shared cutout as well.
const validRadius=cutout.radius;
try{
 cutout.radius=58_000;
 assert.throws(()=>presenter.update({...base,inFreeFlight:false}),/Mapped ocean patch exceeds local disc capacity/);
 assert.deepEqual(calls.splice(0),sequence.slice(0,6));
}finally{cutout.radius=validRadius;}

// A valid retry must reach both renderers in the usual order.
presenter.update({...base,inFreeFlight:false});assert.deepEqual(calls.splice(0),sequence);
// Ensure the real script's update path delegates once before reading revisions; the
// original regression moved hydration into init instead of the frame path.
const source=fs.readFileSync('src/planet/earthSceneScript.ts','utf8'),frame=source.slice(source.indexOf('  update(): void {'),source.indexOf('  private pushLiveHudSnapshot'));
assert.equal((frame.match(/this\.worldPresentation\.update\(/g)??[]).length,1);assert.ok(frame.indexOf('this.worldPresentation.update(')<frame.indexOf('this.localEnv.getChunkRevision()'));
console.log('Scene world presentation PASS: camera/patch boundary ownership, high-camera actor and inspection routes, shared local physical snapshot, title and actor focus, shared cutout/medium, pause and real scene wiring');
