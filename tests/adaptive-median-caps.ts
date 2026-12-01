/**
 * File: tests/adaptive-median-caps.ts — independent metric cap and layer seam probes.
 * Engineering regression; no source mutation, world survey or browser acceptance.
 * Depends on node:assert/strict, three, arcTessellation.ts, medianEndCaps.ts,
 * legacy/legacyMedianGeometry.ts, chunkGeometryUtils.ts, roadSurfaceTriangles.ts,
 * pedestrianDeckSupport.ts, chunkCorridorTypes.ts, worldCollisionSystem.ts.
 * Consumer: scripts/validateGeometry.mjs. CLI exits nonzero on failed assertion.
 * Local metres and WGS84 degrees; deterministic; temporary buffers disposed.
 * Tests chord budget, finite rounded outline, curb/grass continuity and rejection.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.61-alpha; candidate.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {arcSegmentCount} from '../src/planet/arcTessellation.ts';
import {markExposedMedianEnds} from '../src/planet/medianEndCaps.ts';
import {emitMedianGeometry} from './legacy/legacyMedianGeometry.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import type {MedianStripSpec} from '../src/planet/chunkCorridorTypes.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';

// Independently measure the sagitta at the midpoint of each theoretical chord.
for(const radius of [.5,1,3.1,20]){
  const n=arcSegmentCount(radius,Math.PI,.005,12,128);
  assert.ok(radius*(1-Math.cos(Math.PI/(2*n)))<=.005+1e-12);
}
assert.ok(arcSegmentCount(3.1,Math.PI,.005,12)>12);
assert.throws(()=>arcSegmentCount(3.1,Math.PI,.00001,1,12));
assert.throws(()=>arcSegmentCount(NaN,Math.PI,.005));
const my=111132,mx=111320;
const base:MedianStripSpec={roadId:'fixture',roadName:'Wide Median',ax:0,az:0,bx:0,bz:10,
  lat1:0,lon1:0,lat2:-10/my,lon2:0,widthM:6.2,yStart:1,yEnd:1,aslStart:1,aslEnd:1};
const project=createRoadSurfaceProjector(0,0,my,mx);
const material=new T.MeshBasicMaterial({side:T.DoubleSide});
const build=(m:MedianStripSpec)=>{
  const curb=createPosNormUvBuf(),turf=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
  emitMedianGeometry(m,curb,turf,strips,project);
  return {meshes:[curb,turf].filter(b=>b.pos.length>0).map(b=>new T.Mesh(toBufferGeometry(b)!,material)),strips};
};
const top=(meshes:T.Mesh[],x:number,z:number)=>new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0))
  .intersectObjects(meshes).find(h=>h.face&&h.face.normal.y>.5)?.point.y;
const support=(strips:SurfaceStripCollider[],x:number,z:number)=>Math.max(...strips.map(s=>deckTriangleElevation(s.triangles??[],-z/my,x/mx)??-Infinity));
const wide=build(markExposedMedianEnds([base])[0]);
// 7.5 degrees lies halfway between the former fixed 15-degree cap vertices.
const theta=Math.PI/24;
for(const delta of [-.01,.01]){
  const radius=3.1+delta,x=radius*Math.cos(theta),z=3.1-radius*Math.sin(theta);
  const y=top([wide.meshes[0]],x,z),h=support([wide.strips[0]],x,z);
  assert.equal(y!==undefined,delta<0);
  assert.equal(Number.isFinite(h),delta<0);
  if(y!==undefined)assert.ok(Math.abs(y-h)<.001);
}
// Concrete remains continuous but the wide grass layer ends before the bare neighbor.
const pair=markExposedMedianEnds([base,{...base,az:10,bz:20,lat1:-10/my,lat2:-20/my,widthM:1.4}]);
assert.ok(pair[0].endJoin);assert.equal(pair[0].endJoin,pair[1].startJoin);
const joined=pair.map(build),meshes=joined.flatMap(v=>v.meshes),strips=joined.flatMap(v=>v.strips);
assert.equal(joined[1].meshes.length,1);
for(const [z,expected] of [[5,1.15],[9.95,1.10],[10.05,1.10]] as const){
  const y=top(meshes,0,z),h=support(strips,0,z);
  assert.ok(y!==undefined&&Math.abs(y-expected)<.001&&Math.abs(y-h)<.001);
}
// The grass mesh alone has no surface beyond its rounded finite end.
assert.equal(top([joined[0].meshes[1]],0,9.95),undefined);
for(const mesh of [...wide.meshes,...meshes])mesh.geometry.dispose();
material.dispose();
console.log('Adaptive 5mm median cap chord bound, actual curved mesh/support and bare-neighbor grass termination PASS');
