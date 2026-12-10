/** File: tests/cube-sphere-geodetic-contract.ts — cross-face geodetic source contract.
 * L3 numerical engineering fixture; depends on ../src/geodesy/wgs84.ts and node:assert.
 * Consumer scripts/validateGeometry.mjs. Tests exact shared directions/ECEF across
 * face boundaries at Earth extrema, independent WGS84 control and rejected reviewer
 * formula. No GPU/LOD stitching, survey, IO or runtime mutation. Metres/degrees.
 * R46 Master Register, geodesy-physics.md, CHANGELOG.md; candidate.
 */
import assert from 'node:assert/strict';
import {cubeFaceUvToUnitDir,unitDirToLatLon,geodeticToEcef} from '../src/geodesy/wgs84.ts';
const boundary=[] as {face:number;dir:{x:number;y:number;z:number}}[];
// Equiangular face orientation is existing production math; compare adjacent
// faces independently, not a second invocation of the same face/coordinate.
for(let face=0;face<6;face++)for(let k=0;k<=16;k++){
 const t=-1+2*k/16;
 for(const [u,v] of [[-1,t],[1,t],[t,-1],[t,1]])boundary.push({face,dir:cubeFaceUvToUnitDir(face,u,v)});
}
let seams=0,maxDelta=0;
for(const a of boundary){
 const b=boundary.find(b=>a.face!==b.face&&Math.hypot(a.dir.x-b.dir.x,a.dir.y-b.dir.y,a.dir.z-b.dir.z)<1e-12);assert.ok(b);
 const ga=unitDirToLatLon(a.dir.x,a.dir.y,a.dir.z),gb=unitDirToLatLon(b.dir.x,b.dir.y,b.dir.z);
 for(const h of [-10984.125,0,8848.86]){
  const x=geodeticToEcef(ga.latDeg,ga.lonDeg,h),y=geodeticToEcef(gb.latDeg,gb.lonDeg,h),delta=Math.hypot(x.x-y.x,x.y-y.y,x.z-y.z);
  maxDelta=Math.max(maxDelta,delta);assert.ok(delta<1e-6);seams++;
 }
}
// At 45 degrees the geodetic normal is not the direction of the radius of
// the ellipsoid. Scaling a unit vector by the two axes is a different map.
const actual=geodeticToEcef(45,0,0);
assert.ok(Math.abs(actual.x-4517590.878848932)<1e-6&&Math.abs(actual.z-4487348.408865919)<1e-6);
const wrong={x:6378137/Math.sqrt(2),z:6356752.314245/Math.sqrt(2)};
const rejectedDelta=Math.hypot(actual.x-wrong.x,actual.z-wrong.z);assert.ok(rejectedDelta>10000);
console.log('CUBE_SPHERE_GEODETIC_CONTRACT_PASS',JSON.stringify({seams,maxDeltaM:maxDelta,rejectedDeltaM:rejectedDelta}));
