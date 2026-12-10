/**
 * File: tests/median-station-continuity.ts — provenance-based median seam.
 * Engineering regression; depends on node assert, three, medianStationJoin.ts,
 * medianEndCaps.ts, legacy/legacyMedianGeometry.ts, chunkGeometryUtils.ts,
 * roadSurfaceTriangles.ts, pedestrianDeckSupport.ts and corridor/collision types.
 * Consumer scripts/validateGeometry.mjs. Metres/WGS84 degrees, deterministic.
 * Contract: actual curb/turf triangles span an exact same-station width change;
 * disjoint/ambiguous station, wrong opponent and clipped edge remain open.
 * No real-world survey, browser or IO. Dispose fixture geometry.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.63-alpha. Candidate.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {markExposedMedianEnds} from '../src/planet/medianEndCaps.ts';
import {emitMedianGeometry} from './legacy/legacyMedianGeometry.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import type {MedianStripSpec} from '../src/planet/chunkCorridorTypes.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
import type {MedianStation} from '../src/planet/medianStationJoin.ts';
const my=111132,mx=111320;
const st:MedianStation={opponentId:'other',station:1,e:0,s:10,side:-1,nx:-1,nz:0};
const a:MedianStripSpec={roadId:'r',roadName:'Median',ax:5,az:0,bx:5,bz:10,
  lat1:0,lon1:5/mx,lat2:-10/my,lon2:5/mx,widthM:2,yStart:1,yEnd:1,aslStart:1,aslEnd:1,endStation:st};
const b:MedianStripSpec={...a,ax:5.3,az:10,bx:5.3,bz:20,
  lat1:-10/my,lon1:5.3/mx,lat2:-20/my,lon2:5.3/mx,startStation:st,endStation:undefined,widthM:2.6};
// The old millimetre center gate would reject a 30cm lateral displacement.
const [l,r]=markExposedMedianEnds([a,b]);assert.ok(l.endJoin);assert.equal(l.endJoin,r.startJoin);
assert.equal(l.roundEnd,false);assert.equal(r.roundStart,false);
const j=l.endJoin;
assert.ok(j.widthM<=2&&j.x-j.widthM/2>=4-1e-8&&j.x+j.widthM/2<=6+1e-8);
const curb=createPosNormUvBuf(),turf=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
for(const m of [l,r])emitMedianGeometry(m,curb,turf,strips,createRoadSurfaceProjector(0,0,my,mx));
const material=new T.MeshBasicMaterial({side:T.DoubleSide});
const meshes=[curb,turf].map(buf=>new T.Mesh(toBufferGeometry(buf)!,material));
// Independently probe both sides of the seam, inside both layers and outside.
for(const z of [9.8,9.95,10,10.05,10.2])for(const x of [4.3,4.8,5.3,5.7,7]){
  const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObjects(meshes)
    .find(h=>h.face&&h.face.normal.y>.5);
  const h=Math.max(...strips.map(s=>deckTriangleElevation(s.triangles??[],-z/my,x/mx)??-Infinity));
  assert.equal(!!hit,x<7);assert.equal(Number.isFinite(h),x<7);
  if(hit)assert.ok(Math.abs(h-hit.point.y)<.001);
}
for(const changed of [
  {...b,startStation:undefined},
  {...b,startStation:{...st,station:1.01}},
  {...b,startStation:{...st,opponentId:'different'}},
  {...b,ax:9,bx:9},
  {...b,yStart:1.1},
]){
  const pair=markExposedMedianEnds([a,changed]);assert.equal(pair[0].endJoin,undefined);assert.equal(pair[0].roundEnd,true);
}
assert.equal(markExposedMedianEnds([a,b,{...b,bx:5.5}])[0].endJoin,undefined);
for(const mesh of meshes)mesh.geometry.dispose();material.dispose();
console.log('Shared source station width transition and 25 actual mesh/support probes; clipped and ambiguous controls PASS');
