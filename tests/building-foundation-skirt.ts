/**
 * File: tests/building-foundation-skirt.ts — finite foundation gap regression.
 * Engineering layer; synthetic shell, dry/wet/buried/high-grade fixtures.
 * Depends on node:assert/strict, buildingFoundationSkirt.ts, buildingInteriorShell.ts,
 * chunkGeometryUtils.ts, worldCollisionSystem.ts. Consumer validateGeometry.mjs.
 * Metres, WGS84 degrees, ASL. No IO, no surveyed building/terrain claim.
 * Invariants: mesh below shell, no foundation at entrance, finite collider
 * matching emitted faces, wet/high gaps are not filled. Issue #1; CI pending.
 */
import assert from 'node:assert/strict';
import {emitDryFoundationSkirt} from '../src/planet/buildingFoundationSkirt.ts';
import {createInteriorShell} from '../src/planet/buildingInteriorShell.ts';
import {createPosNormUvColBuf} from '../src/planet/chunkGeometryUtils.ts';
import type {BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
for(const [lat,lon] of [[17.5,-88.2],[-33,151]]){
 const my=111132,mx=111320*Math.cos(lat*Math.PI/180),ring=[{e:0,s:0},{e:0,s:10},{e:8,s:10},{e:8,s:0}];
 const shell=createInteriorShell(ring,0,1.7,4.8,lat,lon,my,mx,'Fixture',1.4,2.2);assert.ok(shell);
 const buf=createPosNormUvColBuf(),barriers:BarrierSegmentCollider[]=[];
 const result=emitDryFoundationSkirt(buf,barriers,ring,shell,()=>1);
 assert.ok(result.emitted>0);assert.equal(result.emitted,barriers.length);
 assert.equal(buf.pos.length,barriers.length*18);
 for(let i=0;i<barriers.length;i++){
  const b=barriers[i],offset=i*18;
  for(const [j,la,lo,asl] of [[0,b.lat1,b.lon1,b.baseElevM],[3,b.lat2,b.lon2,b.endBaseElevM!],[6,b.lat2,b.lon2,b.endTopElevM!]]){
   const e=(lo-lon)*mx,z=-(la-lat)*my;
   assert.ok(Math.abs(buf.pos[offset+j]-e)<.0001&&Math.abs(buf.pos[offset+j+2]-z)<.0001);
   assert.ok(Math.abs(buf.pos[offset+j+1]+(e*e+z*z)/(2*WGS84_MEAN_RADIUS)-asl)<.0001);
  }
  if(Math.abs(b.lon1-lon)<1e-10&&Math.abs(b.lon2-lon)<1e-10){
   const z1=(lat-b.lat1)*my,z2=(lat-b.lat2)*my;
   assert.ok(Math.max(z1,z2)<=4.18+1e-6||Math.min(z1,z2)>=5.82-1e-6,'foundation crosses door aperture');
  }
 }
 for(const sample of [()=>-1,()=>NaN,()=>2,()=>.1]){
  const out=createPosNormUvColBuf(),bars:BarrierSegmentCollider[]=[];
  assert.equal(emitDryFoundationSkirt(out,bars,ring,shell,sample).emitted,0);
  assert.equal(out.pos.length,0);assert.equal(bars.length,0);
 }
}
console.log('Dry foundation mesh/barrier and entrance/wet negative regression PASS');
