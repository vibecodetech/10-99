/** File: tests/bridge-profile-range.ts — full-Earth bridge station/finite crossing tests.
 * Engineering fixture; consumes chunkBridgeProfile.ts, riverBridgeGrade.ts and localWgs84Metric.ts.
 * Consumer scripts/validateGeometry.mjs. WGS84 degrees/local metres; deterministic synthetic
 * source; no geometry publishing, surveyed structures or IO. Assert extrema, actual terminal
 * coordinate, bounded work, shared point/tangent station bounds and no padded river-axis extension. R46 Master Register; candidate.
 */
import assert from 'node:assert/strict';
import {buildPolylinePoints,sampleSpanPoint,sampleSpanTangent} from '../src/planet/chunkBridgeProfile.ts';
import {findElevatedRiverCrossing} from '../src/planet/riverBridgeGrade.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {ResolvedWaterwaySegment} from '../src/planet/chunkCorridorTypes.ts';
import type {NarcoRoad} from '../src/world/worldRegistryTypes.ts';
let extrema=0,terminal=0,finite=0,invalid=0,stationControls=0,stationNegatives=0;
// Actual production functions in four hemispheres, high latitudes and reversed directions.
for(const [lat,lon] of [[17,-89],[-33,151],[65,20],[-70,-120]])for(const angle of [0,.63,Math.PI/2]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat),u=Math.cos(angle),v=Math.sin(angle);
 const geo=(x:number,z:number):[number,number]=>[lat-(x*v+z*u)/my,lon+(x*u-z*v)/mx];
 const base:NarcoRoad={id:'fixture',name:'',ref:'',highway:'footway',width:2,bridge:true,surface:'metal',coords:[geo(0,0),geo(10,0),geo(10.1,0)]};
 for(const h of [2500,-10984]){
  const local=(a:number,b:number)=>{const east=(b-lon)*mx,south=-(a-lat)*my,elev=h+east*u+south*v;return{east,south,elev,rawElev:elev,curveDrop:0};};
  const p=buildPolylinePoints(base,local);
  assert.ok(Math.abs(p.minGroundAsl-h)<1e-6);assert.ok(Math.abs(p.maxGroundAsl-(h+10.1))<1e-6);extrema++;
  assert.deepEqual([p.pts.at(-1)!.lat,p.pts.at(-1)!.lon],base.coords.at(-1));assert.ok(Math.abs(p.totalLen-10.1)<1e-6);terminal++;
  // Native endpoints, interior station and roundoff at terminal coordinate
  // must agree with the actual finite segment for both point and tangent.
  for(const station of [0,p.totalLen*.5,p.totalLen,p.totalLen+4*Number.EPSILON*p.totalLen]){
   const q=sampleSpanPoint(p.pts,station),dir=sampleSpanTangent(p.pts,station);
   assert.ok(Math.abs(q.arcM-Math.min(station,p.totalLen))<1e-10);
   assert.ok(Math.hypot(dir.dx-u,dir.dz-v)<1e-7);stationControls++;
  }
  for(const station of [-.01,p.totalLen+.01,NaN,Infinity]){
   assert.throws(()=>sampleSpanPoint(p.pts,station),RangeError);
   assert.throws(()=>sampleSpanTangent(p.pts,station),RangeError);stationNegatives+=2;
  }
  const reverse=buildPolylinePoints({...base,coords:[...base.coords].reverse()},local);
  assert.deepEqual([reverse.pts[0].lat,reverse.pts[0].lon],base.coords.at(-1));assert.ok(Math.abs(reverse.totalLen-10.1)<1e-6);terminal++;
 }
 const local=(a:number,b:number)=>({east:(b-lon)*mx,south:-(a-lat)*my,elev:75,rawElev:75,curveDrop:0});
 const [a,b]=[geo(0,-20),geo(0,20)],A=local(...a),B=local(...b);
 const w:ResolvedWaterwaySegment={waterwayId:'fixture',kind:'river',a:{e:A.east,s:A.south,lat:a[0],lon:a[1],elev:70},b:{e:B.east,s:B.south,lat:b[0],lon:b[1],elev:70},len:40,ux:-v,uz:u,nx:-u,nz:-v,halfW:5,waterY:70,bankTopY:75,bankTopAsl:75,curveDrop:0,inlandRiver:{startAsl:70,endAsl:70,startWaterY:70,endWaterY:70},crossingBreaks:[]};
 // 0.2m beyond the finite channel endpoint was incorrectly accepted by R45.
 for(const z of [-20.2,20.2]){assert.equal(findElevatedRiverCrossing({...base,coords:[geo(-30,z),geo(30,z)]},{toLocal:local,waterwaySegments:[w]}),null);finite++;}
 for(const z of [-19.8,0,19.8]){assert.ok(findElevatedRiverCrossing({...base,coords:[geo(-30,z),geo(30,z)]},{toLocal:local,waterwaySegments:[w]}));finite++;}
 for(const step of [0,-1,NaN,1e-12]){assert.throws(()=>buildPolylinePoints(base,local,step),RangeError);invalid++;}
 assert.throws(()=>buildPolylinePoints(base,()=>({...local(lat,lon),rawElev:NaN})),RangeError);invalid++;
}
console.log('BRIDGE_PROFILE_RANGE_PASS',JSON.stringify({extrema,terminal,finite,invalid,stationControls,stationNegatives}));
