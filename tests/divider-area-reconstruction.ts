/**
 * File: tests/divider-area-reconstruction.ts — production polygon area regression.
 * Node assert/fs, Three.js; depends on dividerAreaPlan.ts, dividerAreaMesh.ts,
 * chunkCorridorTopology.ts, corridor types, roadSurfaceTriangles.ts,
 * pedestrianDeckSupport.ts, chunkGeometryUtils.ts, localWgs84Metric.ts.
 * Consumer validateGeometry.mjs; deterministic local metres/WGS84 fixtures.
 * Verify overlap union, exact full finite area, absence of internal perimeter,
 * independent turf/concrete mesh and support, true crossing, separate grade,
 * and archived Belize candidate/area diagnostics. No visual acceptance claim.
 * v0.1.109 split-owner turf/support and internal wall negative controls.
 * v0.1.110 distinguishes legitimate transverse exterior shoulders from internal walls.
 * v0.1.112 same-reservation grade weld, separate-grade core controls.
 * v0.1.114 tests numerical contacts on thin finite residuals and a true outside query.
 * v0.1.115 acute-tip negative and real edge contact positive controls.
 * v0.1.104 wide/narrow/wide connected finish and separate narrow control.
 * Imports divider-local-weld.ts: local compatible edge-connected height regression.
 * Imports divider-grade-perimeter.ts: 3D perimeter and resident layer regression.
 * Imports divider-turf-band-ownership.ts: locally welded curb inset regression.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.104-alpha.
 */
import assert from 'node:assert/strict';
import './divider-local-weld.ts';
import './divider-grade-perimeter.ts';
import './divider-turf-band-ownership.ts';
import fs from 'node:fs';
import * as T from 'three';
import {planDividerAreas,type DividerFace} from '../src/planet/dividerAreaPlan.ts';
import {dividerContactPoints,pointInFiniteDividerFace} from '../src/planet/dividerFaceContact.ts';
import {faceHeightAt} from '../src/planet/dividerGradeWeld.ts';
import {dividerPhysicalExclusions} from '../src/planet/dividerPhysicalExclusions.ts';
import {northFrontLandingSections} from '../src/planet/northFrontLanding.ts';
import {emitDividerAreas} from '../src/planet/dividerAreaMesh.ts';
import {signedPolygonArea} from '../src/planet/finitePolygonDifference.ts';
import {boundedResidualFaces,MedianPolygonBudget} from '../src/planet/medianPolygonBudget.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {RoundaboutEnvelope,MedianStripSpec,ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const my=111132,mx=111320,context={junctions:new Map(),landings:new Map(),metric:{metersPerLat:my,metersPerLon:mx}};
const m=(id:string,a:number,b:number,w=4,y=1):MedianStripSpec=>({roadId:id,roadName:'fixture',ax:a,az:0,bx:b,bz:0,lat1:0,lon1:a/mx,lat2:0,lon2:b/mx,widthM:w,yStart:y,yEnd:y,aslStart:y,aslEnd:y});
// Thin residual: the contact lies only 0.05 micrometres beyond the edge,
// but a dimensionless barycentric tolerance rejects it on this aspect ratio.
const thin:DividerFace={minX:0,maxX:10,minZ:0,maxZ:.0001,source:m('thin-contact',0,10),index:0,
 ring:[{x:0,z:0,y:1},{x:0,z:.0001,y:1},{x:10,z:.0001,y:2},{x:10,z:0,y:2}]};
assert.ok(Math.abs(faceHeightAt(thin,{x:5,z:-5e-8})-1.5)<1e-9);
assert.ok(Math.abs(faceHeightAt(thin,{x:5,z:.00005})-1.5)<1e-9);
assert.throws(()=>faceHeightAt(thin,{x:5,z:-.001}),/outside finite face/);
// Expanded half-planes falsely admit both remote vertices beyond a thin
// acute tip. The polygons are genuinely disjoint; neither may own a seam.
const acute=[{x:0,z:0},{x:10,z:-.0001},{x:10,z:.0001}];
const beyond=[{x:-.003,z:0},{x:-.001,z:0},{x:-.002,z:.01}];
assert.equal(pointInFiniteDividerFace(beyond[1],acute),false);
assert.equal(dividerContactPoints(acute,beyond).length,0);
assert.equal(pointInFiniteDividerFace({x:-5e-8,z:0},acute),true);
const touching=[{x:10,z:-.0001},{x:11,z:0},{x:10,z:.0001}];
assert.ok(dividerContactPoints(acute,touching).some(p=>p.x===10&&p.z===.0001));
assert.ok(dividerContactPoints(acute,touching).some(p=>p.x===10&&p.z===-.0001));
const spans=[m('a',0,10),m('b',8,20),m('c',20,30)];
const plan=planDividerAreas(spans,[],context);
const area=(faces:typeof plan.concrete)=>faces.reduce((s,f)=>s+Math.abs(signedPolygonArea(f.ring)),0);
assert.ok(Math.abs(area(plan.concrete)-120)<1e-6,'full area exactly once');
assert.ok(Math.abs(area(plan.turf)-(30-.42)*(4-.42))<1e-5,'inset whole island not each span');
const perimeter=plan.concreteEdges.reduce((s,[a,b])=>s+Math.hypot(a.x-b.x,a.z-b.z),0);
assert.ok(Math.abs(perimeter-68)<1e-6,'no internal curb or overlap');
for(const edge of plan.concreteEdges)assert.ok(![8,10,20].some(x=>edge.every(p=>Math.abs(p.x-x)<1e-8)),'internal cap emitted');
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
function build(ms:MedianStripSpec[],roads:ResolvedRoadCorridor[]=[],owns:(m:MedianStripSpec)=>boolean=()=>true){
 const curb=createPosNormUvBuf(),turf=createPosNormUvBuf(),support:SurfaceStripCollider[]=[];
 emitDividerAreas(ms,roads,context,[],()=>curb,turf,support,createRoadSurfaceProjector(0,0,my,mx),[],owns);
 return {curb:new T.Mesh(toBufferGeometry(curb)!,mat),turf:turf.pos.length?new T.Mesh(toBufferGeometry(turf)!,mat):null,support};
}
let probes=0;
const v=build(spans);
for(const x of [7.99,8,8.01,9.99,10,10.01,19.99,20,20.01])for(const z of [-1.6,0,1.6]){
 const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(v.turf!).find(h=>h.face&&h.face.normal.y>.5);
 assert.ok(hit,'missing whole-island turf '+x+','+z);
 const y=Math.max(...v.support.map(s=>deckTriangleElevation(s.triangles??[],-z/my,x/mx)??-Infinity));
 assert.ok(Math.abs(hit.point.y-y)<.001,'visible/support parity');probes++;
}
v.curb.geometry.dispose();v.turf!.geometry.dispose();
// Runtime owner split: the narrow middle owner inherits continuous turf.
const splitSpans=[m('wide-left',0,10,4),m('neck',10,20,1.2),m('wide-right',20,30,4)];
const split=[build(splitSpans,[],s=>s.roadId==='neck'),build(splitSpans,[],s=>s.roadId!=='neck')];
assert.ok(split.every(s=>s.turf));
for(const x of [9.99,10.01,15,19.99,20.01]){
 const hits=new T.Raycaster(new T.Vector3(x,10,0),new T.Vector3(0,-1,0)).intersectObjects(split.map(s=>s.turf!));
 assert.ok(hits.some(h=>h.face&&h.face.normal.y>.5),'ownership seam lost landscape '+x);
 const y=Math.max(...split.flatMap(s=>s.support).map(s=>deckTriangleElevation(s.triangles??[],0,x/mx)??-Infinity));
 assert.ok(Math.abs(hits[0].point.y-y)<.001,'ownership seam support mismatch');
}
// A real width transition has exterior shoulder walls at x=10/20 for |z|>=.6.
// Only the shared central neck is interior. Require both no internal walls
// and actual exterior shoulders; a missing curb cannot make this test pass.
let shoulderWalls=0;
for(const s of split)for(const mesh of [s.curb,s.turf!]){
 const pos=mesh.geometry.getAttribute('position'),normal=mesh.geometry.getAttribute('normal');
 for(let i=0;i<pos.count;i+=3){
  if(![10,20].some(x=>[i,i+1,i+2].every(j=>Math.abs(pos.getX(j)-x)<1e-5))||Math.abs(normal.getY(i))>=.1)continue;
  const zs=[i,i+1,i+2].map(j=>pos.getZ(j)),lo=Math.min(...zs),hi=Math.max(...zs);
  assert.ok(hi<=-.15||lo>=.15,'internal ownership wall crosses continuous neck '+lo+','+hi);
  if(mesh===s.curb&&((lo>=.599&&hi<=2.001)||(hi<=-.599&&lo>=-2.001))&&hi-lo>.1)shoulderWalls++;
 }
 mesh.geometry.dispose();
}
assert.ok(shoulderWalls>=4,'real external width-transition curb shoulders must remain');
const narrow=planDividerAreas([m('a',0,10,1),m('b',10,20,1)],[],context);
assert.ok(Math.abs(area(narrow.concrete)-20)<1e-6);assert.equal(narrow.turf.length,0);
// Empty and collinear material clips cannot become infinite AABBs.
const budget=new MedianPolygonBudget();
assert.deepEqual(boundedResidualFaces([],[],budget),[]);
assert.deepEqual(boundedResidualFaces([{x:0,z:0},{x:1,z:0},{x:2,z:0}],[],budget),[]);
assert.throws(()=>boundedResidualFaces([{x:NaN,z:0}],[],budget),/Nonfinite polygon vertex/);
const shortTurf=planDividerAreas([{...m('short-turf',0,10,1.65001),taper:{startWidthM:1.64,endWidthM:1.65001,nx:0,nz:1}}],[],context);
assert.ok(Math.abs(area(shortTurf.concrete)-16.45005)<1e-6,'short material threshold preserves full concrete');
assert.equal(shortTurf.turf.length,0,'sub-centimetre turf cannot survive exterior inset');
// The physical component must retain turf through a 1.2m neck, not
// create two finished green islands. Separate narrow concrete stays bare.
const neck=[m('wide-left',0,10,4),m('neck',10,20,1.2),m('wide-right',20,30,4)];
const neckPlan=planDividerAreas(neck,[],context);
assert.ok(Math.abs(area(neckPlan.concrete)-92)<1e-6,'full concrete through neck');
assert.ok(neckPlan.turfEdges.every(([a,b])=>!([10,20].some(x=>Math.abs(a.x-x)<1e-7&&Math.abs(b.x-x)<1e-7&&Math.min(a.z,b.z)<-.15&&Math.max(a.z,b.z)>.15))),'no transverse turf cap through neck');
const neckMesh=build(neck);
for(const x of [9.99,10,10.01,12,15,18,19.99,20,20.01])for(const z of [-.15,0,.15]){
 const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(neckMesh.turf!).find(h=>h.face&&h.face.normal.y>.5);
 assert.ok(hit,'connected landscape neck '+x+','+z);
 const support=Math.max(...neckMesh.support.map(s=>deckTriangleElevation(s.triangles??[], -z/my,x/mx)??-Infinity));
 assert.ok(Math.abs(hit.point.y-support)<.001,'neck mesh/support parity');probes++;
}
neckMesh.curb.geometry.dispose();neckMesh.turf!.geometry.dispose();
const separateFinish=planDividerAreas([...neck,m('independent-concrete',32,42,1.2)],[],context);
assert.ok(separateFinish.turf.every(f=>f.source.roadId!=='independent-concrete'),'separate concrete remains unlandscaped');
// Same-reservation cells touching across a source grade change must share
// one physical station, without internal curbs or independent grass caps.
const gradeSpans=[{...m('grade-left',0,10),dividerBoundaryOwners:['left','right'] as const},
 {...m('grade-right',10,20,4,1.12),dividerBoundaryOwners:['left','right'] as const}];
const graded=planDividerAreas(gradeSpans,[],context);
assert.ok(Math.abs(area(graded.concrete)-80)<1e-6);
assert.ok(graded.concreteEdges.every(([a,b])=>!(Math.abs(a.x-10)<1e-6&&Math.abs(b.x-10)<1e-6)),'false internal grade curb');
const gradeMesh=build(gradeSpans);
assert.ok(gradeMesh.turf);
for(const x of [9.99,10,10.01])for(const z of [-1.5,0,1.5]){
 const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(gradeMesh.turf!).find(h=>h.face&&h.face.normal.y>.5);
 const support=Math.max(...gradeMesh.support.map(s=>deckTriangleElevation(s.triangles??[],-z/my,x/mx)??-Infinity));
 assert.ok(hit&&Math.abs(hit.point.y-support)<.001,'shared grade mesh/support');
 assert.ok(Math.abs(hit.point.y-1.21)<.005,'welded common station height');
}
gradeMesh.curb.geometry.dispose();gradeMesh.turf.geometry.dispose();
const separateGrade=planDividerAreas([gradeSpans[0],{...gradeSpans[1],dividerBoundaryOwners:['different-a','different-b']}],[],context);
assert.ok(separateGrade.concreteEdges.some(([a,b])=>Math.abs(a.x-10)<1e-6&&Math.abs(b.x-10)<1e-6),'unrelated grade boundary retained');
// Distant endpoints do not invalidate the actual locally same-grade core.
const ring:RoundaboutEnvelope={roadId:'core',info:{cx:0,cz:0,lat:0,lon:0,avgR:4,elev:2},halfW:1,layerY:0,innerRadiusM:3,outerRadiusM:5,exclusionRadiusM:6.5,ringAslM:2,ringLocalY:2,
 curve:{innerRadiusM:3,outerRadiusM:5,segments:64,circular:true,measured:false,sourceClosed:true}};
const slope={...m('slope',-20,20,2),yStart:1.32,yEnd:2.92,aslStart:1.32,aslEnd:2.92};
const slopePlan=planDividerAreas([slope],[],context,[ring]);
const inside=(f:typeof slopePlan.concrete[number],x:number,z:number)=>f.ring.every((a,i)=>{const b=f.ring[(i+1)%f.ring.length];return (b.x-a.x)*(z-a.z)-(b.z-a.z)*(x-a.x)<=1e-6;});
assert.ok(!slopePlan.concrete.some(f=>inside(f,0,0)),'actual same-grade core excludes slope');
assert.ok(slopePlan.concrete.some(f=>inside(f,10,0)),'exterior slope survives');
const highPlan=planDividerAreas([{...slope,yStart:5,yEnd:5,aslStart:5,aslEnd:5}],[],context,[ring]);
assert.ok(highPlan.concrete.some(f=>inside(f,0,0)),'separate elevated reservation survives');
const separated=planDividerAreas([m('a',0,10),m('b',12,20)],[],context);
assert.ok(Math.abs(area(separated.concrete)-72)<1e-6,'unprovenanced gap remains');
const stacked=planDividerAreas([m('ground',0,10),m('upper',0,10,4,5)],[],context);
assert.ok(Math.abs(area(stacked.concrete)-80)<1e-6,'separate levels not merged');
const coords:[number,number][]=[[5/my,15/mx],[-5/my,15/mx]];
const road:ResolvedRoadCorridor={road:{id:'cross',name:'Cross',ref:'',highway:'residential',surface:'asphalt',bridge:false,width:2,coords},
 pts:coords.map(([lat,lon],i)=>({lat,lon,e:lon*mx,s:-lat*my,y:.74,rawElev:.74,curveDrop:0,key:'cross'+i,overCanal:false})),
 width:2,halfW:1,layerY:.14,isFootway:false,isMajor:false,isResidential:true,roundabout:null,leftEdgeMode:['none'],rightEdgeMode:['none'],leftSidewalkBreaks:[[]],rightSidewalkBreaks:[[]],segIsCulvert:[false],segInRoundaboutZone:[false]};
const opened=build(spans,[road]);
for(const [x,expected] of [[5,true],[15,false],[25,true]] as const){
 const hits=new T.Raycaster(new T.Vector3(x,10,0),new T.Vector3(0,-1,0)).intersectObjects([opened.curb,opened.turf!]);
 const h=Math.max(...opened.support.map(s=>deckTriangleElevation(s.triangles??[],0,x/mx)??-Infinity));
 assert.equal(hits.length>0,expected);assert.equal(Number.isFinite(h),expected);probes++;
}
opened.curb.geometry.dispose();opened.turf!.geometry.dispose();mat.dispose();
// Actual archive uses the identical production planner; diagnostics are
// finite envelope coverage, not a claim of surveyed island completeness.
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const chunk=pack.bz_r90_c57,lat=17.5000,lon=-88.1989,metric=localWgs84Metric(lat);
const top=resolveChunkCorridorTopology(chunk,lat,lon,metric.metersPerLat,metric.metersPerLon,{sampleElevation:()=>2});
assert.ok(top.dividerCandidates?.length);
const real=planDividerAreas(top.dividerCandidates,top.roads,{junctions:top.junctions,landings:northFrontLandingSections(chunk.roads,metric.metersPerLat,metric.metersPerLon),roundabouts:top.roundabouts,metric},top.roundabouts,dividerPhysicalExclusions(top.waterwaySegments,top.measuredPavements??[]));
assert.ok(real.concrete.length>0&&real.turf.length>0);
console.log('Archived polygon area '+JSON.stringify({candidates:top.dividerCandidates.length,concreteFaces:real.concrete.length,turfFaces:real.turf.length,areaM2:area(real.concrete),perimeterEdges:real.concreteEdges.length}));
console.log('Divider area: '+probes+' mesh/support probes, full union/inset area, exterior-only curb, crossing and grade controls PASS');
