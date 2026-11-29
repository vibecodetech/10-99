/**
 * File: tests/local-physical-offsets.ts — local displacement and spawn scale.
 * Purpose: independent ECEF metre and geographic radius acceptance for
 * character candidate search and vehicle displacement.
 * Responsibilities: equator/Belize/high latitude/poles/antimeridian,
 * fixed-center spawn policy, collider preference, explicit altitude bypass.
 * Non-responsibilities: real terrain survey, browser locomotion or polar
 * collision topology; fixtures are synthetic.
 * Layer: geometry regression; pure transient values and injected queries.
 * Depends on: src/geodesy/localEnuOffset.ts, src/geodesy/wgs84.ts,
 * src/character/characterSpawnLocation.ts, src/vehicle/dumpTruckWorld.ts,
 * src/types.ts, node:assert/strict.
 * Consumer: scripts/validateGeometry.mjs. Units: degrees, ECEF/ENU metres.
 * Determinism: fixed fixture coordinates and sample order; no IO.
 * Failure: assert exact radius within numeric tolerance, no silent skips.
 * Knowledge: geodesy-physics.md, dump-truck.md, CHANGELOG.md v0.1.35-alpha.
 * Status: implemented, CI pending.
 */
import assert from 'node:assert/strict';
import {offsetLocalEnu} from '../src/geodesy/localEnuOffset.ts';
import {geodeticToEcef,geodesicDistanceMeters} from '../src/geodesy/wgs84.ts';
import {resolveCharacterSpawnLocation} from '../src/character/characterSpawnLocation.ts';
import {offsetTruck} from '../src/vehicle/dumpTruckWorld.ts';
import type {GeodeticCoord,TerrainSample,SurfaceCollisionSample} from '../src/types.ts';

// Independent reference axes: equatorial longitude zero has ECEF east +Y,
// north +Z, and exact equatorial radius 6378137 m. Verify actual points,
// not a comparison between two calls to the same offset helper.
const atEquator={latDeg:0,lonDeg:0,altMeters:0};
const equatorOffset=offsetLocalEnu(atEquator,3,4);
const ep=geodeticToEcef(equatorOffset.latDeg,equatorOffset.lonDeg,equatorOffset.altMeters);
assert.ok(Math.hypot(ep.x-6378137,ep.y-3,ep.z-4)<.000001);
for(const origin of [atEquator,{latDeg:17.4956,lonDeg:-88.187,altMeters:2},
  {latDeg:89,lonDeg:45,altMeters:0},{latDeg:-89,lonDeg:-45,altMeters:0},
  {latDeg:90,lonDeg:0,altMeters:0},{latDeg:-90,lonDeg:0,altMeters:0},
  {latDeg:0,lonDeg:179.9999,altMeters:0}]){
  const a=geodeticToEcef(origin.latDeg,origin.lonDeg,origin.altMeters);
  for(const [e,n] of [[48,0],[0,48],[3,4],[-36,0]]){
    const q=offsetLocalEnu(origin,e,n);
    const b=geodeticToEcef(q.latDeg,q.lonDeg,q.altMeters);
    assert.ok(Math.abs(Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)-Math.hypot(e,n))<.00001);
    assert.ok(Math.abs(q.latDeg)<=90&&Math.abs(q.lonDeg)<=180);
    assert.ok(Number.isFinite(q.altMeters));
  }
  // Heading zero means right/east and forward/north, as for the six-wheel model.
  const q=offsetTruck(origin,0,3,4);
  assert.ok(Math.abs(geodesicDistanceMeters(origin,q)-5)<.0001);
}
assert.ok(offsetLocalEnu({latDeg:0,lonDeg:179.9999,altMeters:0},48,0).lonDeg<0);
assert.deepEqual(offsetLocalEnu(atEquator,0,0),atEquator);
assert.throws(()=>offsetLocalEnu(atEquator,NaN,0),RangeError);
assert.throws(()=>offsetLocalEnu({...atEquator,latDeg:91},0,1),RangeError);

// Fixture records each sampled radius against the original physical center.
const origin:GeodeticCoord={latDeg:89,lonDeg:45,altMeters:0};
const distance=(latDeg:number,lonDeg:number)=>geodesicDistanceMeters(origin,{latDeg,lonDeg});
const samples:number[]=[];
const terrain=(elevationMeters:number):TerrainSample=>({
 elevationMeters,isLand:elevationMeters>=0,landMask:1,biome:'urban_coastal',
 colorR:0,colorG:0,colorB:0,temperatureC:0,moisture:0,vegetationDensity:0,
 provenance:'procedural-detail'
});
const waterPipeline={sampleTerrain(lat:number,lon:number){
 const d=distance(lat,lon);samples.push(d);return terrain(d>47.9?1:-2);
}};
const dry=resolveCharacterSpawnLocation(origin.latDeg,origin.lonDeg,waterPipeline);
assert.ok(Math.abs(distance(dry.latDeg,dry.lonDeg)-48)<.0001);
assert.ok(samples.every(d=>d<=48.0001));
assert.equal(dry.surfaceElev,1);

// An occupied center, several valid terrain candidates, and a late road
// candidate on the first ring expose the former moving-center defect.
const landPipeline={sampleTerrain(lat:number,lon:number){
 samples.push(distance(lat,lon));return terrain(1);
}};
const hit=(hasCollider:boolean):SurfaceCollisionSample=>({
 elevM:1,surfaceKind:hasCollider?'road':'terrain',visibleElevM:null,
 colliderElevM:null,deltaM:null,roadName:null,roadWidthM:null,hasCollider
});
let candidateCount=0;
const collision={
 isPointInsideBuilding(lat:number,lon:number){return distance(lat,lon)<.1;},
 querySpawnSurface(lat:number,lon:number){
  if(distance(lat,lon)>.1)candidateCount++;
  return hit(candidateCount===6);
 }
};
samples.length=0;
const clear=resolveCharacterSpawnLocation(origin.latDeg,origin.lonDeg,landPipeline,collision);
assert.equal(candidateCount,6);
assert.ok(Math.abs(distance(clear.latDeg,clear.lonDeg)-4)<.0001);
assert.ok(samples.slice(1).every(d=>Math.abs(d-4)<.0001));

// Explicit altitude is not a request to relocate or query registered support.
samples.length=0;candidateCount=0;
const explicit=resolveCharacterSpawnLocation(origin.latDeg,origin.lonDeg,landPipeline,collision,12);
assert.equal(explicit.surfaceElev,12);
assert.equal(explicit.latDeg,origin.latDeg);
assert.equal(explicit.lonDeg,origin.lonDeg);
assert.equal(samples.length,1);
assert.equal(candidateCount,0);
console.log('Local physical offsets, bounded spawn rings and truck displacement PASS; global topology and actual traversal remain open.');
