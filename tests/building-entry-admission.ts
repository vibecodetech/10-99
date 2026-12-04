/**
 * File: tests/building-entry-admission.ts — ordinary/mapped/alternate contact.
 * L3 deterministic synthetic fixtures, no source/terrain writes or survey claim.
 * Purpose: preserve preliminary threshold witnesses, reject previously missed
 * wet/raised/occupied contact, and enforce shared physical entry admission.
 * Depends on buildingAperture.ts, buildingDoorDefinition.ts,
 * buildingEntryPolicy.ts, buildingEntryContact.ts, buildingEntryClearance.ts,
 * buildingEntryAdmission.ts, buildingEntryApproachPlan.ts,
 * buildingAlternateEntry.ts, localWgs84Metric.ts and node:assert/strict.
 * Consumer scripts/validateGeometry.mjs. Units local metres, WGS84 degrees/ASL.
 * Failure: assertion/nonzero exit; no renderer, native registry or player claim.
 * Knowledge consolidated-repair-working.md; CHANGELOG.md. R39 candidate.
 */
import assert from 'node:assert/strict';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {createInteriorShell} from '../src/planet/buildingAperture.ts';
import {createEntryDoor} from '../src/planet/buildingDoorDefinition.ts';
import {resolveGroundInterior,resolveCheckedGroundInterior} from '../src/planet/buildingEntryPolicy.ts';
import {checkedBuildingEntryClearance} from '../src/planet/buildingEntryClearance.ts';
import {resolvePhysicalBuildingEntry} from '../src/planet/buildingEntryAdmission.ts';
import {planEntryApproach} from '../src/planet/buildingEntryApproachPlan.ts';
import {resolveAlternateBuildingEntry} from '../src/planet/buildingAlternateEntry.ts';
let dry=0,gradeRejects=0,clearanceRejects=0,admissions=0,blockedAdmissions=0,flights=0,alternates=0;
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 const ring=[{e:-8,s:-7},{e:-8,s:7},{e:8,s:7},{e:8,s:-7}];
 for(const edge of [0,1,2,3]){
  // Use an off-center opening on every oriented wall; no coordinate/name gate.
  const shell=createInteriorShell(ring,edge,1.15,4.35,lat,lon,my,mx,'Contact fixture',2.05,2.15,3)!;
  const door=createEntryDoor('contact',ring,shell);
  const chart=(e:number,z:number)=>({along:(e-door.hinge.e)*door.ux+(z-door.hinge.s)*door.uz,out:-(e-door.hinge.e)*door.uz+(z-door.hinge.s)*door.ux});
  const geo=(la:number,lo:number)=>chart((lo-lon)*mx,-(la-lat)*my);
  const base={...shell,ring,edge,sampleElevation:()=>1};
  const original=JSON.stringify({ring,shell});
  assert.ok(resolveCheckedGroundInterior(base).shell);dry++;
  // The three old terrain samples were all at .35m. They could approve
  // a wet/raised/low patch at the wall seam or inside the contact strip.
  const patches=[
   {along:.373,out:.175,y:-.1},
   {along:door.width/2,out:.025,y:1.5},
   {along:door.width/2,out:.06,y:.6},
   {along:door.width/2,out:0,y:NaN},
  ];
  for(const p of patches){
   const sampleElevation=(la:number,lo:number)=>{const c=geo(la,lo);return Math.abs(c.along-p.along)<.035&&Math.abs(c.out-p.out)<.014?p.y:1;};
   assert.ok(resolveGroundInterior({...base,sampleElevation}).shell,'preliminary historical witness');
   assert.equal(resolveCheckedGroundInterior({...base,sampleElevation}).shell,null,'full contact must reject');gradeRejects++;
  }
  // Exact interior/exterior occupation checks use finite width and station
  // grids, not just the former three lateral fractions and three stations.
  const forbidden=(a:number,o:number)=>(e:number,z:number)=>{const c=chart(e,z);return !(Math.abs(c.along-a)<.04&&Math.abs(c.out-o)<.035);};
  for(const [a,o] of [[.373,.114],[.373,-.112],[door.width/2,.025]]){
   const clear=forbidden(a,o);
   assert.equal(checkedBuildingEntryClearance(door,ring,2,()=>1,clear),false);clearanceRejects++;
  }
  assert.ok(checkedBuildingEntryClearance(door,ring,2,()=>1,()=>true));
  let called=0;
  const admission={id:'contact',ring,shell,sampleElevation:()=>1,doorClear:(d:typeof door)=>checkedBuildingEntryClearance(d,ring,2,()=>1,()=>true),approachFor:()=>{called++;return null;}};
  const direct=resolvePhysicalBuildingEntry(admission);
  assert.ok(direct.shell);assert.equal(direct.approach,null);assert.equal(called,0);admissions++;
  const blocked=resolvePhysicalBuildingEntry({...admission,doorClear:()=>false});
  assert.equal(blocked.shell,null);assert.equal(blocked.approach,null);assert.equal(called,0);blockedAdmissions++;
  // Elevated threshold still receives a finite real approach; direct dry
  // eligibility alone must not fabricate ground-height support.
  const raised={...shell,floorY:1.7414843176677822};
  const flight=resolvePhysicalBuildingEntry({...admission,shell:raised,approachFor:d=>planEntryApproach(d,2,()=>1,()=>true)});
  assert.ok(flight.shell&&flight.approach);assert.equal(flight.approach.count,5);flights++;
  const alternate=resolveAlternateBuildingEntry({...base,id:'contact',preferred:edge,
   doorWidth:shell.doorWidth,doorHeight:shell.doorHeight,clear:()=>true,externalClearance:()=>2,
   approachFor:()=>null,rankedEdges:[edge,(edge+1)%4]});
  assert.ok(alternate);assert.equal(alternate.shell.entryEdge,(edge+1)%4);alternates++;
  assert.equal(resolveAlternateBuildingEntry({...base,id:'contact',preferred:edge,
   doorWidth:shell.doorWidth,doorHeight:shell.doorHeight,clear:()=>false,externalClearance:()=>2,
   approachFor:()=>null,rankedEdges:[edge,(edge+1)%4]}),null);
  assert.equal(JSON.stringify({ring,shell}),original);
 }
}
console.log('ENTRY_ADMISSION_PASS',JSON.stringify({dry,gradeRejects,clearanceRejects,admissions,blockedAdmissions,flights,alternates}));
