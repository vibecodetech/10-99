/**
 * File: tests/median-road-footprints.ts — regression for AUD-05/09/12.
 * Depends on node assert, three, chunkCorridorTypes.ts, medianVehicleOpenings.ts,
 * medianEndCaps.ts, legacy/legacyMedianGeometry.ts, roadSurfaceTriangles.ts,
 * chunkGeometryUtils.ts, pedestrianDeckSupport.ts, worldCollisionSystem.ts.
 * Consumer validateGeometry.mjs. Deterministic local metre/WGS84 fixtures.
 * Contract: finite parallel and same-owner vehicle conflict, grade-separated
 * negative, variable-width actual contact and retained exact mesh/support.
 * No IO, survey or browser acceptance. Knowledge world-reconstruction.md;
 * CHANGELOG v0.1.80. Candidate.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import type {MedianStripSpec,ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
import {cutMedianVehicleOpenings} from '../src/planet/medianVehicleOpenings.ts';
import {markExposedMedianEnds} from '../src/planet/medianEndCaps.ts';
import {emitMedianGeometry} from './legacy/legacyMedianGeometry.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
const my=111132,mx=111320;
const median:MedianStripSpec={roadId:'owner',roadName:'Median',ax:0,az:0,bx:20,bz:0,lat1:0,lon1:0,lat2:0,lon2:20/mx,
 widthM:1.4,taper:{startWidthM:.6,endWidthM:1.4,nx:0,nz:1},yStart:1.26,yEnd:1.26,aslStart:1.26,aslEnd:1.26};
function road(id:string,points:[number,number][],width:number,grade=1):ResolvedRoadCorridor{
 const coords=points.map(([x,z]):[number,number]=>[-z/my,x/mx]),n=points.length-1;
 return {road:{id,name:id,ref:'',highway:'residential',surface:'asphalt',width,bridge:false,coords},
  pts:points.map(([e,s],i)=>({e,s,y:grade,rawElev:grade,curveDrop:0,lat:coords[i][0],lon:coords[i][1],key:id+i,overCanal:false})),
  width,halfW:width/2,layerY:.14,isFootway:false,isMajor:false,isResidential:true,roundabout:null,
  leftEdgeMode:Array(n).fill('none'),rightEdgeMode:Array(n).fill('none'),leftSidewalkBreaks:Array.from({length:n},()=>[]),
  rightSidewalkBreaks:Array.from({length:n},()=>[]),segIsCulvert:Array(n).fill(false),segInRoundaboutZone:Array(n).fill(false)};
}
// Actual road lower edge z=.55; taper upper edge .3+.4*t intersects
// at exactly t=.625. Old max-width/parallel policy cannot express this.
const parallel=road('parallel',[[0,1.55],[20,1.55]],2);
const cut=cutMedianVehicleOpenings([median],[parallel]);assert.equal(cut.length,1);
assert.ok(Math.abs(cut[0].bx-12.5)<1e-6,'taper exact finite boundary');
assert.ok(Math.abs(cut[0].widthM-1.1)<1e-6);
assert.deepEqual(cutMedianVehicleOpenings([median],[road('clear',[[0,1.8],[20,1.8]],2)]),[median]);
assert.deepEqual(cutMedianVehicleOpenings([median],[road('high',[[0,0],[20,0]],2,3)]),[median]);
assert.deepEqual(cutMedianVehicleOpenings([median],[road('low',[[0,0],[20,0]],2,-1)]),[median]);
assert.equal(cutMedianVehicleOpenings([median],[road('owner',[[0,0],[20,0]],2)]).length,0);
const cross=road('cross',[[10,-5],[10,5]],2);
assert.equal(cutMedianVehicleOpenings([median],[cross]).length,2);
assert.deepEqual(cutMedianVehicleOpenings([median],[road('high-cross',[[10,-5],[10,5]],2,3)]),[median]);
// A finite bent road enters the island near its center but leaves both tails.
const bent=road('bend',[[5,2],[10,1.1],[15,2]],2);
const bentCuts=cutMedianVehicleOpenings([median],[bent]);assert.equal(bentCuts.length,2);
assert.ok(bentCuts[0].bx<10&&bentCuts[1].ax>10);
const curb=createPosNormUvBuf(),turf=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
for(const m of markExposedMedianEnds(cut))emitMedianGeometry(m,curb,turf,strips,createRoadSurfaceProjector(0,0,my,mx));
const mat=new T.MeshBasicMaterial({side:T.DoubleSide}),mesh=new T.Mesh(toBufferGeometry(curb)!,mat);
for(const [x,z,inside] of [[3,0,true],[9,.3,true],[9,.6,false],[13,0,false],[17,0,false]] as const){
 const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(mesh).find(h=>h.face&&h.face.normal.y>.5);
 const y=deckTriangleElevation(strips.flatMap(s=>s.triangles??[]),-z/my,x/mx);
 assert.equal(!!hit,inside);assert.equal(y!==null,inside);
 if(hit&&y!==null)assert.ok(Math.abs(hit.point.y-y)<.001);
}
mesh.geometry.dispose();mat.dispose();
console.log('Finite median road footprint: exact taper station, parallel and same-owner conflict, separated grades, five mesh/support probes PASS');
