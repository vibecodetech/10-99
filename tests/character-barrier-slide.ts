/**
 * File: tests/character-barrier-slide.ts — player tangent response at finite barriers.
 * L3 regression owned by scripts/validateGeometry.mjs. No exports. Depends on
 * node:assert/strict, ../src/planet/worldCollisionSystem.ts,
 * ../src/geodesy/localWgs84Metric.ts and ../src/character/characterBarrierSlide.ts.
 * Owns disposable registries only. WGS84 degrees, EN offsets and ASL metres.
 * Frozen emitted Swing Bridge geometry plus synthetic rotations. No network,
 * rendering or source survey. Throws on stalled steps or penetration.
 * R238 staged. See r238-audit.md and CHANGELOG.md (R237 baseline).
 */
import assert from 'node:assert/strict';
import {WorldCollisionSystem,type BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {slideAfterEntry} from '../src/character/characterBarrierSlide.ts';

// Use the real multi-cell solver and a fresh evidence store for each scenario.
function scene(lat:number,lon:number,barriers:BarrierSegmentCollider[]){
 const sys=new WorldCollisionSystem();
 sys.registerChunk({chunkId:'slide',minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,
  strips:[],disks:[],buildings:[],barriers,culvertCount:0});
 return sys;
}
// R237 emitted pair from bz_r89_c58. The controller's original sweep stops
// at exactly the input position while velocity parallel to the rail survives.
const lat=17.495391368730132,lon=-88.18698020372851;
const rails:BarrierSegmentCollider[]=[
 {"lat1": 17.49552257731904, "lon1": -88.18687389498895, "lat2": 17.49524457731904, "lon2": -88.18711089498895, "baseElevM": 2.328875249856326, "endBaseElevM": 2.3015054495443534, "topElevM": 3.438875249856326, "endTopElevM": 3.4115054495443538, "thicknessM": 0.22, "kind": "bridge_railing"},
 {"lat1": 17.49551337152556, "lon1": -88.18686206449831, "lat2": 17.49523537152556, "lon2": -88.18709906449831, "baseElevM": 2.568875249856326, "endBaseElevM": 2.5415054495443536, "topElevM": 3.6288752498563257, "endTopElevM": 3.6015054495443533, "thicknessM": 0.07, "kind": "bridge_railing"},
];
const bridge=scene(lat,lon,rails);
const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
let a=lat,b=lon;
// Keep pressing into the rail over 60 steps. No step may flip to the other side.
for(let i=0;i<60;i++){
 const targetLat=a+.10/my,targetLon=b+.014/mx;
 const first=bridge.resolveHorizontalMovement(a,b,targetLat,targetLon,2.556,.34);
 if(i===0){
  assert.equal(first.hitKind,'bridge_railing');
  assert.equal(first.latDeg,a);assert.equal(first.lonDeg,b);
 }
 const {position}=slideAfterEntry(bridge,first,a,b,targetLat,targetLon,2.556,.34);
 a=position.latDeg;b=position.lonDeg;
 // Measure signed perpendicular clearance independently against both finite rails.
 for(const [j,r] of rails.entries()){
  const u=(r.lon2-r.lon1)*mx,v=(r.lat2-r.lat1)*my;
  const distance=((b-r.lon1)*mx*v-(a-r.lat1)*my*u)/Math.hypot(u,v);
  assert.ok((j===0?-1:1)*distance>=.34+r.thicknessM/2-.0001,'crossed rail '+j+' '+distance);
 }
}
const travelled=Math.hypot((a-lat)*my,(b-lon)*mx);
assert.ok(travelled>4&&travelled<6.1);
// Mirror each barrier. A perpendicular second obstacle must stop the retry.
// Normal-only contact may not generate tangent drift.
let checks=0;
for(const latitude of [-55,0,65])for(const sign of [-1,1]){
 const metric=localWgs84Metric(latitude);
 const point=(x:number,y:number)=>[latitude+y/metric.metersPerLat,sign*x/metric.metersPerLon] as const;
 const wall=(x:number,y:number,u:number,v:number):BarrierSegmentCollider=>{
  const [lat1,lon1]=point(x,y),[lat2,lon2]=point(u,v);
  return {lat1,lon1,lat2,lon2,baseElevM:0,topElevM:3,thicknessM:0,kind:'seawall'};
 };
 for(const corner of [false,true])for(const north of [0,.9]){
  const barriers=[wall(.345,-2,.345,2)];
  if(corner)barriers.push(wall(-2,.8,2,.8));
  const world=scene(latitude,0,barriers);
  const [la,lo]=point(.1,north);
  const first=world.resolveHorizontalMovement(latitude,0,la,lo,1,.34);
  const slide=slideAfterEntry(world,first,latitude,0,la,lo,1,.34);
  const dy=(slide.position.latDeg-latitude)*metric.metersPerLat;
  assert.ok(Math.abs(slide.position.lonDeg*metric.metersPerLon)<=.00501);
  assert.equal(slide.stop,corner&&north>0);
  if(corner&&north>0)assert.ok(dy>.42&&dy<=.46);
  else assert.ok(Math.abs(dy-north)<1e-5);
  checks++;
 }
}
console.log('R238_SLIDE_PASS',JSON.stringify({travelled,checks}));
