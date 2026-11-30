/**
 * File: tests/world-metric-scale.ts — independent local scale regression.
 * Purpose: prove ellipsoid metre scale and actual projection widths with
 * reference distances independent of runtime conversion code.
 * Responsibilities: equator, Belize, midlatitude, high latitude, southern
 * symmetry, invalid input and legacy-clamp negative control.
 * Non-responsibilities: survey, full world mesh/collision or owner acceptance.
 * Layer/ownership: test; synthetic transient geometry, no permanent writes.
 * Depends on: src/geodesy/localWgs84Metric.ts, src/planet/chunkGeodeticProjection.ts,
 * src/planet/cameraObstruction.ts, src/planet/worldCollisionSystem.ts, node:assert.
 * Consumers: scripts/validateGeometry.mjs; GitLab engineering and Workers build.
 * Units: WGS84 degrees, metres; deterministic no external APIs.
 * Failure: nonzero assertions on metric or projected width drift.
 * References: GeographicLib 2.1 WGS84 inverse at 0.0001 degree increments,
 * independently computed 2026-11-28; not surveyed locations.
 * Knowledge: geodesy-physics.md; CHANGELOG v0.1.34-alpha. Status CI pending.
 */
import assert from 'node:assert/strict';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {ChunkGeodeticProjection} from '../src/planet/chunkGeodeticProjection.ts';
import {cameraPointBlocked} from '../src/planet/cameraObstruction.ts';
import type {BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';

// Independent finite GeographicLib distances in metres for 0.0001° offsets.
// Meridian derivative differs from a forward finite interval by <0.02 ppm.
const reference=[
  [0,11.057427582159868,11.131949079327358],
  [17.4956,11.067470472647852,10.620198861666351],
  [45,11.113177839953623,7.884683509397315],
  [60,11.141228830310963,5.580000157243082],
  [80,11.165994075526395,1.9393485528129766],
  [89,11.169363567679746,.19493267271146747],
] as const;
for(const [lat,north,east] of reference){
  const metric=localWgs84Metric(lat);
  assert.ok(Math.abs(metric.metersPerLat*.0001-north)<.000001,'meridional scale '+lat);
  assert.ok(Math.abs(metric.metersPerLon*.0001-east)<.000001,'parallel scale '+lat);
  assert.deepEqual(localWgs84Metric(-lat),metric);
  // Measure actual projected vertices, not just metadata, in each axis.
  const projection=new ChunkGeodeticProjection(lat,0,metric.metersPerLat,metric.metersPerLon);
  const a={x:0,y:0,z:0},b={x:0,y:0,z:0};
  projection.point(0,0,0,a);
  for(const [e,s] of [[5,0],[0,5]]){
    projection.point(e,0,s,b);
    const distance=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
    assert.ok(Math.abs(distance-5)<.00002,'physical projected width '+lat+' '+distance);
  }
  console.log('WORLD_METRIC',JSON.stringify({lat,...metric}));
}
// Legacy fixed/clamped scale produces large physical errors at high latitude.
const polar=localWgs84Metric(89);
assert.ok(polar.metersPerLon<2000&&Math.abs(12000-polar.metersPerLon)>10000);
const old=new ChunkGeodeticProjection(89,0,111132,12000),a={x:0,y:0,z:0},b={x:0,y:0,z:0};
old.point(0,0,0,a);old.point(5,0,0,b);
assert.ok(Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)<1,'negative clamp control');

// A finite barrier physically 0.4m away must obstruct a 0.5m camera sphere
// at high latitude; a 0.8m offset must not. Old longitude clamp fails first.
const barrier=(distance:number):BarrierSegmentCollider=>({
  lat1:89-1/polar.metersPerLat,lat2:89+1/polar.metersPerLat,
  lon1:distance/polar.metersPerLon,lon2:distance/polar.metersPerLon,
  baseElevM:0,topElevM:2,thicknessM:.02,kind:'bridge_railing'
});
assert.equal(cameraPointBlocked(89,0,1,.5,[barrier(.4)],[]),true);
assert.equal(cameraPointBlocked(89,0,1,.5,[barrier(.8)],[]),false);
assert.throws(()=>localWgs84Metric(NaN),RangeError);
assert.throws(()=>localWgs84Metric(90),RangeError);
assert.throws(()=>localWgs84Metric(-91),RangeError);
console.log('World local metric regression PASS; survey, vertical datum and global chart topology remain open.');
