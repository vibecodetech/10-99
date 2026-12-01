/**
 * File: tests/narrow-median-taper.ts — finite varying-width median regression.
 * Depends on node assert, three, medianPairPolicy.ts, medianTaperProfile.ts,
 * chunkCorridorTypes.ts, medianEndCaps.ts, legacy/legacyMedianGeometry.ts,
 * medianVehicleOpenings.ts, roadSurfaceTriangles.ts, chunkGeometryUtils.ts,
 * pedestrianDeckSupport.ts, worldCollisionSystem.ts (type).
 * Consumer scripts/validateGeometry.mjs. Local metres/WGS84; deterministic,
 * no IO, survey or browser. Actual upward mesh/support probes plus independent
 * analytic straight carriageway clearance; clipped and wide negative controls.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.73. Candidate.
 * v0.1.74 grade-separated and diverging-grade negative controls, including
 * absence of generated median mesh/support and unchanged sidewalk ownership.
 * Includes shallow 8cm divergence with independent mesh/support probes.
 * v0.1.82 landscaped taper with independent turf mesh/support.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {finiteMedianSpan} from '../src/planet/medianPairPolicy.ts';
import {medianTurfSpan,medianWidthAt} from '../src/planet/medianTaperProfile.ts';
import {resolveDualCarriagewayMedians} from './legacy/legacyMedianPairing.ts';
import {type ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
import {markExposedMedianEnds} from '../src/planet/medianEndCaps.ts';
import {emitMedianGeometry} from './legacy/legacyMedianGeometry.ts';
import {cutMedianVehicleOpenings} from '../src/planet/medianVehicleOpenings.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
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
const a=road('a',[[0,0],[20,0]]),b=road('b',[[20,7.55],[0,6.9]]);
const candidates=resolveDualCarriagewayMedians([a,b],my,mx);assert.equal(candidates.length,1);
const m=markExposedMedianEnds(candidates)[0];assert.ok(m.taper);
assert.ok(m.taper.endWidthM-m.taper.startWidthM>.64);
assert.equal(m.widthM,m.taper.endWidthM);
const curb=createPosNormUvBuf(),turf=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
emitMedianGeometry(m,curb,turf,strips,createRoadSurfaceProjector(0,0,my,mx));
assert.equal(turf.pos.length,0);assert.equal(strips.length,1);
const material=new T.MeshBasicMaterial({side:T.DoubleSide}),mesh=new T.Mesh(toBufferGeometry(curb)!,material);
// Every actual top vertex must remain between both infinite straight edge
// half-planes; analytic distance is independent of the width planner.
const pos=mesh.geometry.getAttribute('position'),normal=mesh.geometry.getAttribute('normal');
for(let i=0;i<pos.count;i++)if(normal.getY(i)>.5){
 const x=pos.getX(i),z=pos.getZ(i);
 assert.ok(z>=3.059,'owner clearance');
 assert.ok((6.9+.0325*x-z)/Math.hypot(1,.0325)>=3.059,'opposing clearance');
}
// A wider location is now occupied where the old narrow rectangle left a gap.
for(const [x,z,inside] of [[5,3.5,true],[5,4.1,false],[15,4.1,true],[15,4.5,false],[10,2.95,false],[10,3.15,true]] as const){
 const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(mesh).find(h=>h.face&&h.face.normal.y>.5);
 const h=deckTriangleElevation(strips[0].triangles!,-z/my,x/mx);
 assert.equal(!!hit,inside);assert.equal(h!==null,inside);if(hit&&h!==null)assert.ok(Math.abs(h-hit.point.y)<.001);
}
// Preserve transverse road openings and interpolate actual clipped widths.
const cross=road('cross',[[10,-5],[10,12]],'Cross Street',3);
const cut=cutMedianVehicleOpenings(candidates,[cross]);assert.equal(cut.length,2);
for(const q of cut){
 assert.ok(q.taper);assert.ok(Math.max(q.ax,q.bx)<10||Math.min(q.ax,q.bx)>10);
 assert.ok(Math.abs(q.taper.startWidthM-medianWidthAt(m,q.ax/20))<1e-8);
 assert.ok(Math.abs(q.taper.endWidthM-medianWidthAt(m,q.bx/20))<1e-8);
}
const wide=finiteMedianSpan({e:0,s:0},{e:20,s:0},{e:20,s:10},{e:0,s:9},3,3);
assert.ok(wide?.taper);assert.ok(Math.abs(wide.width-2.88)<1e-9);
assert.ok(wide.taper.profile.endWidthM-wide.taper.profile.startWidthM>.99);
const landscaped=resolveDualCarriagewayMedians([road('wa',[[0,0],[20,0]]),road('wb',[[20,10],[0,9]])],my,mx);
assert.equal(landscaped.length,1);assert.ok(landscaped[0].taper);
const lc=createPosNormUvBuf(),lt=createPosNormUvBuf(),ls:SurfaceStripCollider[]=[];
emitMedianGeometry(markExposedMedianEnds(landscaped)[0],lc,lt,ls,createRoadSurfaceProjector(0,0,my,mx));
assert.equal(ls.length,2);assert.ok(lt.pos.length>0);
const lm=new T.Mesh(toBufferGeometry(lt)!,material);
// Actual inset widens toward the broad end, never intrudes into the road.
for(const [x,z,inside] of [[5,4.5,true],[5,6.7,false],[15,6.4,true],[15,6.9,false]] as const){
 const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(lm).find(h=>h.face&&h.face.normal.y>.5);
 const h=deckTriangleElevation(ls[1].triangles!,-z/my,x/mx);
 assert.equal(!!hit,inside);assert.equal(h!==null,inside);
 if(hit&&h!==null)assert.ok(Math.abs(h-hit.point.y)<.001);
}
lm.geometry.dispose();
const parallel=finiteMedianSpan({e:0,s:0},{e:20,s:0},{e:20,s:7.3},{e:0,s:7.3},3,3);
assert.ok(parallel);assert.equal(parallel.taper,undefined);
// Shallow divergence previously failed the 10cm eligibility threshold.
// Ground-level curb remains continuous, overhead fill follows both roads,
// and physical support must match the actual top mesh without road intrusion.
const shallow=resolveDualCarriagewayMedians([road('sa',[[0,0],[20,0]]),road('sb',[[20,6.98],[0,6.9]])],my,mx);
assert.equal(shallow.length,1);assert.ok(shallow[0].taper);
assert.ok(Math.abs(shallow[0].taper.endWidthM-shallow[0].taper.startWidthM-.08)<1e-6);
const sc=createPosNormUvBuf(),st=createPosNormUvBuf(),ss:SurfaceStripCollider[]=[];
emitMedianGeometry(markExposedMedianEnds(shallow)[0],sc,st,ss,createRoadSurfaceProjector(0,0,my,mx));
assert.equal(ss.length,1);
const sm=new T.Mesh(toBufferGeometry(sc)!,material);
for(const [x,z,inside] of [[18,3.89,true],[18,3.94,false],[18,3.04,false]] as const){
 const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(sm).find(h=>h.face&&h.face.normal.y>.5);
 const h=deckTriangleElevation(ss[0].triangles!,-z/my,x/mx);
 assert.equal(!!hit,inside);assert.equal(h!==null,inside);
 if(hit&&h!==null)assert.ok(Math.abs(hit.point.y-h)<.001);
}
// A nearby opposing road at a different elevation must not create a floating
// island or suppress either road's legitimate inner pedestrian edge.
for(const heights of [[2,2],[1.5,1]] as const){
 const ga=road('ga',[[0,0],[20,0]]),gb=road('gb',[[20,7.55],[0,6.9]]);
 gb.pts[0].y=heights[0];gb.pts[1].y=heights[1];
 const rejected=resolveDualCarriagewayMedians([ga,gb],my,mx);
 assert.equal(rejected.length,0);assert.equal(ga.rightEdgeMode[0],'sidewalk');
 assert.equal(ga.rightSidewalkBreaks[0].length,0);
 const gc=createPosNormUvBuf(),gt=createPosNormUvBuf(),gs:SurfaceStripCollider[]=[];
 for(const m of rejected)emitMedianGeometry(m,gc,gt,gs,createRoadSurfaceProjector(0,0,my,mx));
 assert.equal(toBufferGeometry(gc),null);assert.equal(gs.length,0);
}
// Mixed concrete/landscaped profile retains the whole solid and a finite inset.
const mixed=resolveDualCarriagewayMedians([road('ma',[[0,0],[20,0]]),road('mb',[[20,8.5],[0,7.2]])],my,mx);
assert.equal(mixed.length,1);assert.ok(mixed[0].taper);
const mm=markExposedMedianEnds(mixed)[0],green=medianTurfSpan(mm);assert.ok(green);
assert.ok(green.ax>mm.ax&&green.bx===mm.bx&&green.roundStart);
const mc=createPosNormUvBuf(),mt=createPosNormUvBuf(),ms:SurfaceStripCollider[]=[];
emitMedianGeometry(mm,mc,mt,ms,createRoadSurfaceProjector(0,0,my,mx));
assert.equal(ms.length,2);
const gm=new T.Mesh(toBufferGeometry(mt)!,material);
for(const [x,z,inside] of [[2,3.7,false],[18,4,true]] as const){
 const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(gm).find(h=>h.face&&h.face.normal.y>.5);
 const h=deckTriangleElevation(ms[1].triangles!,-z/my,x/mx);
 assert.equal(!!hit,inside);assert.equal(h!==null,inside);
 if(hit&&h!==null)assert.ok(Math.abs(h-hit.point.y)<.001);
}
gm.geometry.dispose();
sm.geometry.dispose();
mesh.geometry.dispose();material.dispose();
console.log('Finite narrow median taper, independent road clearance, mesh/support and clipped-width controls PASS');
