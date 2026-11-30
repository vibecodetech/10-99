/**
 * File: tests/civil-ownership-repair.ts — integrated finite surface ownership.
 * Engineering fixture; node assert, three, roundaboutApproachTop.ts,
 * finitePolygonDifference.ts, corridorGradeOverlap.ts, roadPathOwnership.ts,
 * chunkCorridorTypes.ts, roadSurfaceTriangles.ts, pedestrianDeckSupport.ts,
 * chunkGeometryUtils.ts. Consumer scripts/validateGeometry.mjs.
 * Local metres/WGS84; synthetic deterministic grade, no IO or survey.
 * Positive/negative ring clipping, no support under clipped pavement,
 * grade-separated mapped path and genuine overlapping path controls.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.83 candidate.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {clipApproachTop,emitClippedApproachTop} from '../src/planet/roundaboutApproachTop.ts';
import {surfaceGradesMayMeet} from '../src/planet/corridorGradeOverlap.ts';
import {cutInferredSidewalkOverlaps} from '../src/planet/roadPathOwnership.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {createRoadSurfaceProjector,type RoadSurfaceQuad} from '../src/planet/roadSurfaceTriangles.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import type {RoundaboutEnvelope,ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
const my=111132,mx=111320,p=(x:number,z:number,y=2)=>({x,y,z});
const q:RoadSurfaceQuad=[p(-20,-2),p(-20,2),p(20,2),p(20,-2)];
const ring:RoundaboutEnvelope={roadId:'ring',info:{cx:0,cz:0,lat:0,lon:0,avgR:8,elev:2},halfW:2,layerY:.2,innerRadiusM:6,outerRadiusM:10,exclusionRadiusM:12,ringLocalY:2,ringAslM:2,curve:{innerRadiusM:6,outerRadiusM:10,segments:64,circular:true,measured:true}};
const tris=clipApproachTop(q,[ring]);assert.ok(tris?.length);
const buf=createPosNormUvBuf();emitClippedApproachTop(buf,tris,q,0,5,.3);
const mat=new T.MeshBasicMaterial({side:T.DoubleSide}),mesh=new T.Mesh(toBufferGeometry(buf)!,mat);
const project=createRoadSurfaceProjector(0,0,my,mx),support=tris.map(([a,b,c])=>project(a,b,c,c)[0]);
// Independent samples on both tails and through the protected core.
for(const [x,z,expected] of [[-15,0,true],[15,0,true],[-10.1,0,true],[10.1,0,true],[-9.9,0,false],[0,0,false],[9.9,0,false],[15,3,false]] as const){
 const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(mesh).find(h=>h.face&&h.face.normal.y>.5);
 const y=deckTriangleElevation(support,-z/my,x/mx);
 assert.equal(!!hit,expected);assert.equal(y!==null,expected);
 if(hit&&y!==null)assert.ok(Math.abs(hit.point.y-y)<.001);
}
assert.equal(clipApproachTop(q,[{...ring,ringLocalY:5}]),null);
assert.equal(clipApproachTop(q,[{...ring,curve:{...ring.curve!,measured:false}}]),null);
assert.deepEqual(clipApproachTop([p(-1,-1),p(-1,1),p(1,1),p(1,-1)],[ring]),[]);
assert.equal(clipApproachTop([p(11,-1),p(11,1),p(15,1),p(15,-1)],[ring]),null);
assert.equal(surfaceGradesMayMeet(2,2,4,4),false);
assert.equal(surfaceGradesMayMeet(2,4,3,3),true);
assert.throws(()=>surfaceGradesMayMeet(2,NaN,3,3),RangeError);
const road=(id:string,z:number,y:number,foot:boolean):ResolvedRoadCorridor=>{
 const coords:[number,number][]=[[-z/my,0],[-z/my,20/mx]];
 const width=foot?2:6;
 return {road:{id,name:id,highway:foot?'footway':'secondary',surface:'concrete',width,ref:'',bridge:false,coords},
  pts:coords.map(([lat,lon],i)=>({e:i*20,s:z,y,rawElev:y,curveDrop:0,lat,lon,key:id+i,overCanal:false})),
  width,halfW:width/2,layerY:.1,isFootway:foot,isMajor:!foot,isResidential:false,roundabout:null,
  leftEdgeMode:['sidewalk'],rightEdgeMode:['sidewalk'],leftSidewalkBreaks:[[]],rightSidewalkBreaks:[[]],
  segIsCulvert:[false],segInRoundaboutZone:[false]};
};
const low=road('low',0,2,false);cutInferredSidewalkOverlaps([low,road('high-path',4,4,true)]);
assert.equal(low.rightSidewalkBreaks[0].length,0);
cutInferredSidewalkOverlaps([low,road('ground-path',4,2,true)]);
assert.ok(low.rightSidewalkBreaks[0].length);
mesh.geometry.dispose();mat.dispose();
console.log('Measured core ownership, 8 independent mesh/support probes, grade-separated pedestrian controls PASS');
