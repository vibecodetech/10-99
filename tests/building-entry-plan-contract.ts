/**
 * File: tests/building-entry-plan-contract.ts — exterior flight integrity.
 * L3 deterministic fixture; actual plan and numeric mesh/support emitter,
 * no source writes, renderer, continuous collision or survey certification.
 * Purpose: reject wet seam contact and malformed/stale dimensional records
 * before any caller-owned buffer or collision array is modified.
 * Dependencies: buildingEntryApproach.ts, buildingEntryApproachPlan.ts,
 * buildingEntryContact.ts, buildingAperture.ts, buildingDoorDefinition.ts,
 * meshPrimitiveBuffers.ts, localWgs84Metric.ts, worldCollisionSystem.ts types,
 * node:assert/strict. Consumer scripts/validateGeometry.mjs.
 * Units local east/up/south metres, WGS84 degrees/ASL; deterministic, no IO.
 * Failure: assert nonzero; preserve all existing approach tests. Knowledge
 * consolidated-repair-working.md; CHANGELOG.md. R39 candidate.
 */
import assert from 'node:assert/strict';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {createInteriorShell} from '../src/planet/buildingAperture.ts';
import {createEntryDoor} from '../src/planet/buildingDoorDefinition.ts';
import {planEntryApproach,emitEntryApproach,type EntryApproach} from '../src/planet/buildingEntryApproach.ts';
import {createPosNormUvColBuf} from '../src/planet/meshPrimitiveBuffers.ts';
import type {SurfaceStripCollider,BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';
let valid=0,seamRejects=0,malformed=0,stale=0;
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 const ring=[{e:-8,s:-7},{e:-8,s:7},{e:8,s:7},{e:8,s:-7}];
 for(const edge of [0,1,2,3]){
  const d=createEntryDoor('plan-contract',ring,createInteriorShell(ring,edge,2.2414843176677822,5.1,lat,lon,my,mx,'Contract',2.05,2.15)!);
  const plan=planEntryApproach(d,2,()=>1.5,()=>true);assert.ok(plan);assert.equal(plan.count,5);
  const mesh=createPosNormUvColBuf(),strips:SurfaceStripCollider[]=[],barriers:BarrierSegmentCollider[]=[];
  emitEntryApproach(mesh,strips,barriers,d,plan);assert.equal(strips.length,5);assert.ok(mesh.pos.every(Number.isFinite));valid++;
  // Preserve the complete caller state even when it already contains geometry.
  const snapshot=JSON.stringify({mesh,strips,barriers});
  const wrong:Partial<EntryApproach>[]=[{rise:NaN},{baseY:Infinity},{bottomY:NaN},{depth:-1},{rise:.3},
   {count:6,sideGroundMinY:[...plan.sideGroundMinY,plan.sideGroundMinY[0]]},
   {bottomY:plan.baseY+.01},{bottomY:-1e8},{doorKey:'stale-key'},
   {sideGroundMinY:plan.sideGroundMinY.map(()=>[1e8,1e8] as const)}];
  for(const p of wrong){
   assert.throws(()=>emitEntryApproach(mesh,strips,barriers,d,{...plan,...p}));
   assert.equal(JSON.stringify({mesh,strips,barriers}),snapshot);malformed++;
  }
  // Valid numerical plan, wrong physical aperture or post-grade datum.
  for(const changed of [{...d,floorY:d.floorY+.1},{...d,hinge:{...d.hinge,e:d.hinge.e+.2}},{...d,width:d.width+.1},{...d,id:'other-entry'}]){
   assert.throws(()=>emitEntryApproach(mesh,strips,barriers,changed,plan));
   assert.equal(JSON.stringify({mesh,strips,barriers}),snapshot);stale++;
  }
  const geo=(la:number,lo:number)=>{
   const e=(lo-lon)*mx-d.hinge.e,z=-(la-lat)*my-d.hinge.s;
   return {along:e*d.ux+z*d.uz,out:-e*d.uz+z*d.ux};
  };
  // R38 began its first ground sample .06m outside the wall. Reject wet
  // actual seam and the small interval between the wall and first sample.
  for(const station of [0,.025]){
   const wet=(la:number,lo:number)=>{const p=geo(la,lo);return Math.abs(p.out-station)<.012&&Math.abs(p.along-d.width/2)<.03?-.1:1.5;};
   assert.equal(planEntryApproach(d,2,wet,()=>true),null);seamRejects++;
  }
 }
}
console.log('ENTRY_PLAN_CONTRACT_PASS',JSON.stringify({valid,seamRejects,malformed,stale}));
