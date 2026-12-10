/**
 * File: tests/character-flight.ts — deterministic player flight and gravity return.
 * Engineering fixture; depends on characterFlight.ts, characterController.ts,
 * geospatialPipeline.ts, floatingOrigin.ts, three, node assert.
 * Consumer validateGeometry.mjs. SI velocity/time; flat synthetic dry ground.
 * Actual controller integration, no developer camera, DOM or browser input.
 * No real-world route acceptance; assertion failure stops release.
 * Knowledge gameplay.md; CHANGELOG v0.1.54. Candidate.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {playerFlightVelocity,PLAYER_FLIGHT} from '../src/character/characterFlight.ts';
import {CharacterController} from '../src/character/characterController.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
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
c.dispose();
console.log('Playable character flight: bounded velocity, actual body takeoff/hover, gravity return and spawn reset PASS');
