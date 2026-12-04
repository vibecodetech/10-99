/**
 * File: tests/building-foundation-continuity.ts — dry sloping foundation contact.
 * Purpose: independently verify finite skirt mesh/barrier coverage across mixed
 * grounded/exposed, depressed, wet and excessive-gap terrain profiles.
 * Responsibilities: deterministic synthetic fixture probes; not survey, soil,
 * continuous terrain truth, renderer, or player traversal acceptance.
 * Layer engineering; depends on buildingFoundationSkirt.ts, buildingAperture.ts,
 * meshPrimitiveBuffers.ts, worldCollisionSystem.ts, localWgs84Metric.ts,
 * constants.ts and node:assert/strict. Consumer scripts/validateGeometry.mjs.
 * Units local metres, WGS84 degrees, ASL. No IO or world asset changes.
 * Failed coverage, mesh parity or protected-opening assertions fail validation.
 * Knowledge consolidated-repair-working.md; CHANGELOG.md. R41 candidate.
 */
import assert from 'node:assert/strict';
import {emitDryFoundationSkirt} from '../src/planet/buildingFoundationSkirt.ts';
import {createInteriorShell} from '../src/planet/buildingAperture.ts';
import {createPosNormUvColBuf} from '../src/planet/meshPrimitiveBuffers.ts';
import {WorldCollisionSystem,type BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
let slope=0,depression=0,wet=0,oversize=0,invalid=0,meshChecks=0,apertureChecks=0,collisionChecks=0,aboveChecks=0,doorChecks=0,budgetChecks=0,flatFaces=0;
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 for(const angle of [0,Math.PI/6,Math.PI/2,Math.PI]){
  const ux=Math.cos(angle),uz=Math.sin(angle),cx=31.9,cz=-32.1;
  const world=(e:number,s:number)=>({e:cx+e*ux-s*uz,s:cz+e*uz+s*ux});
  const local=(la:number,lo:number)=>{
   const x=(lo-lon)*mx,z=-(la-lat)*my;
   return {e:(x-cx)*ux+(z-cz)*uz,s:-(x-cx)*uz+(z-cz)*ux,curve:(x*x+z*z)/(2*WGS84_MEAN_RADIUS)};
  };
  const ring=[world(-8,-7),world(-8,7),world(8,7),world(8,-7)];
  const shell=createInteriorShell(ring,0,1.7,4.8,lat,lon,my,mx,'Slope fixture',1.4,2.2)!;
  const top=shell.floorY-.15;
  const sample=(profile:(e:number,s:number)=>number)=>(la:number,lo:number)=>{
   const p=local(la,lo);return profile(p.e,p.s)+p.curve;
  };
  // Decode actual collider vertices independently; compare against the mesh
  // and sample at interior stations rather than accepting a planner's claims.
  const check=(profile:(e:number,s:number)=>number)=>{
   const buf=createPosNormUvColBuf(),bars:BarrierSegmentCollider[]=[];
   const result=emitDryFoundationSkirt(buf,bars,ring,shell,sample(profile));
   assert.equal(result.emitted,bars.length);assert.equal(buf.pos.length,bars.length*18);
   for(const [i,b] of bars.entries()){
    const p=local(b.lat1,b.lon1),q=local(b.lat2,b.lon2);
    const py=b.baseElevM-p.curve,qy=b.endBaseElevM!-q.curve;
    const m=(n:number)=>buf.pos[i*18+n];
    for(const [n,la,lo,y] of [[0,b.lat1,b.lon1,py],[3,b.lat2,b.lon2,qy],[6,b.lat2,b.lon2,top],[9,b.lat1,b.lon1,py],[12,b.lat2,b.lon2,top],[15,b.lat1,b.lon1,top]]){
     assert.ok(Math.abs(m(n)-(lo-lon)*mx)<1e-6&&Math.abs(m(n+2)+(la-lat)*my)<1e-6&&Math.abs(m(n+1)-y)<1e-6,'mesh/barrier divergence');meshChecks++;
    }
    // Dry mixed-grade closure must not extend below the validated gap limit
    // or cross the preserved door interval on the owning wall.
    if(Math.abs(p.e+8)<1e-5&&Math.abs(q.e+8)<1e-5){
     assert.ok(Math.max(p.s,q.s)<=-.82+1e-6||Math.min(p.s,q.s)>=.82-1e-6);apertureChecks++;
    }
   }
   const probe=(e:number)=>{
    for(const b of bars){
     const p=local(b.lat1,b.lon1),q=local(b.lat2,b.lon2);
     if(Math.abs(p.s-7)>1e-6||Math.abs(q.s-7)>1e-6||e<Math.min(p.e,q.e)-1e-6||e>Math.max(p.e,q.e)+1e-6)continue;
     const t=Math.max(0,Math.min(1,(e-p.e)/(q.e-p.e)));
     return {bottom:(b.baseElevM-p.curve)*(1-t)+(b.endBaseElevM!-q.curve)*t,top};
    }
    return null;
   };
   return {probe,result,bars};
  };
  const slopeProfile=(e:number)=>.95+(e+8)*.05;
  const a=check(slopeProfile);
  // Old 2.667m segment was discarded because one end was grounded, leaving
  // this genuinely exposed wall section open. A clipped dry section must exist.
  const onSlope=a.probe(3.1);assert.ok(onSlope,'exposed mixed-grade foundation missing');
  assert.ok(onSlope.bottom<=slopeProfile(3.1)+1e-6);assert.equal(a.probe(7),null);slope++;
  const valley=(e:number)=>1.4-.3*Math.max(0,1-Math.abs(e+20/3)/.6);
  const b=check(valley);const low=b.probe(-20/3);assert.ok(low,'dry depression foundation missing');
  assert.ok(low.bottom<=valley(-20/3)+.015,'foundation floats over dry depression');depression++;
  // Actual runtime contact across the recovered low foundation segment.
  const registry=new WorldCollisionSystem();
  registry.registerChunk({chunkId:'foundation',minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,
   strips:[],barriers:b.bars,disks:[],buildings:[],culvertCount:0});
  const geo=(e:number,s:number)=>{const p=world(e,s);return {lat:lat-p.s/my,lon:lon+p.e/mx};};
  const from=geo(-20/3,7.6),to=geo(-20/3,6.4),height=valley(-20/3)+local(to.lat,to.lon).curve;
  const hit=registry.resolveHorizontalMovement(from.lat,from.lon,to.lat,to.lon,height,.34);
  assert.equal(hit.blocked,true);assert.equal(hit.hitKind,'building_wall');collisionChecks++;
  assert.equal(registry.resolveHorizontalMovement(from.lat,from.lon,to.lat,to.lon,top+.25,.34).blocked,false);aboveChecks++;
  const outside=geo(-8.6,0),inside=geo(-7.4,0);
  assert.equal(registry.resolveHorizontalMovement(outside.lat,outside.lon,inside.lat,inside.lon,1.1,.34).blocked,false);doorChecks++;
  registry.unregisterChunk('foundation');
  // Flat contact stays compact (<=3m faces) despite denser validation probes.
  const flat=check(()=>1.2);assert.ok(flat.bars.length<=24, 'unnecessary flat foundation tessellation');flatFaces+=flat.bars.length;
  // Oversized sampling requests are explicitly rejected before any writes.
  const huge=[world(-1000,-1000),world(-1000,1000),world(1000,1000),world(1000,-1000)];
  const hugeShell=createInteriorShell(huge,0,1.7,4.8,lat,lon,my,mx,'Large fixture',1.4,2.2)!;
  const empty=createPosNormUvColBuf(),noBars:BarrierSegmentCollider[]=[];
  const limited=emitDryFoundationSkirt(empty,noBars,huge,hugeShell,sample(()=>1.2));
  assert.equal(limited.budgetLimited,true);assert.equal(limited.emitted,0);assert.equal(empty.pos.length,0);assert.equal(noBars.length,0);budgetChecks++;
  // Invalid, submerged and excessive gaps cannot be bridged; neighboring
  // finite dry sections must remain present instead of a whole-wall deletion.
  for(const [bad,kind] of [[-.5,'wet'],[.1,'oversize'],[NaN,'invalid']] as const){
   const profile=(e:number,s:number)=>Math.abs(s-7)<.01&&Math.abs(e+2)<.24?bad:1.2;
   const c=check(profile);assert.equal(c.probe(-2),null,kind+' gap was bridged');
   assert.ok(c.probe(-3)&&c.probe(-1),kind+' destroyed neighboring dry wall');
   if(kind==='wet')wet++;else if(kind==='oversize')oversize++;else invalid++;
  }
 }
}
console.log('FOUNDATION_CONTINUITY_PASS',JSON.stringify({slope,depression,wet,oversize,invalid,meshChecks,apertureChecks,collisionChecks,aboveChecks,doorChecks,budgetChecks,flatFaces}));
