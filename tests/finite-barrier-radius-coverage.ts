/**
 * File: tests/finite-barrier-radius-coverage.ts — destination radius cell seam.
 * Purpose: verify registered finite barriers beyond the default 1.2m index
 * reserve remain visible to larger-radius destination-only queries.
 * Responsibilities: actual registry queries with stationary, short and long
 * movements, both angular seams, altitude and clear-route controls.
 * Non-responsibilities: long-distance sweep, vehicle motion integration,
 * polygon collision, cross-pole topology or performance certification.
 * Depends on worldCollisionSystem.ts, collisionCellCoverage.ts,
 * localWgs84Metric.ts and node:assert/strict. Consumer validateGeometry.mjs.
 * Local metres, WGS84 degrees/ASL, deterministic ephemeral fixture state.
 * Failure: nonzero assertion; report all individual categories first.
 * Knowledge geodesy-physics.md, consolidated-repair-working.md; CHANGELOG.md.
 * Status R43 candidate; pinned/native browser acceptance pending.
 */
import assert from 'node:assert/strict';
import {WorldCollisionSystem,type BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';
import {CELL_LAT,CELL_LON} from '../src/planet/collisionCellCoverage.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
const tally={long:0,stationary:0,short:0,above:0,clear:0,stop:0},failures:Record<string,number>={};
const kinds:BarrierSegmentCollider['kind'][]=['building_wall','bridge_railing','canal_railing','seawall','vehicle_body'];
function check(key:keyof typeof tally,ok:boolean){tally[key]++;if(!ok)failures[key]=(failures[key]??0)+1;}
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 for(const axis of ['lat','lon'] as const)for(const direction of [-1,1])for(const kind of kinds){
  const seam=axis==='lon'?Math.floor(lon/CELL_LON)*CELL_LON:Math.floor(lat/CELL_LAT)*CELL_LAT;
  const geo=(across:number,along:number)=>axis==='lon'?
   {lat:lat+along/my,lon:seam+across*direction/mx}:{lat:seam+across*direction/my,lon:lon+along/mx};
  // The padded face lies wholly in the preceding cell. The destination
  // centre lies in the next cell, but its 2m query radius reaches the face.
  const a=geo(-1.7,-.4),b=geo(-1.7,.4);
  const registry=new WorldCollisionSystem();
  registry.registerChunk({chunkId:'radius-seam',minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,
   strips:[],disks:[],buildings:[],culvertCount:0,barriers:[{lat1:a.lat,lon1:a.lon,lat2:b.lat,lon2:b.lon,
    baseElevM:1,topElevM:3,thicknessM:0,kind}]});
  const move=(from:number,to:number,h=1,radius=2)=>{
   const p=geo(from,0),q=geo(to,0);return registry.resolveHorizontalMovement(p.lat,p.lon,q.lat,q.lon,h,radius);
  };
  const long=move(8,.1);check('long',long.blocked&&long.hitKind===kind);
  const across=axis==='lon'?(long.lonDeg-seam)*mx*direction:(long.latDeg-seam)*my*direction;
  check('stop',long.blocked&&across>=.3-1e-5);
  check('stationary',move(.1,.1).blocked);
  check('short',move(2,.1).blocked);
  check('above',!move(8,.1,4).blocked);
  check('clear',!move(8,.5).blocked&&!move(8,.1,1,.34).blocked);
  registry.unregisterChunk('radius-seam');
 }
}
console.log('FINITE_BARRIER_RADIUS_COVERAGE',JSON.stringify({tally,failures}));
assert.deepEqual(failures,{});
