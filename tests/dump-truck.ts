/**
 * File: tests/dump-truck.ts
 * Purpose: Independent deterministic truck regression.
 * Responsibilities: Mass, braking, force, steering, reverse, WGS84 and prop exclusion fixtures.
 * Non-responsibilities: Browser driving or simulator-grade certification.
 * Layer/state ownership: local gameplay/engineering; no authoritative backend.
 * Depends on: vehicle/dumpTruckDynamics.ts, dumpTruckSpec.ts, dumpTruckWorld.ts, planet/corridorPropClearance.ts
 * Depended on by: scripts/validateGeometry.mjs
 * Public surface/contracts: Assertion failures propagate to CI
 * Units: SI, degrees
 * Determinism/lifecycle: deterministic for fixed inputs; caller owns state and disposal.
 * Failure modes/limitations: Controlled fixtures only.
 * Tests: this file
 * Knowledge/decision/changelog: .aistudio/knowledge/project_engineering_reference/artifacts/dump-truck.md.
 * Status: implemented source; exact-build validation pending.
 */
import assert from 'node:assert/strict';
import {DUMP_TRUCK as S,truckMass} from '../src/vehicle/dumpTruckSpec.ts';
import {initialTruck,stepTruck} from '../src/vehicle/dumpTruckDynamics.ts';
import {offsetTruck} from '../src/vehicle/dumpTruckWorld.ts';
import {geodesicDistanceMeters} from '../src/geodesy/wgs84.ts';
import {corridorPropClear} from '../src/planet/corridorPropClearance.ts';
import type {ResolvedChunkCorridor} from '../src/planet/chunkCorridorTypes.ts';
const dt=1/60;
const drive={throttle:1,reverse:false,brake:0,steering:0};
const empty=initialTruck(),loaded=initialTruck();loaded.loaded=true;
assert.equal(truckMass(false),14000);assert.equal(truckMass(true),29000);
for(let i=0;i<600;i++){stepTruck(empty,drive,0,dt);stepTruck(loaded,drive,0,dt);}
assert.ok(empty.speed>loaded.speed&&loaded.speed>0,'loaded truck must accelerate slower');
assert.ok(empty.speed<=S.maxForwardMps);
const brake={...drive,throttle:0,brake:1};let stopping=0;
while(empty.speed>.001){stopping+=stepTruck(empty,brake,0,dt).distance;assert.ok(stopping<200);}
assert.ok(stopping>1);assert.equal(empty.speed,0);
for(let i=0;i<600;i++)stepTruck(empty,{...drive,reverse:true},0,dt);
assert.ok(empty.speed<0&&empty.speed>=-S.maxReverseMps);
const turn=initialTruck();turn.speed=5;turn.steer=S.maxSteerRad;
const result=stepTruck(turn,{...drive,steering:1},0,dt);
assert.ok(result.yaw>0&&Math.abs(result.yaw/result.distance)<=Math.tan(S.maxSteerRad)/S.wheelbaseM+1e-9);
const grade=initialTruck(),flat=initialTruck();for(let i=0;i<120;i++){stepTruck(grade,drive,.1,dt);stepTruck(flat,drive,0,dt);}
assert.ok(grade.speed<flat.speed);
const geo={latDeg:17.504275,lonDeg:-88.196351,altMeters:1.4};const moved=offsetTruck(geo,0,0,10);
assert.ok(Math.abs(geodesicDistanceMeters(geo,moved)-10)<.06);
assert.ok(moved.latDeg>geo.latDeg);
const corridor={roads:[{halfW:3.5,pts:[{e:0,s:-20},{e:0,s:20}]}],junctions:new Map(),roundabouts:[]} as unknown as ResolvedChunkCorridor;
assert.equal(corridorPropClear(corridor,2,0,.4),false);
assert.equal(corridorPropClear(corridor,8,0,2),true);
assert.equal(corridorPropClear(undefined,8,0,2),false);
console.log('Dump truck mass, load acceleration, stopping, reverse, steering, grade, geographic distance and prop clearance verified', {stoppingM:stopping,loadedSpeed:loaded.speed});
