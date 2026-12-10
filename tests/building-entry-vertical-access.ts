/**
 * File: tests/building-entry-vertical-access.ts — finite threshold flight regression.
 * Purpose: reproduce the 6.8 m source-envelope entrance failure and prove the
 * full procedural residential plinth range fits when exterior space permits.
 * Responsibilities: tread count, physical rise, dry landing, exact mesh/support
 * triangle parity and finite side barriers; no source/terrain mutation or survey.
 * Dependencies: buildingEntryApproach.ts, buildingEntryApproachPlan.ts,
 * buildingDoorDefinition.ts, buildingAperture.ts, meshPrimitiveBuffers.ts,
 * buildingFoundationSkirt.ts, localWgs84Metric.ts, constants.ts, node:assert.
 * Consumer scripts/validateGeometry.mjs. Local east/up/south metres, WGS84 ASL.
 * Deterministic transient fixtures. Failure: nonzero assertion, no relaxed oracle.
 * Existing building-envelope-source-contract.ts and building-openings.ts retained.
 * Knowledge consolidated-repair-working.md; CHANGELOG v0.1.122-alpha R37.
 * Status: scoped numeric execution and native integration pending independently.
 */
import assert from 'node:assert/strict';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {createInteriorShell} from '../src/planet/buildingAperture.ts';
import {createEntryDoor,type DoorDefinition} from '../src/planet/buildingDoorDefinition.ts';
import {planEntryApproach,emitEntryApproach} from '../src/planet/buildingEntryApproach.ts';
import {createPosNormUvColBuf} from '../src/planet/meshPrimitiveBuffers.ts';
import {emitDryFoundationSkirt} from '../src/planet/buildingFoundationSkirt.ts';
import type {SurfaceStripCollider,BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';

// Independent ray in the construction plane. Read actual triangle positions,
// exclude vertical faces and choose the highest intersected physical surface.
function topAt(pos:readonly number[],x:number,z:number):number|null{
 let top=-Infinity;
 for(let i=0;i<pos.length;i+=9){
  const [ax,ay,az,bx,by,bz,cx,cy,cz]=pos.slice(i,i+9);
  const den=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
  if(Math.abs(den)<1e-12)continue;
  const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/den;
  const v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/den;
  const w=1-u-v;
  if(Math.min(u,v,w)>=-1e-9)top=Math.max(top,u*ay+v*by+w*cy);
 }
 return Number.isFinite(top)?top:null;
}
let plans=0,meshProbes=0,foundationProbes=0,negativeControls=0,slopeControls=0,sideBarrierControls=0;
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 const ring=[{e:-8,s:-7},{e:-8,s:7},{e:8,s:7},{e:8,s:-7}];
 const sample=()=>1.5;
 const witness=.7414843176677822; // exact R36 fixture hash-derived plinth
 // The legacy 4 x .18 m maximum cannot span this flat dry entrance.
 assert.ok(witness>4*.18&&witness<5*.18);
 for(const edge of [0,1,2,3])for(const plinth of [.58,.65,.70,.72,witness,.75,.78,.82]){
  const shell=createInteriorShell(ring,edge,1.5+plinth,1.5+plinth+2.75,lat,lon,my,mx,'Fixture',1.06,2.15);
  assert.ok(shell);const d=createEntryDoor('fixture',ring,shell);
  const plan=planEntryApproach(d,2,sample,()=>true);assert.ok(plan,`dry plinth ${plinth}, edge ${edge}`);
  assert.ok(plan.rise<=.18&&plan.rise>=.06);
  assert.ok(plan.depth+.08<=2&&Math.abs(plan.depth-.36*plan.count)<1e-12);
  assert.equal(plan.count,plinth<.72?4:5);
  assert.ok(Math.abs(plan.baseY+plan.count*plan.rise-d.floorY)<1e-12);plans++;
  // Actual emitter, not predicted dimensions: compare independent rays at
  // each tread and fractional width to separately reconstructed support data.
  const buf=createPosNormUvColBuf(),strips:SurfaceStripCollider[]=[],barriers:BarrierSegmentCollider[]=[];
  emitEntryApproach(buf,strips,barriers,d,plan);assert.equal(strips.length,plan.count);
  const toLocal=([la,lo,asl]:readonly[number,number,number])=>{
   const x=(lo-lon)*mx,z=-(la-lat)*my;
   return [x,asl-(x*x+z*z)/(2*WGS84_MEAN_RADIUS),z];
  };
  const support=strips.flatMap(s=>s.triangles!.flatMap(t=>t.flatMap(toLocal)));
  const point=(along:number,out:number)=>({x:d.hinge.e+d.ux*along-d.uz*out,z:d.hinge.s+d.uz*along+d.ux*out});
  let previous=plan.baseY;
  for(let i=plan.count-1;i>=0;i--){
   const expected=d.floorY-i*plan.rise;
   assert.ok(expected-previous<=.18+1e-10);previous=expected;
   for(const along of [.1,.5,.9])for(const fraction of [.15,.5,.85]){
    const p=point(along*d.width,(i+fraction)*.36),rendered=topAt(buf.pos,p.x,p.z),physical=topAt(support,p.x,p.z);
    assert.ok(rendered!==null&&physical!==null);
    assert.ok(Math.abs(rendered-expected)<1e-8&&Math.abs(physical-rendered)<1e-6);meshProbes++;
   }
  }
  assert.ok(Math.abs(previous-d.floorY)<1e-12);
  const outside=point(d.width/2,plan.depth+.02);assert.equal(topAt(buf.pos,outside.x,outside.z),null);assert.equal(topAt(support,outside.x,outside.z),null);
  // Measure finite side barriers against the actual tread stations. They
  // must never span across the open flight or project beyond the run.
  const localAlong=(la:number,lo:number)=>((lo-lon)*mx-d.hinge.e)*d.ux+(-(la-lat)*my-d.hinge.s)*d.uz;
  const localOut=(la:number,lo:number)=>-((lo-lon)*mx-d.hinge.e)*d.uz+(-(la-lat)*my-d.hinge.s)*d.ux;
  for(const w of barriers){
   const a=localAlong(w.lat1,w.lon1),b=localAlong(w.lat2,w.lon2);
   const u=localOut(w.lat1,w.lon1),v=localOut(w.lat2,w.lon2);
   assert.ok(Math.abs(a-b)<1e-6&&(Math.abs(a)<1e-6||Math.abs(a-d.width)<1e-6));
   assert.ok(u>=-1e-6&&v<=plan.depth+1e-6&&Math.abs(v-u-.36)<1e-6);
   const i=Math.round(u/.36),expected=d.floorY-i*plan.rise;
   assert.ok(Math.abs(toLocal([w.lat1,w.lon1,w.topElevM])[1]-expected)<1e-6);
   assert.ok(Math.abs(toLocal([w.lat2,w.lon2,w.endTopElevM!])[1]-expected)<1e-6);
   sideBarrierControls++;
  }
  // Foundation wall segments never fill the entrance or obstruct the treads.
  const foundation=createPosNormUvColBuf(),walls:BarrierSegmentCollider[]=[];
  const result=emitDryFoundationSkirt(foundation,walls,ring,shell,sample);assert.ok(result.emitted>0);
  const along=(la:number,lo:number)=>((lo-lon)*mx-d.hinge.e)*d.ux+(-(la-lat)*my-d.hinge.s)*d.uz;
  const outward=(la:number,lo:number)=>-((lo-lon)*mx-d.hinge.e)*d.uz+(-(la-lat)*my-d.hinge.s)*d.ux;
  for(const w of walls){
   const a=outward(w.lat1,w.lon1),b=outward(w.lat2,w.lon2);
   if(Math.abs(a)<1e-6&&Math.abs(b)<1e-6){
    const u=along(w.lat1,w.lon1),v=along(w.lat2,w.lon2);
    assert.ok(Math.max(u,v)<=-.12+1e-6||Math.min(u,v)>=d.width+.12-1e-6);foundationProbes++;
   }
  }
 }
 // Preserve legacy-positive rising exterior grade: local near rise .65 m,
 // but a rising landing permits a safe three-riser flight in a 1.2 m run.
 const slopeDoor=createEntryDoor('slope',ring,createInteriorShell(ring,0,2.15,5,lat,lon,my,mx,'Slope',1.06,2.15)!);
 const rising=(_la:number,lo:number)=>1.5+Math.max(0,-8-(lo-lon)*mx-.35)*.25;
 const slopePlan=planEntryApproach(slopeDoor,1.2,rising,()=>true);
 assert.ok(slopePlan);assert.equal(slopePlan.count,3);assert.ok(slopePlan.rise<=.18);slopeControls++;
 // Rejection controls exercise the same actual 6.8 m building witness.
 const shell=createInteriorShell(ring,0,1.5+witness,5,lat,lon,my,mx,'Fixture',1.06,2.15)!;
 const d=createEntryDoor('fixture',ring,shell);
 const reject=(door:DoorDefinition,clearance:number,terrain:(a:number,b:number)=>number,clear:(e:number,z:number)=>boolean)=>{
  assert.equal(planEntryApproach(door,clearance,terrain,clear),null);negativeControls++;
 };
 reject(d,1.87,sample,()=>true); // fifth tread plus landing requires 1.88 m
 reject(d,2,()=>-.1,()=>true);reject(d,2,()=>NaN,()=>true);
 reject(d,2,sample,()=>false);reject(d,NaN,sample,()=>true);
 reject({...d,floorY:2.45},2,sample,()=>true); // >.90 m, no sixth tread within budget
 reject(d,2,sample,(e)=>e>=-9.84); // obstructed landing, unobstructed treads
 reject(d,2,sample,(_e,z)=>z<d.hinge.s+d.width-.001); // blocked exact edge
 reject(d,2,(_la,lo)=>(lo-lon)*mx<-9.84?-.1:1.5,()=>true); // wet landing
 reject(d,2,(la,lo)=>(lo-lon)*mx<-9.84&&-(la-lat)*my>0?1.8:1.5,()=>true); // excessive landing cross slope
}
console.log('ENTRY_VERTICAL_ACCESS_PASS',JSON.stringify({plans,meshProbes,foundationProbes,negativeControls,slopeControls,sideBarrierControls}));
