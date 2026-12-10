/**
 * File: tests/building-access-resolution.ts — actual final entrance orchestration.
 * Purpose: exercise the production access resolver used by chunkBuildingBuilder.ts,
 * including final grade, approved flight, alternate and fixed-source constraints.
 * Engineering layer; depends on buildingAccessResolution.ts, buildingDoorDefinition.ts,
 * buildingEntryApproachPlan.ts, localWgs84Metric.ts, node:assert/strict.
 * Consumer validateGeometry.mjs. Synthetic local metres/WGS84 degrees and ASL.
 * Deterministic; assertions fail CI. No source, mesh, terrain or browser mutation.
 * Not a surveyed architecture/continuous collision acceptance test.
 * R41: grade-driven compound fallback honors reviewed facade restrictions.
 * Knowledge consolidated-repair-working.md; CHANGELOG.md. R41 candidate.
 */
import assert from 'node:assert/strict';
import {resolveBuildingAccess} from '../src/planet/buildingAccessResolution.ts';
import {createEntryDoor} from '../src/planet/buildingDoorDefinition.ts';
import {assertEntryApproach} from '../src/planet/buildingEntryApproachPlan.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {MappedEntrancePlan} from '../src/planet/mappedBuildingEntrance.ts';
let direct=0,flight=0,alternates=0,fixed=0,wet=0,compound=0;
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 const ring=[{e:-8,s:-7},{e:-8,s:7},{e:8,s:7},{e:8,s:-7}];
 for(const edge of [0,1,2,3]){
  const mapped:MappedEntrancePlan={status:'absent',note:'no mapped entrance'};
  const base={id:'access',name:'Fixture',ring,preferredEdge:edge,mapped,floorY:1.15,ceilingY:4.35,lat,lon,my,mx,doorWidth:2,doorHeight:2.15,compoundGradeSeed:false,allowAlternate:true,
   rankedEdges:[edge,(edge+1)%4],rankCompoundEdges:()=>[edge,(edge+1)%4],sampleElevation:()=>1,clear:()=>true,externalClearance:()=>2};
  // A direct occupied candidate must have both a dry approved grade and final access.
  const a=resolveBuildingAccess(base);assert.ok(a.gradeApproved&&a.candidate);assert.equal(a.primaryEdge,edge);assert.equal(a.approach,null);direct++;
  // A higher plinth retains its exact dimensions, with a plan bound to the final doorway.
  const f=resolveBuildingAccess({...base,floorY:1.7414843176677822,ceilingY:5});assert.ok(f.gradeApproved&&f.candidate&&f.approach);assert.equal(f.approach.count,5);assert.equal(f.candidate.floorY,1.7414843176677822);assertEntryApproach(createEntryDoor(base.id,ring,f.candidate),f.approach);flight++;
  // Reject the primary's route; only an eligible inferred alternate can replace it.
  const externalClearance=(d:ReturnType<typeof createEntryDoor>)=>d.id.endsWith(':'+edge)?0:2;
  const b=resolveBuildingAccess({...base,externalClearance});assert.ok(b.gradeApproved&&b.candidate);assert.equal(b.primaryEdge,(edge+1)%4);alternates++;
  // Exact mapped and reviewed doors must remain fixed even when another facade is clear.
  const native=resolveBuildingAccess({...base,mapped:{status:'mapped',edge,centerM:3,widthM:2,heightM:2.15,note:'source node'},externalClearance});assert.equal(native.candidate,null);assert.equal(native.primaryEdge,edge);
  const reviewed=resolveBuildingAccess({...base,allowAlternate:false,externalClearance});assert.equal(reviewed.candidate,null);fixed++;
  // A wet interior cannot become occupied after a successful dry exterior probe.
  const wetInterior=(la:number,lo:number)=>Math.abs((lo-lon)*mx)<1&&Math.abs((la-lat)*my)<1?-1:1;
  const w=resolveBuildingAccess({...base,sampleElevation:wetInterior});assert.equal(w.gradeApproved,false);assert.equal(w.approach,null);wet++;
  // A compound seed is not final admission: an entirely blocked exterior stays unresolved.
  const c=resolveBuildingAccess({...base,compoundGradeSeed:true,compoundCeilingLimitY:5,externalClearance:()=>0});assert.equal(c.candidate,null);assert.equal(c.approach,null);compound++;
 }
}
console.log('FINAL_BUILDING_ACCESS_PASS',JSON.stringify({direct,flight,alternates,fixed,wet,compound}));

// R41: a provisional compound hall may evaluate its grade, but cannot use
// its grade fallback to relocate a reviewed facade. An identical unreviewed
// hall may choose the eligible alternate after raising the floor.
let fixedCompound=0,eligibleCompound=0;
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 const ring=[{e:-8,s:-7},{e:-8,s:7},{e:8,s:7},{e:8,s:-7}];
 for(const edge of [0,1,2,3]){
  const mapped:MappedEntrancePlan={status:'absent',note:'no mapped entrance'};
  const sampleElevation=(la:number,lo:number)=>Math.abs((lo-lon)*mx)<5&&Math.abs((la-lat)*my)<5?1.65:1;
  const externalClearance=(d:ReturnType<typeof createEntryDoor>)=>d.id.endsWith(':'+edge)?0:2;
  const base={id:'compound-fixed',name:'Reviewed hall',ring,preferredEdge:edge,mapped,floorY:1.15,ceilingY:3.9,lat,lon,my,mx,doorWidth:2,doorHeight:2.15,
   compoundGradeSeed:true,compoundCeilingLimitY:5,rankedEdges:[edge,(edge+1)%4],rankCompoundEdges:()=>[(edge+1)%4],sampleElevation,clear:()=>true,externalClearance};
  // Without the reviewed-facade restriction the dry raised hall is feasible.
  const allowed=resolveBuildingAccess({...base,allowAlternate:true});
  assert.ok(allowed.gradeApproved&&allowed.candidate&&allowed.approach,allowed.entryNote+' '+allowed.gradeNote);
  assert.equal(allowed.primaryEdge,(edge+1)%4);eligibleCompound++;
  // The same request must not relocate the fixed entrance through grade reconciliation.
  let rankedCalls=0;
  const denied=resolveBuildingAccess({...base,allowAlternate:false,rankCompoundEdges:()=>{rankedCalls++;return [(edge+1)%4];}});
  assert.equal(denied.primaryEdge,edge,'reviewed compound facade relocated by grade fallback');
  assert.equal(denied.gradeApproved,false);assert.equal(denied.approach,null);assert.equal(rankedCalls,0);fixedCompound++;
 }
}
console.log('FIXED_COMPOUND_ACCESS_PASS',JSON.stringify({fixedCompound,eligibleCompound}));
