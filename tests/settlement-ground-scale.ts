/**
 * File: tests/settlement-ground-scale.ts — provisional layout/ground metric regression.
 * Purpose: verify actual shared fallback ground sampler and occupancy chart.
 * Responsibilities: physical east/north offsets, terrain sample location,
 * projected elevation, near-side rejection and old clamp negative control.
 * Non-responsibilities: surveyed settlement layouts, live meshes, collision,
 * global map projection or DEM datum validation.
 * Layer: deterministic engineering fixtures; no persistent writes/network.
 * Depends on: src/planet/localTerrainFrame.ts, settlementGroundFrame.ts,
 * src/geodesy/wgs84.ts, src/geospatial/americasAtlas.ts, src/planet/settlementBuilder.ts, three, node:assert/strict.
 * R94 exercises actual marker construction with a CPU-only canvas boundary.
 * Consumer: scripts/validateGeometry.mjs. Units: metres and WGS84 degrees.
 * Failure: assertions fail CI; no acceptance threshold weakening.
 * Knowledge: geodesy-physics.md; CHANGELOG.md v0.1.38-alpha. CI pending.
 */
import assert from 'node:assert/strict';
import {LocalTerrainFrame} from '../src/planet/localTerrainFrame.ts';
import {sampleSettlementGroundY,settlementOccupancyPoint} from '../src/planet/settlementGroundFrame.ts';
import * as THREE from 'three';
import {SettlementBuilder} from '../src/planet/settlementBuilder.ts';
import {ecefToGeodetic,geodeticToEcef} from '../src/geodesy/wgs84.ts';
import {BELIZE_CITY_STREETS} from '../src/geospatial/americasAtlas.ts';

// Every legacy Belize road endpoint plus its width fits the chart contract.
for(const s of BELIZE_CITY_STREETS){
 assert.ok(Math.max(Math.hypot(s.e1,s.n1),Math.hypot(s.e2,s.n2))+s.width+10<1000);
}
for(const [lat,lon] of [[0,0],[17.4956,-88.187],[60,30],[89,45],[-89,-45],
 [90,0],[-90,0],[0,179.9999]]){
 const frame=new LocalTerrainFrame(lat,lon);
 // Inspect actual geographic samples used by the ground query at known offsets.
 for(const [e,n] of [[0,0],[300,100],[-300,-100],[5,5]]){
  let calls=0;
  const y=sampleSettlementGroundY(frame,e,n,(la,lo)=>{
   calls++;
   const local=settlementOccupancyPoint(frame,la,lo);
   assert.ok(local&&Math.abs(local.eastM-e)<.00001&&Math.abs(local.northM-n)<.00001);
   assert.ok(Math.abs(la)<=90&&Math.abs(lo)<=180);
   return 3;
  });
  assert.equal(calls,1);
  assert.ok(y>2.98&&y<=3.00001);
  // Local projected zero-height curvature plus 3 m elevation.
  const zero=sampleSettlementGroundY(frame,e,n,()=>0);
  assert.ok(Math.abs(y-zero-3)<.00001);
 }
 const outside=frame.coordinate(450,0);
 assert.equal(settlementOccupancyPoint(frame,outside.latDeg,outside.lonDeg),null);
 assert.throws(()=>sampleSettlementGroundY(frame,0,0,()=>NaN),RangeError);
}
// Independent ECEF east axis at equator: source point is 300 m east, not
// merely a round trip through the same chart methods.
const eq=new LocalTerrainFrame(0,0);
sampleSettlementGroundY(eq,300,0,(la,lo)=>{
 const p=geodeticToEcef(la,lo,0);
 assert.ok(Math.abs(p.y-300)<.000001);return 0;
});
assert.equal(settlementOccupancyPoint(eq,0,180),null);
assert.throws(()=>settlementOccupancyPoint(eq,91,0),RangeError);
// The old high-latitude clamp sampled far short of the intended east offset.
const polar=new LocalTerrainFrame(89,0),old={x:0,y:0,z:0};
polar.point(89,300/10000,0,old);
assert.ok(old.x<70&&old.x>50);
console.log('Settlement ground chart and occupancy physical offsets PASS; fallback layout survey and browser parity remain open.');

// Exercise the actual beacon builder at archived atlas anchors with controlled
// signed dry and wet stage samples. The canvas stub excludes texture pixels.
const oldDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
const beaconGroup=new THREE.Group();
let physical:{elevationMeters:number;isLand:boolean;waterSurfaceElevM?:number}={elevationMeters:-10,isLand:true};
const fixture=Object.assign(Object.create(SettlementBuilder.prototype),{
 pipeline:{samplePhysicalTerrain:()=>physical},aerialBeaconsGroup:beaconGroup,aerialBeacons:[],
 beaconBag:{geometries:[],materials:[],textures:[]},lastBeaconCenterLat:NaN,lastBeaconCenterLon:NaN,
}) as {rebuildAerialBeacons:(lat:number,lon:number)=>void;clearBeacons:()=>void;aerialBeacons:{ecef:{x:number;y:number;z:number}}[]};
let beaconChecks=0;
try{
 Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({getContext:()=>null})}});
 for(const [sample,expected] of [[{elevationMeters:-10,isLand:true},28], [{elevationMeters:100,isLand:false,waterSurfaceElevM:112},150], [{elevationMeters:-12,isLand:false,waterSurfaceElevM:-4},34]] as const){
  physical=sample;fixture.rebuildAerialBeacons(17.4956,-88.187);
  assert.ok(fixture.aerialBeacons.length>0);
  for(const {ecef} of fixture.aerialBeacons){assert.ok(Math.abs(ecefToGeodetic(ecef.x,ecef.y,ecef.z).altMeters-expected)<.001);beaconChecks++;}
 }
 const previous=fixture.aerialBeacons;physical={elevationMeters:100,isLand:false};
 assert.throws(()=>fixture.rebuildAerialBeacons(17.4956,-88.187),RangeError);assert.equal(fixture.aerialBeacons,previous);
}finally{fixture.clearBeacons();if(oldDocument)Object.defineProperty(globalThis,'document',oldDocument);else Reflect.deleteProperty(globalThis,'document');}
console.log(`Aerial beacon classified surface anchors PASS: ${beaconChecks} atlas-coordinate fixture checks; invalid stage preserves resident markers.`);
