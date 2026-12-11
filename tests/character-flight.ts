/**
 * File: tests/character-flight.ts — deterministic player flight and gravity return.
 * Engineering fixture; depends on characterFlight.ts, characterController.ts,
 * geospatialPipeline.ts, floatingOrigin.ts, three, node assert.
 * Consumer validateGeometry.mjs. SI velocity/time; flat synthetic dry ground.
 * Actual controller integration, no developer camera or GPU. R177 uses synthetic
 * DOM EventTargets with production CharacterInput listeners for held-key ascent.
 * No real-world route acceptance; assertion failure stops release.
 * Knowledge gameplay.md, artifacts/r177-player-flight-audit.md;
 * R178: verify actual close chase-camera body visibility during fast flight,
 * origin rebases and orbit near-plane transitions. Depends on sceneCameraNear.ts.
 * CHANGELOG v0.1.141-alpha; artifacts/r178-orbit-audit.md. Candidate.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {playerFlightVelocity,PLAYER_FLIGHT} from '../src/character/characterFlight.ts';
import {CharacterController} from '../src/character/characterController.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {syncCameraNear} from '../src/planet/sceneCameraNear.ts';
import type {TerrainSample} from '../src/types.ts';
let v={east:0,north:0,up:0};
for(let i=0;i<120;i++)v=playerFlightVelocity(v,1,1,1,true,1/60);
assert.ok(Math.abs(Math.hypot(v.east,v.north)-PLAYER_FLIGHT.boostSpeed)<.001);
assert.ok(Math.abs(v.up-5)<.001);
for(let i=0;i<120;i++)v=playerFlightVelocity(v,0,0,0,false,1/60);
assert.ok(Math.hypot(v.east,v.north,v.up)<.001);
assert.throws(()=>playerFlightVelocity(v,NaN,0,0,false,1/60));
const pipe=new GeospatialPipeline();
const terrain:TerrainSample={elevationMeters:2,isLand:true,landMask:1,biome:'urban_coastal',colorR:0,colorG:0,colorB:0,temperatureC:0,moisture:0,vegetationDensity:0,provenance:'procedural-detail'};
pipe.sampleTerrain=()=>terrain;pipe.sampleElevation=()=>2;
const c=new CharacterController(pipe),origin=new FloatingOrigin(),camera=new THREE.PerspectiveCamera();
origin.setOrigin(c.positionEcef);c.setEnabled(true);
assert.equal(c.togglePlayerFlight(),true);
for(let i=0;i<120;i++)c.update(1/60,origin,camera,true);
assert.equal(c.getTelemetry().locomotion,'fly');
const hover=c.geodetic.altMeters;
assert.ok(hover>2.3&&hover<3.5,'body takeoff and hover '+hover);
for(let i=0;i<120;i++)c.update(1/60,origin,camera,true);
assert.ok(Math.abs(c.geodetic.altMeters-hover)<.001);
assert.equal(c.togglePlayerFlight(),false);
for(let i=0;i<120;i++)c.update(1/60,origin,camera,true);
assert.equal(c.getTelemetry().locomotion,'idle');
assert.ok(Math.abs(c.geodetic.altMeters-2)<.001);
c.togglePlayerFlight();c.spawnAt(17.5,-88.2);assert.equal(c.isPlayerFlying(),false);
c.setEnabled(false);assert.equal(c.togglePlayerFlight(),false);
// Exercise the real controller's held-key flight path from the surface into space.
class FakeElement extends EventTarget{constructor(readonly tagName:string){super();}}
const win=new EventTarget(),canvas=new FakeElement('CANVAS');
const globals=Object.fromEntries(['window','document','HTMLElement'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
let detach:(()=>void)|undefined;
try{
 for(const [key,value] of Object.entries({window:win,document:{pointerLockElement:null},HTMLElement:FakeElement}))
  Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 const key=(code:string,down:boolean)=>win.dispatchEvent(Object.assign(new Event(down?'keydown':'keyup',{cancelable:true}),{code,repeat:false}));
 // Reproduce scene simulation's exact camera/rebase ordering, then measure the
 // actual rig and camera in the same local chart.
 const tick=(withCamera=false)=>{
  c.update(1/60,origin,camera,false);
  if(withCamera)c.updateCamera(1/60,origin,camera);
  const prev={...origin.originEcef};
  if(origin.updateFromFocus(c.positionEcef)){
   const dx=prev.x-origin.originEcef.x,dy=prev.y-origin.originEcef.y,dz=prev.z-origin.originEcef.z;
   c.shiftLocalCamera(dx,dy,dz);
   if(withCamera){camera.position.x+=dx;camera.position.y+=dy;camera.position.z+=dz;}
  }
  origin.ecefToLocal(c.positionEcef,c.rig.position);
 };
 c.spawnAt(17.5,-88.2);origin.setOrigin(c.positionEcef);c.setEnabled(true);
 detach=c.bindInputEvents(canvas as unknown as HTMLElement);
 assert.equal(c.togglePlayerFlight(),true);
 key('Space',true);key('ShiftLeft',true);
 let steps=0;
 while(c.geodetic.altMeters<100002&&steps<60*45){tick();steps++;}
 assert.ok(c.geodetic.altMeters>=100002&&steps<60*45,'held-key actor ascent failed: '+c.geodetic.altMeters);
 assert.equal(c.getTelemetry().locomotion,'fly');
 assert.ok(Math.abs(c.geodetic.latDeg-17.5)<1e-7&&Math.abs(c.geodetic.lonDeg+88.2)<1e-7);
 console.log('PLAYER_FLIGHT_ACTOR_ASCENT',JSON.stringify({steps,simulatedSeconds:steps/60,altitudeM:c.geodetic.altMeters}));
 // Release ascent, test high horizontal speed then verify gravity-mode exit clears it.
 key('Space',false);key('KeyW',true);
 // A detached orbital projection would clip the entire actor. Switch to the
 // real close camera projection, advance at full speed and test camera space.
 syncCameraNear(camera,100000,false);assert.ok(camera.near>100);
 syncCameraNear(camera,100000,true);assert.equal(camera.near,.22);
 for(let i=0;i<60;i++){
  tick(true);camera.updateMatrixWorld(true);
  const body=c.rig.position.clone().applyMatrix4(camera.matrixWorldInverse);
  assert.ok(camera.position.distanceTo(c.rig.position)<20,'chase arm lost body');
  assert.ok(-body.z>camera.near&&-body.z<camera.far,'body clipped by projection');
  const ndc=c.rig.position.clone().project(camera);
  assert.ok(Math.abs(ndc.x)<1&&Math.abs(ndc.y)<1,'body outside chase frame');
 }
 assert.ok(c.getTelemetry().speedMetersPerSec>1000);
 key('KeyW',false);key('ShiftLeft',false);
 assert.equal(c.togglePlayerFlight(),false);assert.equal(c.getTelemetry().speedMetersPerSec,0);
 // A mountaintop remains a low-clearance takeoff, not an absolute-altitude boost.
 pipe.sampleTerrain=()=>({...terrain,elevationMeters:5000});pipe.sampleElevation=()=>5000;
 c.spawnAt(17.5,-88.2);origin.setOrigin(c.positionEcef);
 assert.equal(c.togglePlayerFlight(),true);key('Space',true);
 for(let i=0;i<60;i++)tick();key('Space',false);
 assert.ok(c.geodetic.altMeters>5000&&c.geodetic.altMeters<5006);
 assert.ok(c.getTelemetry().speedMetersPerSec<=5.001);
}finally{
 detach?.();c.dispose();
 for(const [k,d] of Object.entries(globals)){if(d)Object.defineProperty(globalThis,k,d);else Reflect.deleteProperty(globalThis,k);}
}
console.log('Playable character flight: bounded velocity, actual body takeoff/hover, gravity return and spawn reset PASS');
