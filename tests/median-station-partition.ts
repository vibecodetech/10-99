/**
 * File: tests/median-station-partition.ts — overlapping finite source intervals.
 * Node assert and Three.js. Consumers validateGeometry.mjs; depends on
 * medianCandidatePartition.ts, medianWideningPolicy.ts, medianEndCaps.ts,
 * legacy/legacyMedianGeometry.ts, chunkGeometryUtils.ts, roadSurfaceTriangles.ts,
 * pedestrianDeckSupport.ts. SI metres and WGS84; immutable fixtures.
 * Verify partition, true gap preservation, taper and physical turf seam;
 * no survey, browser or real-world acceptance. Changelog v0.1.100.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {partitionMedianCandidates} from '../src/planet/medianCandidatePartition.ts';
import {planWideningSpan,type WideningCandidate} from '../src/planet/medianWideningPolicy.ts';
import {markExposedMedianEnds} from '../src/planet/medianEndCaps.ts';
import {emitMedianGeometry} from './legacy/legacyMedianGeometry.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import type {MedianStripSpec} from '../src/planet/chunkCorridorTypes.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
const candidate=(j:number,lo:number,hi:number):WideningCandidate=>({i:0,j,seed:true,expanded:true,span:{lo,hi,side:1,taper:undefined,width:3,offset:4.5,nx:0,nz:1}});
const original=[candidate(1,0,.6),candidate(2,.4,1)];
const split=partitionMedianCandidates(original);
assert.equal(split[0].span.hi,.5);assert.equal(split[1].span.lo,.5);
assert.equal(original[0].span.hi,.6);
for(const inputs of [[candidate(1,0,.4),candidate(2,.6,1)],[candidate(1,0,.6),candidate(4,.4,1)],[candidate(1,0,1),candidate(2,.3,.5)],[...original,candidate(3,.45,.55)]])
 assert.deepEqual(partitionMedianCandidates(inputs),inputs);
// A partially closed source chord must retain its positive-width section.
const tip=planWideningSpan({e:0,s:0},{e:40,s:0},{e:40,s:14},{e:0,s:5.8},3,3);
assert.ok(tip?.span.taper);assert.ok(tip.span.lo>0&&tip.span.lo<.3);
assert.equal(tip.span.hi,1);assert.ok(Math.abs(tip.span.taper.profile.startWidthM-.45)<1e-9);
// Actual emitted mesh and exact support at the shared internal station.
const my=111132,mx=111320;
const station=(t:number)=>({opponentId:'opposite',station:t,e:t*40,s:0,side:1 as const,nx:0,nz:1});
const spans=split.map(({span:s}):MedianStripSpec=>({roadId:'owner',roadName:'fixture',ax:s.lo*40,az:4.5,bx:s.hi*40,bz:4.5,lat1:-4.5/my,lon1:s.lo*40/mx,lat2:-4.5/my,lon2:s.hi*40/mx,widthM:s.width,yStart:1,yEnd:1,aslStart:1,aslEnd:1,startStation:station(s.lo),endStation:station(s.hi)}));
const joined=markExposedMedianEnds(spans);
assert.ok(joined[0].endJoin);assert.equal(joined[0].endJoin,joined[1].startJoin);
const curb=createPosNormUvBuf(),turf=createPosNormUvBuf(),support:SurfaceStripCollider[]=[];
for(const s of joined)emitMedianGeometry(s,curb,turf,support,createRoadSurfaceProjector(0,0,my,mx));
const mat=new T.MeshBasicMaterial({side:T.DoubleSide}),mesh=new T.Mesh(toBufferGeometry(turf)!,mat);
for(const x of [19.8,19.98,20,20.02,20.2]){
 const hit=new T.Raycaster(new T.Vector3(x,10,4.5),new T.Vector3(0,-1,0)).intersectObject(mesh).find(h=>h.face&&h.face.normal.y>.5);
 assert.ok(hit,'missing seam turf '+x);
 const y=Math.max(...support.map(s=>deckTriangleElevation(s.triangles??[],-4.5/my,x/mx)??-Infinity));
 assert.ok(Math.abs(y-hit.point.y)<.001,'support seam '+x);
}
mesh.geometry.dispose();mat.dispose();
console.log('Finite station partition, converging tip and five turf/support probes PASS');
