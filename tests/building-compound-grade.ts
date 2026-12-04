/**
 * File: tests/building-compound-grade.ts — actual archived hotel grade regression.
 * Engineering test, read-only, no geometry emission or survey. Depends on
 * node:fs/assert, civilFootprintGeometry.ts, buildingGroundDatum.ts,
 * buildingAperture.ts, buildingInteriorGrade.ts, buildingAlternateEntry.ts,
 * buildingAccessResolution.ts (R40 actual final admission),
 * buildingFoundationPlan.ts and ../constants.ts (R41 actual foundation contact),
 * buildingStreetFrontage.ts, buildingRoadClearance.ts, propBuildingClearance.ts,
 * geospatialPipeline.ts, narcoHydrology.ts, narcoElevationGrid.ts.
 * Consumer validateGeometry.mjs; local metres, WGS84 degrees; deterministic.
 * Actual original pack/DEM, controlled flat and negative cases; no runtime acceptance.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.117-alpha.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {civilArea} from '../src/planet/civilFootprintGeometry.ts';
import {buildingGroundDatum} from '../src/planet/buildingGroundDatum.ts';
import {createInteriorShell,doorInterval} from '../src/planet/buildingAperture.ts';
import {resolveInteriorGrade} from '../src/planet/buildingInteriorGrade.ts';
import {resolveBuildingAccess} from '../src/planet/buildingAccessResolution.ts';
import {planDryFoundation} from '../src/planet/buildingFoundationPlan.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import {resolveAlternateBuildingEntry} from '../src/planet/buildingAlternateEntry.ts';
import {buildStreetFrontageRanker} from '../src/planet/buildingStreetFrontage.ts';
import {buildFacadeClearance} from '../src/planet/buildingRoadClearance.ts';
import {buildPropBuildingClearance} from '../src/planet/propBuildingClearance.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {narcoHydrology} from '../src/world/narcoHydrology.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const base='public/narco-world/regions/belize/';
const pack=JSON.parse(fs.readFileSync(base+'chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const chunk=pack.bz_r90_c58,hotel=chunk.buildings.find(b=>b.id==='b_295732805');assert.ok(hotel);
const lat=(chunk.bounds.minLat+chunk.bounds.maxLat)/2,lon=(chunk.bounds.minLon+chunk.bounds.maxLon)/2,my=111132,mx=111320*Math.cos(lat*Math.PI/180);
const ring=hotel.footprint.slice(0,-1).map(([a,b])=>({e:(b-lon)*mx,s:-(a-lat)*my}));
if(civilArea(ring.map(p=>({x:p.e,z:p.s})))>0)ring.reverse();
// The exact large hotel ring must fit a bounded dry flat sampling budget.
const flat=buildingGroundDatum(hotel,lat,lon,my,mx,{sampleElevation:()=>1.5});assert.ok(flat);
const flatShell=createInteriorShell(ring,9,flat.localY+.12,flat.localY+.12+3.25,lat,lon,my,mx,hotel.name,2,2.35);assert.ok(flatShell);
assert.equal(resolveInteriorGrade(ring,flatShell,()=>1.5).status,'clear');
// Load actual archived surface sources; no replacement terrain or synthetic elevations.
for(const id of ['belize','belize_city'] as const){
 const bytes=fs.readFileSync(base+'elevation_'+id+'.bin');
 const grid=parseNarcoElevationBinary(id,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));assert.ok(grid);
 if(id==='belize')narcoElevationGrid.setNationalGrid(grid);else narcoElevationGrid.setCityInsetGrid(grid);
}
narcoHydrology.ingestOverview(JSON.parse(fs.readFileSync(base+'overview_vectors.json','utf8')));
for(const c of Object.values(pack).filter(c=>Math.abs(c.row-chunk.row)<=1&&Math.abs(c.col-chunk.col)<=1))narcoHydrology.ingestChunk(c);
const pipe=new GeospatialPipeline(),sampleElevation=(a:number,b:number)=>pipe.sampleElevation(a,b);
const datum=buildingGroundDatum(hotel,lat,lon,my,mx,pipe);assert.ok(datum);
const floor=datum.localY+.12,ceiling=floor+3.25;
const shell=createInteriorShell(ring,9,floor,ceiling,lat,lon,my,mx,hotel.name,2,2.35);assert.ok(shell);
const ranked=buildStreetFrontageRanker(chunk.roads,lat,lon,my,mx)(ring,3.2),external=buildFacadeClearance(chunk.roads,lat,lon,my,mx,true),clear=buildPropBuildingClearance([hotel],lat,lon,my,mx);
let attempted=0;
const hall={ceilingLimitY:floor+6,resolve:(floorY:number,ceilingY:number)=>{
 attempted++;
 return resolveAlternateBuildingEntry({id:hotel.id,ring,preferred:shell.entryEdge,floorY,ceilingY,lat,lon,my,mx,name:hotel.name,doorWidth:2,doorHeight:2.35,sampleElevation,
  clear:(e,z)=>clear(e,z,.025,hotel.id),externalClearance:d=>external(d.hinge.e+d.ux*d.width/2,d.hinge.s+d.uz*d.width/2,d.ux,d.uz,d.width/2),approachFor:()=>null,rankedEdges:ranked})?.shell??null;
}};
const result=resolveInteriorGrade(ring,shell,sampleElevation,()=>false,hall);
assert.equal(result.status,'raised',result.note);assert.equal(attempted,1);assert.ok(ranked.includes(result.shell.entryEdge));assert.notEqual(result.shell.entryEdge,shell.entryEdge);
assert.ok(result.shell.floorY>floor&&result.shell.floorY-floor<=.8);assert.ok(result.shell.ceilingY-result.shell.floorY>=2.65-1e-8);
assert.equal(resolveInteriorGrade(ring,result.shell,sampleElevation).status,'clear');
// Infeasible ceilings and wet/invalid terrain must never invoke the access planner.
assert.equal(resolveInteriorGrade(ring,shell,sampleElevation,()=>false,{...hall,ceilingLimitY:ceiling}).status,'unresolved');
assert.equal(resolveInteriorGrade(ring,shell,()=>-1,()=>false,hall).status,'unresolved');
assert.equal(resolveInteriorGrade(ring,shell,()=>NaN,()=>false,hall).status,'unresolved');
assert.equal(attempted,1);
console.log('Actual hotel grade',JSON.stringify({samples:result.sampleCount,wet:result.wetCount,floorRaiseM:result.shell.floorY-floor,entryEdge:result.shell.entryEdge,headroomM:result.shell.ceilingY-result.shell.floorY}));

// Exercise the exact final access orchestrator used by the detailed builder,
// not only the isolated historical grade callback. Preserve all earlier assertions.
const access=resolveBuildingAccess({id:hotel.id,name:hotel.name,ring,preferredEdge:shell.entryEdge,
 mapped:{status:'absent',note:'no mapped entrance'},floorY:floor,ceilingY:ceiling,
 lat,lon,my,mx,doorWidth:2,doorHeight:2.35,compoundGradeSeed:true,compoundCeilingLimitY:floor+6,
 allowAlternate:true,rankedEdges:[],rankCompoundEdges:()=>ranked,sampleElevation,
 clear:(e,z)=>clear(e,z,.025,hotel.id),externalClearance:d=>external(d.hinge.e+d.ux*d.width/2,d.hinge.s+d.uz*d.width/2,d.ux,d.uz,d.width/2)});
assert.ok(access.gradeApproved&&access.candidate,access.entryNote+' '+access.gradeNote);
assert.ok(access.candidate.floorY>=floor&&access.candidate.floorY-floor<=.8);
assert.ok(access.candidate.ceilingY<=floor+6&&access.candidate.ceilingY-access.candidate.floorY>=2.65-1e-8);
console.log('ACTUAL_COMPOUND_FINAL_ACCESS_PASS',JSON.stringify({edge:access.primaryEdge,floorRaiseM:access.candidate.floorY-floor,headroomM:access.candidate.ceilingY-access.candidate.floorY,entrySteps:access.approach?.count??0}));

// R41: independently measure the actual dry foundation plan for the final
// admitted hall, including the original mapped footprint and terrain datum.
const foundation=planDryFoundation(ring,access.candidate,sampleElevation);
assert.equal(foundation.budgetLimited,false,'actual hotel foundation exceeded contact budget');
assert.ok(foundation.segments.length>0,'actual dry foundation lost');
let foundationChecks=0;
for(const {a,b} of foundation.segments){
 // Compare the approved endpoints, midpoint and independent <=.10m probes against the actual archived
 // DEM and hydrology source, not a manufactured flat datum.
 const n=Math.max(2,Math.ceil(Math.hypot(b.point.e-a.point.e,b.point.s-a.point.s)/.10));
 for(const t of [...new Set([0,.5,1,...Array.from({length:n+1},(_,i)=>i/n)])]){
  const e=a.point.e+(b.point.e-a.point.e)*t,z=a.point.s+(b.point.s-a.point.s)*t;
  const asl=sampleElevation(lat-z/my,lon+e/mx),ground=asl-(e*e+z*z)/(2*WGS84_MEAN_RADIUS);
  const bottom=a.bottomY+(b.bottomY-a.bottomY)*t;
  assert.ok(Number.isFinite(asl)&&asl>=0,'foundation bridges a sampled wet/invalid segment');
  assert.ok(foundation.topY-ground<=1.2+1e-6,'foundation exceeds dry gap budget');
  assert.ok(bottom<=ground+1e-5,'foundation floats above actual grade');foundationChecks++;
 }
}
console.log('ACTUAL_COMPOUND_FOUNDATION_PASS',JSON.stringify({faces:foundation.segments.length,grounded:foundation.grounded,unresolved:foundation.unresolved,samples:foundation.sampleCount,foundationChecks}));

// Independently measure eligible exposed perimeter, including intervals the
// planner might have omitted entirely. Preserve the physical aperture margin.
let exposedChecks=0,missingFaces=0;
const covered=(e:number,z:number)=>foundation.segments.some(({a,b})=>{
 const dx=b.point.e-a.point.e,dz=b.point.s-a.point.s,len2=dx*dx+dz*dz;
 if(len2<=1e-12)return false;
 const t=((e-a.point.e)*dx+(z-a.point.s)*dz)/len2;
 return t>=-1e-6&&t<=1+1e-6&&Math.hypot(e-a.point.e-t*dx,z-a.point.s-t*dz)<1e-6;
});
for(let i=0;i<ring.length;i++){
 const a=ring[i],b=ring[(i+1)%ring.length],dx=b.e-a.e,dz=b.s-a.s,len=Math.hypot(dx,dz);
 const d=i===access.candidate.entryEdge?doorInterval(len,access.candidate.doorWidth,access.candidate.doorCenterM):null;
 const spans=d?[[0,d.start-.12],[d.end+.12,len]]:[[0,len]];
 for(const [start,end] of spans){
  const n=Math.ceil((end-start)/.10);
  for(let j=0;j<n;j++){
   const station=start+(end-start)*(j+.5)/n,e=a.e+dx*station/len,z=a.s+dz*station/len;
   const asl=sampleElevation(lat-z/my,lon+e/mx),gap=foundation.topY-asl+(e*e+z*z)/(2*WGS84_MEAN_RADIUS);
   if(asl<0||!Number.isFinite(asl)||gap<=.025||gap>1.2)continue;
   exposedChecks++;if(!covered(e,z))missingFaces++;
  }
 }
}
assert.ok(exposedChecks>0);assert.equal(missingFaces,0,'eligible actual dry foundation perimeter missing');
console.log('ACTUAL_COMPOUND_FOUNDATION_COVERAGE_PASS',JSON.stringify({exposedChecks,missingFaces}));
