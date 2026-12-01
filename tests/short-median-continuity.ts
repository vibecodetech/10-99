/**
 * File: tests/short-median-continuity.ts — finite paired subdivision regression.
 * Depends on node assert, three, chunkCorridorTypes.ts, medianEndCaps.ts,
 * medianVehicleOpenings.ts, medianSpanLengthPolicy.ts, legacy/legacyMedianGeometry.ts,
 * chunkGeometryUtils.ts, roadSurfaceTriangles.ts, pedestrianDeckSupport.ts,
 * worldCollisionSystem.ts (type). Consumer scripts/validateGeometry.mjs.
 * Local metres/WGS84, deterministic, no persistent mutation/browser/survey.
 * Contract: retain 0.6m source subdivision with exact shared boundary,
 * independent mesh/support and true vehicle opening negatives.
 * v0.1.81 asymmetric roundabout-zone boundaries: finite inner sidewalk
 * exclusions survive, outer sides and grade-separated controls stay intact.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.81. Candidate.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {resolveDualCarriagewayMedians} from './legacy/legacyMedianPairing.ts';
import {type ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
import {markExposedMedianEnds} from '../src/planet/medianEndCaps.ts';
import {cutMedianVehicleOpenings} from '../src/planet/medianVehicleOpenings.ts';
import {canRetainMedianCandidate} from '../src/planet/medianSpanLengthPolicy.ts';
import {emitMedianGeometry} from './legacy/legacyMedianGeometry.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
const my=111132,mx=111320;
const road=(id:string,points:[number,number][],name='Fixture Boulevard',width=6):ResolvedRoadCorridor=>{
 const coords=points.map(([x,z]):[number,number]=>[-z/my,x/mx]),n=points.length-1;
 return {road:{id,name,highway:'primary',surface:'asphalt',bridge:false,width,ref:'',oneway:'yes',coords},
  pts:points.map(([e,s],i)=>({e,s,y:1,rawElev:1,curveDrop:0,lat:coords[i][0],lon:coords[i][1],key:id+i,overCanal:false})),
  width,halfW:width/2,layerY:.14,isFootway:false,isMajor:true,isResidential:false,roundabout:null,
  leftEdgeMode:Array(n).fill('sidewalk'),rightEdgeMode:Array(n).fill('sidewalk'),
  leftSidewalkBreaks:Array.from({length:n},()=>[]),rightSidewalkBreaks:Array.from({length:n},()=>[]),
  segIsCulvert:Array(n).fill(false),segInRoundaboutZone:Array(n).fill(false)};
};
const a=road('a',[[0,0],[20,0]]),b=road('b',[[20,7.3],[10.6,7.3],[10,7.3],[0,7.3]]);
const candidates=resolveDualCarriagewayMedians([a,b],my,mx);
assert.equal(candidates.length,3);
const short=candidates.find(m=>Math.hypot(m.bx-m.ax,m.bz-m.az)<1)!;
assert.ok(short&&Math.abs(short.bx-short.ax-.6)<1e-8);
assert.equal(markExposedMedianEnds([short]).length,0);
assert.equal(canRetainMedianCandidate(.24,true),false);
assert.equal(canRetainMedianCandidate(.6,false),false);
const chain=markExposedMedianEnds(candidates);
assert.equal(chain.length,3);
const mid=chain.find(m=>Math.hypot(m.bx-m.ax,m.bz-m.az)<1)!;
assert.ok(mid.startJoin&&mid.endJoin);
assert.equal(mid.roundStart,false);assert.equal(mid.roundEnd,false);
const curb=createPosNormUvBuf(),turf=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
for(const m of chain)emitMedianGeometry(m,curb,turf,strips,createRoadSurfaceProjector(0,0,my,mx));
const material=new T.MeshBasicMaterial({side:T.DoubleSide}),mesh=new T.Mesh(toBufferGeometry(curb)!,material);
// Independently probe both seams, the old missing interior and exterior.
for(const x of [9.9,10.05,10.3,10.55,10.7])for(const z of [3.3,3.65,4,4.5]){
 const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(mesh).find(h=>h.face&&h.face.normal.y>.5);
 const h=Math.max(...strips.map(s=>deckTriangleElevation(s.triangles??[],-z/my,x/mx)??-Infinity));
 assert.equal(!!hit,z<4.5);assert.equal(Number.isFinite(h),z<4.5);
 if(hit)assert.ok(Math.abs(hit.point.y-h)<.001);
}
// A real transverse street removes the short span and retains open pavement.
const cross=road('cross',[[10.3,-5],[10.3,12]],'Cross Street',3);
const cut=markExposedMedianEnds(cutMedianVehicleOpenings(candidates,[cross]));
assert.ok(cut.length>=2);assert.ok(cut.every(m=>Math.max(m.ax,m.bx)<10.3||Math.min(m.ax,m.bx)>10.3));
assert.ok(cut.every(m=>Math.hypot(m.bx-m.ax,m.bz-m.az)>=1));
// One approach enters the ring exclusion earlier than its opposite way.
// Only the paired interval is non-pedestrian; no solid is inferred in the ring.
const approach=road('approach',[[0,0],[20,0]]),opposite=road('opposite',[[15,8],[5,8]]);
opposite.segInRoundaboutZone[0]=true;
opposite.leftEdgeMode[0]='none';opposite.rightEdgeMode[0]='none';
assert.equal(resolveDualCarriagewayMedians([approach,opposite],my,mx).length,0);
assert.deepEqual(approach.rightSidewalkBreaks[0],[[.25,.75]]);
assert.equal(approach.rightEdgeMode[0],'sidewalk');
assert.deepEqual(approach.leftSidewalkBreaks[0],[]);
assert.deepEqual(opposite.rightSidewalkBreaks[0],[[0,1]]);
assert.equal(opposite.rightEdgeMode[0],'none');
assert.deepEqual(opposite.leftSidewalkBreaks[0],[]);
// Complete overlap suppresses only the ordinary inner sidewalk.
const full=road('full',[[0,0],[20,0]]),ring=road('ring',[[20,8],[0,8]]);
ring.segInRoundaboutZone[0]=true;
assert.equal(resolveDualCarriagewayMedians([full,ring],my,mx).length,0);
assert.equal(full.rightEdgeMode[0],'median');
assert.equal(full.leftEdgeMode[0],'sidewalk');
// A grade-separated opponent must not remove either real pedestrian side.
const high=road('high',[[20,8],[0,8]]),low=road('low',[[0,0],[20,0]]);
high.segInRoundaboutZone[0]=true;
for(const q of high.pts)q.y+=3;
assert.equal(resolveDualCarriagewayMedians([low,high],my,mx).length,0);
assert.equal(low.rightEdgeMode[0],'sidewalk');
assert.deepEqual(low.rightSidewalkBreaks[0],[]);
mesh.geometry.dispose();material.dispose();
console.log('Short paired median subdivision, 20 exact mesh/support probes, isolated fragment and true vehicle opening PASS');
