/**
 * File: tests/collision-query-admission.ts — registry physical-query input regression.
 * L3 CPU test; owns isolated empty, active and inactive registries. No real survey,
 * graphics, player state, collider admission or timing measurements.
 * Depends on worldCollisionSystem.ts (including re-exported types),
 * localWgs84Metric.ts, node:assert/strict; consumer scripts/validateGeometry.mjs.
 * Degrees WGS84, legacy ASL and radius metres. Deterministic, no network/IO.
 * Invalid physical queries must throw RangeError before candidate lookup;
 * valid clear/occupied/descending/zero-radius queries retain their contracts.
 * Tests actual registry methods; fails suite on any discrepancy.
 * Knowledge: artifacts/r169-collision-query-audit.md, r169-dependency-delta.md;
 * CHANGELOG.md (pending R170 cumulative release). Status: R169 candidate.
 */
import assert from 'node:assert/strict';
import {WorldCollisionSystem,type SurfaceStripCollider,type BuildingCollider,type BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';

const failures:string[]=[];
let checks=0;
/** Count each independent positive or negative control, not assertion internals. */
function check(label:string,actual:unknown,expected:unknown):void{
 checks++;
 if(!Object.is(actual,expected))failures.push(`${label}: ${String(actual)} != ${String(expected)}`);
}
/** A generic exception is not evidence of successful boundary admission. */
function reject(label:string,query:()=>unknown):void{
 let rejected=false;
 try{query();}catch(error){rejected=error instanceof RangeError;}
 check(label,rejected,true);
}

// Repeat actual local registry queries at geographically distinct metric scales.
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 const point=(e:number,n:number):[number,number]=>[lat+n/my,lon+e/mx];
 const vertex=(e:number,n:number,h:number)=>[...point(e,n),h] as const;
 const strip:SurfaceStripCollider={lat1:point(0,-3)[0],lon1:lon,lat2:point(0,3)[0],lon2:lon,
  halfWidthM:3,startElevM:2,endElevM:2,kind:'road',roadName:'fixture',roadWidthM:6,solidThicknessM:.25,
  triangles:[[vertex(-2,-2,2),vertex(2,-2,2),vertex(0,2,2)]]};
 const ring=[point(4,-2),point(8,-2),point(8,2),point(4,2)];
 const building:BuildingCollider={id:'building',name:'fixture',ring,minLat:ring[0][0],maxLat:ring[2][0],
  minLon:ring[0][1],maxLon:ring[2][1],baseElevM:0,roofElevM:4};
 const barrier:BarrierSegmentCollider={lat1:point(0,-2)[0],lon1:lon,lat2:point(0,2)[0],lon2:lon,
  baseElevM:0,topElevM:3,thicknessM:.1,kind:'bridge_railing'};
 const empty=new WorldCollisionSystem(),active=new WorldCollisionSystem(),inactive=new WorldCollisionSystem();
 for(const sys of [active,inactive])sys.registerChunk({chunkId:'fixture',minLat:lat-.001,maxLat:lat+.001,
  minLon:lon-.001,maxLon:lon+.001,strips:[strip],disks:[],buildings:[building],barriers:[barrier],culvertCount:0});
 inactive.setChunkActive('fixture',false);

 // Candidate presence must not decide whether malformed input is accepted.
 for(const [mode,sys] of [['empty',empty],['active',active],['inactive',inactive]] as const){
  // Apply the same canonical WGS84 position contract to all public query paths.
  for(const [la,lo] of [[NaN,lon],[Infinity,lon],[-Infinity,lon],[91,lon],[-91,lon],
   [lat,NaN],[lat,Infinity],[lat,-Infinity],[lat,181],[lat,-181]]){
   const label=`${mode} invalid position ${la},${lo}`;
   reject(label+' terrain',()=>sys.queryTerrainElevation(la,lo,0));
   reject(label+' support',()=>sys.querySurface(la,lo,1.8,0));
   reject(label+' spawn',()=>sys.querySpawnSurface(la,lo,0));
   reject(label+' infrastructure',()=>sys.queryInfrastructureSupportElev(la,lo));
   reject(label+' camera',()=>sys.isCameraObstructed(la,lo,1));
   reject(label+' ceiling',()=>sys.queryInteriorCeiling(la,lo,1,3));
   reject(label+' occupancy',()=>sys.isPointInsideBuilding(la,lo,1));
   reject(label+' movement origin',()=>sys.resolveHorizontalMovement(la,lo,lat,lon,1));
   reject(label+' movement destination',()=>sys.resolveHorizontalMovement(lat,lon,la,lo,1));
  }
  // Validate every used vertical operand, not just the previous directional top.
  for(const bad of [NaN,Infinity,-Infinity]){
   reject(mode+' terrain raw',()=>sys.queryTerrainElevation(lat,lon,bad));
   reject(mode+' directional raw',()=>sys.querySurface(lat,lon,1,bad));
   reject(mode+' spawn raw',()=>sys.querySpawnSurface(lat,lon,bad));
   reject(mode+' directional altitude',()=>sys.querySurface(lat,lon,bad,0));
   reject(mode+' camera altitude',()=>sys.isCameraObstructed(lat,lon,bad));
   reject(mode+' ceiling from',()=>sys.queryInteriorCeiling(lat,lon,bad,3));
   reject(mode+' ceiling to',()=>sys.queryInteriorCeiling(lat,lon,1,bad));
   reject(mode+' building altitude',()=>sys.isPointInsideBuilding(lat,lon,bad));
   reject(mode+' movement altitude',()=>sys.resolveHorizontalMovement(lat,lon,lat,lon,bad));
  }
  // Zero is legal: point queries and zero-width fixture capsules are supported.
  for(const bad of [NaN,Infinity,-Infinity,-.1]){
   reject(mode+' camera radius',()=>sys.isCameraObstructed(lat,lon,1,bad));
   reject(mode+' building margin',()=>sys.isPointInsideBuilding(lat,lon,1,bad));
   reject(mode+' movement radius',()=>sys.resolveHorizontalMovement(lat,lon,lat,lon,1,bad));
  }
  // Valid inputs preserve explicit unbounded spawn and descending-head semantics.
  check(mode+' descent',sys.queryInteriorCeiling(lat,lon,3,1),null);
  check(mode+' stationary head',sys.queryInteriorCeiling(lat,lon,1,1),null);
  check(mode+' negative terrain',sys.queryTerrainElevation(...point(30,30),-2),-2);
  check(mode+' zero radius clear',sys.isCameraObstructed(...point(30,30),1,0),false);
  check(mode+' zero margin clear',sys.isPointInsideBuilding(...point(30,30),1,0),false);
  check(mode+' zero radius clear movement',sys.resolveHorizontalMovement(...point(30,30),...point(30,30),1,0).blocked,false);
  // The unused directional altitude is intentionally ignored only for spawn.
  check(mode+' explicit spawn sentinel',sys.querySurface(lat,lon,NaN,0,true).elevM,sys.querySpawnSurface(lat,lon,0).elevM);
 }
 // Active registry must continue to return actual physical positives.
 check('active occupied slab',active.isCameraObstructed(...point(.5,0),1.9,0),true);
 check('active ceiling',active.queryInteriorCeiling(...point(.5,0),1,3),1.75);
 check('active support',active.querySurface(lat,lon,1.8,0).elevM,2);
 check('active building',active.isPointInsideBuilding(...point(6,0),1,0),true);
 check('active barrier',active.resolveHorizontalMovement(...point(-1,0),...point(1,0),1).blocked,true);
}
// Empty registry preserves canonical poles and longitude endpoints: admission
// is not a promise of a detailed polar chart or seam-spanning collision.
for(const [lat,lon] of [[90,180],[-90,-180],[0,180],[0,-180]]){
 const sys=new WorldCollisionSystem();
 check('empty canonical endpoint',sys.querySpawnSurface(lat,lon,3).elevM,3);
 check('empty canonical endpoint camera',sys.isCameraObstructed(lat,lon,1),false);
}
console.log('COLLISION_QUERY_ADMISSION',JSON.stringify({checks,failures:failures.length,examples:failures.slice(0,12)}));
assert.deepEqual(failures,[],'Registry physical-query admission must be explicit and candidate-independent');
