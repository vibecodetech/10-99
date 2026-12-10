/**
 * File: tests/building-entry-side-contact.ts — native sloped approach collision.
 * Purpose: exercise the actual runtime registry, not only emitter metadata.
 * Responsibilities: side-entry rejection below high tread, permitted front
 * ascent/descent, finite support and empty exterior control at multiple charts.
 * Non-responsibilities: continuous player input, camera, survey, structural design.
 * L3 deterministic transient fixtures, caller owns temporary registry/mesh arrays.
 * Depends on src/planet/buildingEntryApproach.ts, buildingDoorDefinition.ts,
 * buildingAperture.ts, meshPrimitiveBuffers.ts, worldCollisionSystem.ts,
 * src/geodesy/localWgs84Metric.ts, constants.ts, node:assert/strict.
 * Consumer scripts/validateGeometry.mjs. Units local metres, WGS84 degrees/ASL.
 * Failure: nonzero assertion; no modified production state or permanent assets.
 * Knowledge consolidated-repair-working.md; CHANGELOG.md. R38 native test pending.
 */
import assert from 'node:assert/strict';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {createInteriorShell} from '../src/planet/buildingAperture.ts';
import {createEntryDoor} from '../src/planet/buildingDoorDefinition.ts';
import {planEntryApproach,emitEntryApproach} from '../src/planet/buildingEntryApproach.ts';
import {createPosNormUvColBuf} from '../src/planet/meshPrimitiveBuffers.ts';
import {WorldCollisionSystem,type SurfaceStripCollider,type BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';

let sideContacts=0,approachSupport=0,unblockedFront=0,emptyControls=0;
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 const ring=[{e:-8,s:-7},{e:-8,s:7},{e:8,s:7},{e:8,s:-7}];
 for(const edge of [0,1,2,3]){
  const d=createEntryDoor('side-contact',ring,createInteriorShell(ring,edge,2.15,5,lat,lon,my,mx,'Slope',2.05,2.15)!);
  // Independently reconstruct coordinates, not via planner point helper.
  const coord=(along:number,out:number)=>{
   const e=d.hinge.e+d.ux*along-d.uz*out,z=d.hinge.s+d.uz*along+d.ux*out;
   return {lat:lat-z/my,lon:lon+e/mx,curve:(e*e+z*z)/(2*WGS84_MEAN_RADIUS)};
  };
  const rising=(la:number,lo:number)=>{
   const e=(lo-lon)*mx-d.hinge.e,z=-(la-lat)*my-d.hinge.s;
   const out=-e*d.uz+z*d.ux;return 1.5+Math.max(0,out-.35)*.25;
  };
  const plan=planEntryApproach(d,1.2,rising,()=>true);assert.ok(plan);assert.equal(plan.count,3);
  const strips:SurfaceStripCollider[]=[],barriers:BarrierSegmentCollider[]=[];
  emitEntryApproach(createPosNormUvColBuf(),strips,barriers,d,plan);
  const registry=new WorldCollisionSystem();
  registry.registerChunk({chunkId:'slope-entry',minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,strips,barriers,disks:[],buildings:[],culvertCount:0});
  // At the middle tread, ordinary capsule movement must not enter from a
  // lower lateral grade. Use a short movement across each actual side face.
  for(const [a,b] of [[-.5,.5],[d.width+.5,d.width-.5]]){
   const from=coord(a,.54),to=coord(b,.54),ground=rising(from.lat,from.lon);
   const hit=registry.resolveHorizontalMovement(from.lat,from.lon,to.lat,to.lon,ground,.34);
   assert.equal(hit.blocked,true);assert.equal(hit.hitKind,'building_wall');sideContacts++;
  }
  // The middle of a legal flight must stay traversable in both directions.
  const start=coord(d.width/2,plan.depth+.08);let previous=start,alt=rising(start.lat,start.lon);
  for(const i of [2,1,0,1,2]){
   const next=coord(d.width/2,(i+.5)*.36),ground=rising(next.lat,next.lon);
   const hit=registry.resolveHorizontalMovement(previous.lat,previous.lon,next.lat,next.lon,alt,.34);
   assert.equal(hit.blocked,false);unblockedFront++;
   const support=registry.querySurface(next.lat,next.lon,alt,ground);
   assert.equal(support.surfaceKind,'building_entry');
   assert.ok(Math.abs(support.elevM-(d.floorY-i*plan.rise+next.curve))<1e-5);
   assert.ok(Math.abs(support.elevM-alt)<=.18+1e-4);approachSupport++;
   previous=next;alt=support.elevM;
  }
  // Beyond the finite flight no phantom tread or side barrier exists.
  const exterior=coord(d.width/2,plan.depth+.10),ground=rising(exterior.lat,exterior.lon);
  assert.equal(registry.querySurface(exterior.lat,exterior.lon,ground,ground).surfaceKind,'terrain');emptyControls++;
  registry.unregisterChunk('slope-entry');
 }
}
console.log('ENTRY_SIDE_CONTACT_NATIVE_PASS',JSON.stringify({sideContacts,approachSupport,unblockedFront,emptyControls}));
