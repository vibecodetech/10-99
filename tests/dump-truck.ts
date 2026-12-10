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
import './shared-vehicle-dynamics.ts';
import assert from 'node:assert/strict';
import {DUMP_TRUCK as S,truckMass} from '../src/vehicle/dumpTruckSpec.ts';
import {initialTruck,stepTruck} from '../src/vehicle/dumpTruckDynamics.ts';
import {offsetTruck,TruckWorld} from '../src/vehicle/dumpTruckWorld.ts';
import {fitTruckSupport,wheelContactHeight} from '../src/vehicle/dumpTruckSupportPlane.ts';
import {WorldCollisionSystem} from '../src/planet/worldCollisionSystem.ts';
import type {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {getEffectiveRoadWidth} from '../src/planet/chunkCorridorTypes.ts';
import type {NarcoRoad} from '../src/world/worldRegistryTypes.ts';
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

// Independent actual registry fixture: a wide road accepts a truck, a narrow
// road fails its six-wheel road-only spawn, parked perimeter blocks pedestrians.
const system=new WorldCollisionSystem();
const a=offsetTruck(geo,0,0,-40),b=offsetTruck(geo,0,0,40);
const pack=(halfWidthM:number)=>({chunkId:'truck-test',minLat:a.latDeg-.001,maxLat:b.latDeg+.001,minLon:geo.lonDeg-.001,maxLon:geo.lonDeg+.001,strips:[{lat1:a.latDeg,lon1:a.lonDeg,lat2:b.latDeg,lon2:b.lonDeg,halfWidthM,startElevM:1.4,endElevM:1.4,kind:'road' as const,roadName:'fixture',roadWidthM:halfWidthM*2}],disks:[],barriers:[],buildings:[],culvertCount:0});
const pipeline={sampleElevation:()=>1.4} as unknown as GeospatialPipeline;
const world=new TruckWorld(system,pipeline);
system.registerChunk(pack(3.5));
const fit=world.fit(geo,0,true);assert.ok(fit);
assert.ok(world.spawnNear(geo));
world.syncParked(fit);
const side=offsetTruck(geo,0,S.widthM/2,0);
assert.ok(system.isCameraObstructed(side.latDeg,side.lonDeg,2));
world.syncParked(null);
assert.equal(system.isCameraObstructed(side.latDeg,side.lonDeg,2),false);
system.registerChunk(pack(.8));assert.equal(world.fit(geo,0,true),null);
const road={id:'test',name:'test',ref:'',highway:'primary',width:4,bridge:false,surface:'',coords:[],widthEvidence:{source:'osm_width',value:'4 m'}} as NarcoRoad;
assert.equal(getEffectiveRoadWidth(road),4);
assert.equal(getEffectiveRoadWidth({...road,widthEvidence:undefined}),8.4);
console.log('Truck registry fit, safe spawn, narrow-road rejection, parked collision and explicit road width verified');

// Repeated parked registration must not retain the earlier vehicle footprint.
const nextGeo=offsetTruck(geo,0,0,12);system.registerChunk(pack(3.5));const nextFit=world.fit(nextGeo,0,true);assert.ok(nextFit);
world.syncParked(fit);world.syncParked(null);world.syncParked(nextFit);
assert.equal(system.isCameraObstructed(side.latDeg,side.lonDeg,2),false);
const nextSide=offsetTruck(nextGeo,0,S.widthM/2,0);assert.equal(system.isCameraObstructed(nextSide.latDeg,nextSide.lonDeg,2),true);
world.syncParked(null);

// Positive and negative wheel-plane fixtures: use known origin and grade rather
// than the centroid; reject non-finite contacts and expose axle twist residual.
const gradePitch=.16,crossRoll=.10,originAlt=2.15;
const contacts=[S.frontAxleZ,S.rearBogieZ-S.tandemSpacingM/2,S.rearBogieZ+S.tandemSpacingM/2].flatMap(z=>[-S.trackM/2,S.trackM/2].map(x=>wheelContactHeight(originAlt,gradePitch,crossRoll,x,z)));
const support=fitTruckSupport(contacts);assert.ok(support);
assert.ok(Math.abs(support.alt-originAlt)<1e-9);
assert.ok(Math.abs(support.pitch-gradePitch)<1e-9);
assert.ok(Math.abs(support.roll-crossRoll)<1e-9);
assert.ok(support.maxResidual<1e-9);
const twisted=[...contacts];twisted[0]+=.8;
assert.ok(fitTruckSupport(twisted)!.maxResidual>.18);
assert.equal(fitTruckSupport([0,0,0,0,0,NaN]),null);
assert.equal(world.cameraBlocked({...geo,altMeters:1.45}),true);
assert.equal(world.cameraBlocked({...geo,altMeters:5}),false);
