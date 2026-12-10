/**
 * File: tests/local-terrain-scale.ts — independent local mesh scale fixtures.
 * Purpose: verify actual emitted terrain positions and sampling at physical
 * offsets, including polar and antimeridian anchors.
 * Responsibilities: ellipsoid surface, width, elevation, immutable rebuild,
 * infrastructure seating, invalid inputs and old-clamp negative control.
 * Non-responsibilities: real DEM accuracy, water mask pixel or browser acceptance.
 * Layer: deterministic engineering test; temporary geometry only.
 * Depends on: src/planet/localTerrainFrame.ts, microTerrainGeometry.ts,
 * chunkGeodeticProjection.ts, src/geodesy/wgs84.ts, src/types.ts, three,
 * node:assert/strict. Consumer: scripts/validateGeometry.mjs.
 * Units: ECEF/ENU metres, degrees, elevations under existing datum contract.
 * Failure: assertions propagate; no threshold weakening or source writes.
 * Knowledge: geodesy-physics.md, planetary-continuity.md; CHANGELOG.md.
 * Status: implemented, CI pending.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {LocalTerrainFrame} from '../src/planet/localTerrainFrame.ts';
import {rebuildMicroTerrainGeometry} from '../src/planet/microTerrainGeometry.ts';
import {ChunkGeodeticProjection} from '../src/planet/chunkGeodeticProjection.ts';
import {geodeticToEcef} from '../src/geodesy/wgs84.ts';
import type {TerrainSample} from '../src/types.ts';

// Independent WGS84 ellipsoid constants and reference axes.
const a=6378137,b=6356752.314245179;
const terrain=(elevationMeters:number):TerrainSample=>({
 elevationMeters,isLand:elevationMeters>=0,landMask:1,biome:'urban_coastal',
 colorR:.25,colorG:.5,colorB:.75,temperatureC:0,moisture:0,vegetationDensity:0,
 provenance:'procedural-detail'
});
const makeGeometry=()=>{
 const g=new THREE.PlaneGeometry(620,620,2,2);g.rotateX(-Math.PI/2);
 const p=g.getAttribute('position'),grid=new Float32Array(p.count*2);
 for(let i=0;i<p.count;i++){grid[i*2]=p.getX(i);grid[i*2+1]=p.getZ(i);}
 g.setAttribute('aMicroXZ',new THREE.BufferAttribute(grid,2));
 g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(p.count*3),3));
 return g;
};
for(const [lat,lon] of [[0,0],[17.4956,-88.187],[60,30],[89,45],[-89,-45],
 [90,0],[-90,0],[0,179.9999]]){
 const frame=new LocalTerrainFrame(lat,lon),g=makeGeometry();
 const grid=g.getAttribute('aMicroXZ'),original=Array.from(grid.array);
 let samples=0;
 rebuildMicroTerrainGeometry(g,frame,(la,lo)=>{
  assert.ok(Math.abs(la)<=90&&Math.abs(lo)<=180);
  const p=geodeticToEcef(la,lo,0);
  assert.ok(Math.abs((p.x*p.x+p.y*p.y)/(a*a)+p.z*p.z/(b*b)-1)<1e-12);
  samples++;return terrain(0);
 });
 const pos=g.getAttribute('position');
 assert.equal(samples,9);
 for(let i=0;i<pos.count;i++){
  // Actual rendered mesh coordinates must retain the intended local span,
  // including extreme latitudes; the old clamp compressed these vertices.
  assert.ok(Math.abs(pos.getX(i)-grid.getX(i))<.0001);
  assert.ok(Math.abs(pos.getZ(i)-grid.getY(i))<.0001);
  assert.ok(pos.getY(i)<=.00001&&pos.getY(i)>-.02);
 }
 const first=Array.from(pos.array);
 rebuildMicroTerrainGeometry(g,frame,()=>terrain(0));
 assert.deepEqual(Array.from(pos.array),first);
 assert.deepEqual(Array.from(grid.array),original);
 assert.ok(g.boundingBox&&g.boundingSphere);
 // Independent reconstruction of the sampled center, including actual
 // support seating on dry land; negative bathymetry is never raised.
 rebuildMicroTerrainGeometry(g,frame,()=>terrain(3),()=>2);
 assert.ok(Math.abs(pos.getY(4)-1.92)<.00001);
 rebuildMicroTerrainGeometry(g,frame,()=>terrain(-4),()=>2);
 assert.ok(Math.abs(pos.getY(4)+4)<.00001);
 g.dispose();
}
const frame=new LocalTerrainFrame(0,179.9999);
assert.ok(frame.coordinate(310,0).lonDeg<0);
assert.throws(()=>frame.coordinate(1001,0),RangeError);
assert.throws(()=>frame.coordinate(NaN,0),RangeError);
assert.throws(()=>new LocalTerrainFrame(91,0),RangeError);
// Negative control: the former 12000 m/degree clamp at 89° reduced a
// 310 m east offset to approximately 50 m in the rendered tangent plane.
const legacy=new ChunkGeodeticProjection(89,0,111132,12000),p={x:0,y:0,z:0};
legacy.point(310,-310*310/(2*6371008.8),0,p);
assert.ok(p.x<60&&p.x>40);
console.log('Local terrain physical chart PASS: actual 620 m mesh, poles/seam, repeatability and support seating; DEM datum and visual handover remain open.');
