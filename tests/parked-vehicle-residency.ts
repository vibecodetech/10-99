/**
 * File: tests/parked-vehicle-residency.ts — runtime vehicle render/collision pairing.
 * CPU integration of production DumpTruckController.sync and TruckWorld.syncParked
 * with real WorldCollisionSystem and a Three.js group (no DOM or GPU).
 * Depends on ../src/vehicle/{dumpTruckController,dumpTruckWorld,dumpTruckSpec}.ts,
 * ../src/planet/worldCollisionSystem.ts, ../src/geodesy/{floatingOrigin,wgs84}.ts,
 * three, assert. Consumer scripts/validateGeometry.mjs. ECEF/local metres, degrees.
 * Deterministic; no permanent assets or vehicle pose changes during hide/show.
 * Tests actual parked barrier withdrawal/restoration, occupied visibility and flush.
 * Knowledge dump-truck.md and unified-construction.md; CHANGELOG R95. Candidate.
 */
import assert from 'node:assert/strict';
import {Group,Quaternion,Vector3} from 'three';
import {DumpTruckController} from '../src/vehicle/dumpTruckController.ts';
import {TruckWorld,offsetTruck,type TruckPose} from '../src/vehicle/dumpTruckWorld.ts';
import {DUMP_TRUCK} from '../src/vehicle/dumpTruckSpec.ts';
import {WorldCollisionSystem} from '../src/planet/worldCollisionSystem.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {geodeticToEcef} from '../src/geodesy/wgs84.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
const pipeline=new GeospatialPipeline();pipeline.sampleElevation=()=>1;
const collision=new WorldCollisionSystem(),world=new TruckWorld(collision,pipeline);
const origin=new FloatingOrigin(),mesh=new Group();
const pose:TruckPose={geo:{latDeg:17.504275,lonDeg:-88.196351,altMeters:1.4},heading:.3,pitch:0,roll:0};
origin.setOrigin(geodeticToEcef(pose.geo.latDeg,pose.geo.lonDeg,0));
const state={world,mesh,pose:pose as TruckPose|null,occupied:false,q:new Quaternion(),yaw:new Quaternion(),tilt:new Quaternion(),axis:new Vector3(0,1,0)};
const controller=Object.assign(Object.create(DumpTruckController.prototype),state) as DumpTruckController;
const live=controller as unknown as typeof state;
const atBarrier=offsetTruck(pose.geo,pose.heading,DUMP_TRUCK.widthM/2,0);
const hit=()=>collision.isCameraObstructed(atBarrier.latDeg,atBarrier.lonDeg,pose.geo.altMeters+1,.24);
const active=()=>collision.getActiveBundles().filter(b=>b.chunkId==='local-dump-truck-parked');
// Hidden and visible transitions use real vehicle barrier records and ray query.
controller.sync(origin,true);assert.equal(mesh.visible,true);assert.equal(active().length,1);assert.equal(hit(),true);
const position=mesh.position.clone(),bundle=active()[0];
controller.sync(origin,true);assert.equal(active()[0],bundle,'stable parked barrier must not rebuild');
controller.sync(origin,false);assert.equal(mesh.visible,false);assert.equal(active().length,0);assert.equal(hit(),false,'Hidden parked vehicle must not block traversal');
controller.sync(origin,true);assert.equal(mesh.visible,true);assert.equal(hit(),true);assert.deepEqual(mesh.position,position);assert.equal(live.pose,pose);
collision.clear();assert.equal(hit(),false);controller.sync(origin,true);assert.equal(hit(),true);
// Occupied vehicles remain visible even if a presentation caller supplies false;
// the perimeter must not block the occupied vehicle's own physical movement.
live.occupied=true;controller.sync(origin,false);assert.equal(mesh.visible,true);assert.equal(active().length,0);assert.equal(hit(),false);
live.occupied=false;controller.sync(origin,true);assert.equal(hit(),true);
live.pose=null;controller.sync(origin,true);assert.equal(mesh.visible,false);assert.equal(active().length,0);assert.equal(hit(),false);
console.log('Parked vehicle residency PASS: real barrier withdrawal, retry, flush, occupied and no-pose controls');
