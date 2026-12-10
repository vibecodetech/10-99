/**
 * File: tests/finite-short-barrier-contact.ts — short physical barrier parity.
 * Purpose: prevent an arbitrary segment-length cutoff from deleting collision
 * for real masonry, rail, seawall and vehicle-body faces.
 * Responsibilities: actual finite contact math, registry movement and camera
 * checks at multiple chart rotations, lengths and barrier kinds.
 * Non-responsibilities: full swept-capsule CCD, surveyed geometry, input loop,
 * vehicle dynamics, render or performance acceptance. Engineering layer.
 * Depends on finiteBarrierContact.ts, worldCollisionSystem.ts, localWgs84Metric.ts,
 * node:assert/strict. Consumer scripts/validateGeometry.mjs.
 * Local metres, WGS84 degrees/ASL; deterministic; no persistent writes or IO.
 * Invariants: short finite faces retain contact; no infinite line extension,
 * no collision above a face, zero-length geometry is not a physical wall.
 * Knowledge consolidated-repair-working.md; CHANGELOG.md. R41 candidate.
 */
import assert from 'node:assert/strict';
import {finiteBarrierContact} from '../src/planet/finiteBarrierContact.ts';
import {WorldCollisionSystem,type BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
let direct=0,endpoint=0,crossings=0,above=0,extension=0,camera=0;
for(const length of [.025,.05,.10,.19,.20,.50]){
 // Both a finite crossing and endpoint overlap are supported for tiny faces.
 const hit=finiteBarrierContact(-length/2,.7,length/2,.7,0,1.4,.34,true);
 assert.ok(hit&&Math.abs(hit.t-.5)<1e-10&&Math.abs(hit.ny-1)<1e-10);direct++;
 const radial=finiteBarrierContact(.1,.1,.1+length,.1,0,0,.34,false);
 assert.ok(radial&&radial.t===0&&radial.nx<0&&radial.ny<0);endpoint++;
 assert.equal(finiteBarrierContact(.7,.7,.7+length,.7,0,1.4,.34,true),null);
}
// Degenerate and malformed contacts cannot supply invented physical surfaces.
assert.equal(finiteBarrierContact(0,0,0,0,0,0,.34,true),null);
assert.throws(()=>finiteBarrierContact(0,0,NaN,1,0,0,.34,true));
assert.throws(()=>finiteBarrierContact(0,0,1,1,0,0,-1,true));
const kinds:BarrierSegmentCollider['kind'][]=['building_wall','bridge_railing','canal_railing','seawall','vehicle_body'];
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 for(const angle of [0,Math.PI/6,Math.PI/2,Math.PI]){
  const ux=Math.cos(angle),uz=Math.sin(angle);
  const geo=(along:number,out:number)=>({lat:lat-(along*uz+out*ux)/my,lon:lon+(along*ux-out*uz)/mx});
  for(const length of [.025,.05,.10,.19,.20,.50])for(const kind of kinds){
   const a=geo(-length/2,0),b=geo(length/2,0);
   const bar:BarrierSegmentCollider={lat1:a.lat,lon1:a.lon,lat2:b.lat,lon2:b.lon,baseElevM:1,topElevM:2.5,thicknessM:0,kind};
   const registry=new WorldCollisionSystem();
   registry.registerChunk({chunkId:'short',minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,strips:[],barriers:[bar],disks:[],buildings:[],culvertCount:0});
   // Horizontal movement crosses the actual short face, never its extension.
   const from=geo(0,.7),to=geo(0,-.7),blocked=registry.resolveHorizontalMovement(from.lat,from.lon,to.lat,to.lon,1,.34);
   assert.equal(blocked.blocked,true);assert.equal(blocked.hitKind,kind);crossings++;
   assert.equal(registry.resolveHorizontalMovement(from.lat,from.lon,to.lat,to.lon,3,.34).blocked,false);above++;
   const farA=geo(length/2+.6,.7),farB=geo(length/2+.6,-.7);
   assert.equal(registry.resolveHorizontalMovement(farA.lat,farA.lon,farB.lat,farB.lon,1,.34).blocked,false);extension++;
   // Camera and player contact agree at the actual finite face, not above it.
   assert.equal(registry.isCameraObstructed(lat,lon,1.5,.1),true);
   assert.equal(registry.isCameraObstructed(lat,lon,3,.1),false);camera+=2;
   registry.unregisterChunk('short');
  }
 }
}
console.log('FINITE_SHORT_BARRIER_CONTACT_PASS',JSON.stringify({direct,endpoint,crossings,above,extension,camera}));
