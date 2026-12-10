/**
 * File: tests/building-entry-contact-coverage.ts — finite approach grade/contact audit.
 * Purpose: regress R37 blind strips, toe-to-landing discontinuity and missing
 * slope-side collision while retaining viable dry flights at any ordinary chart.
 * Responsibilities: actual planner/emitter, numerical barrier and support checks.
 * Non-responsibilities: survey, continuous collision, browser or source acceptance.
 * L3 transient deterministic fixture; no source/terrain mutations or IO except logs.
 * Depends on src/planet/buildingEntryApproach.ts, buildingEntryApproachPlan.ts,
 * buildingAperture.ts, buildingDoorDefinition.ts, meshPrimitiveBuffers.ts,
 * worldCollisionSystem.ts types, src/geodesy/localWgs84Metric.ts, constants.ts.
 * Consumer scripts/validateGeometry.mjs. Units: local east/up/south metres, degrees, ASL.
 * Failure: assertion fails test runner; retain all earlier entrance tests.
 * Knowledge consolidated-repair-working.md; CHANGELOG.md. Status R38 candidate.
 */
import assert from 'node:assert/strict';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {createInteriorShell} from '../src/planet/buildingAperture.ts';
import {createEntryDoor} from '../src/planet/buildingDoorDefinition.ts';
import {planEntryApproach,emitEntryApproach} from '../src/planet/buildingEntryApproach.ts';
import {createPosNormUvColBuf} from '../src/planet/meshPrimitiveBuffers.ts';
import type {SurfaceStripCollider,BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';

let dry=0,blocked=0,wet=0,toe=0,station=0,side=0,budget=0,invalidPlan=0;
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 const ring=[{e:-8,s:-7},{e:-8,s:7},{e:8,s:7},{e:8,s:-7}];
 for(const edge of [0,1,2,3]){
  // Same source envelope and door, differing only in sampled exterior grade.
  const d=createEntryDoor('coverage',ring,createInteriorShell(ring,edge,2.2414843176677822,5.1,lat,lon,my,mx,'Coverage',2.05,2.15)!);
  const chart=(e:number,z:number)=>({along:(e-d.hinge.e)*d.ux+(z-d.hinge.s)*d.uz,out:-(e-d.hinge.e)*d.uz+(z-d.hinge.s)*d.ux});
  const geoChart=(la:number,lo:number)=>chart((lo-lon)*mx,-(la-lat)*my);
  const dryPlan=planEntryApproach(d,2,()=>1.5,()=>true);
  assert.ok(dryPlan);assert.equal(dryPlan.count,5);dry++;
  // R37's fixed [0,.08,1.025,1.97,2.05] cross samples skipped this obstruction.
  const narrow=(a:number,o:number)=>Math.abs(a-.373)<.10&&Math.abs(o-.54)<.10;
  assert.equal(planEntryApproach(d,2,()=>1.5,(e,z)=>{const p=chart(e,z);return !narrow(p.along,p.out);}),null);blocked++;
  assert.equal(planEntryApproach(d,2,(la,lo)=>{const p=geoChart(la,lo);return narrow(p.along,p.out)?-.1:1.5;},()=>true),null);wet++;
  // The old longitudinal stations missed this pocket between the midpoint and far edge.
  assert.equal(planEntryApproach(d,2,()=>1.5,(e,z)=>{const p=chart(e,z);return !(Math.abs(p.out-.27)<.03&&Math.abs(p.along-d.width/2)<.04);}),null);station++;
  // A lower toe cannot be hidden by the higher sample .08 m past the last tread.
  assert.equal(planEntryApproach(d,2,(la,lo)=>Math.abs(geoChart(la,lo).out-1.80)<.025?1.25:1.5,()=>true),null);toe++;
  // Rising grade permits a shorter three-riser flight. At the second tread
  // the terrain is lower than the landing; both sides need collision barriers.
  const slope={...d,floorY:2.15};
  const rising=(la:number,lo:number)=>1.5+Math.max(0,geoChart(la,lo).out-.35)*.25;
  const plan=planEntryApproach(slope,1.2,rising,()=>true);assert.ok(plan);assert.equal(plan.count,3);
  assert.ok(plan.sideGroundMinY[1].every(y=>slope.floorY-plan.rise-y>.32));
  assert.ok(slope.floorY-plan.rise-plan.baseY<.32);
  const buf=createPosNormUvColBuf(),strips:SurfaceStripCollider[]=[],barriers:BarrierSegmentCollider[]=[];
  emitEntryApproach(buf,strips,barriers,slope,plan);assert.equal(strips.length,3);
  // Independently identify the two side faces for the second tread; no
  // barrier may cross the flight or extend over the last riser/landing.
  const second=barriers.filter(b=>Math.abs(geoChart(b.lat1,b.lon1).out-.36)<1e-6);
  assert.equal(second.length,2);
  for(const b of second){const a=geoChart(b.lat1,b.lon1),c=geoChart(b.lat2,b.lon2);
   assert.ok(Math.abs(a.along-c.along)<1e-6);assert.ok(Math.abs(a.along)<1e-6||Math.abs(a.along-d.width)<1e-6);
   assert.ok(Math.abs(c.out-.72)<1e-6);assert.ok(b.topElevM>b.baseElevM);side++;
  }
  // A stale plan cannot partially write geometry or collision records.
  const empty=createPosNormUvColBuf(),emptyStrips:SurfaceStripCollider[]=[],emptyBarriers:BarrierSegmentCollider[]=[];
  assert.throws(()=>emitEntryApproach(empty,emptyStrips,emptyBarriers,slope,{...plan,sideGroundMinY:[]}));
  assert.deepEqual([empty.pos.length,emptyStrips.length,emptyBarriers.length],[0,0,0]);invalidPlan++;
  // Extremely wide doors must not allocate an unbounded grid.
  let samples=0;assert.equal(planEntryApproach({...d,width:1e9},2,()=>{samples++;return 1.5;},()=>true),null);assert.equal(samples,0);budget++;
 }
}
console.log('ENTRY_CONTACT_COVERAGE_PASS',JSON.stringify({dry,blocked,wet,toe,station,side,budget,invalidPlan}));
