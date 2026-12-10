/**
 * File: tests/divider-grade-perimeter.ts — elevation-aware finite perimeter regression.
 * L3 deterministic numeric geometry tests; owns fixture faces/edges only.
 * Depends on dividerAreaLayerMesh.ts, pedestrianDeckSupport.ts, meshQuadBuffer.ts,
 * polygonResidualBoundary.ts, dividerAreaComponents.ts,
 * dividerGradeWeld.ts, medianPolygonBudget.ts, dividerAreaPlan.ts (type),
 * chunkCorridorTypes.ts (type), roadSurfaceTriangles.ts (type), node:assert/strict.
 * Consumer: tests/divider-area-reconstruction.ts via scripts/validateGeometry.mjs.
 * Local east/up/south metres. Verify exposed edges of separate grade layers,
 * actual welded contacts, slope divergence, subdivision and numerical seams.
 * Numeric mesh/support fixture with injected metric chart, no GPU, native
 * archive, survey, IO or persistent state changes.
 * Failure: assertion prevents acceptance; no skipped or weakened controls.
 * Knowledge: core-dependencies.md, recording-audit-register.md; v0.1.117 candidate.
 */
import assert from 'node:assert/strict';
import * as perimeter from '../src/planet/polygonResidualBoundary.ts';
import {dividerAreaComponents} from '../src/planet/dividerAreaComponents.ts';
import {compatibleReservationGrade,weldDividerFaces} from '../src/planet/dividerGradeWeld.ts';
import {MedianPolygonBudget} from '../src/planet/medianPolygonBudget.ts';
import {deckTriangleElevation,type DeckVertex,type DeckTriangle} from '../src/planet/pedestrianDeckSupport.ts';
import type {PosNormUvBuf} from '../src/planet/meshQuadBuffer.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
import type {DividerFace} from '../src/planet/dividerAreaPlan.ts';
import type {MedianStripSpec} from '../src/planet/chunkCorridorTypes.ts';
import type {RoadSurfacePoint as P} from '../src/planet/roadSurfaceTriangles.ts';
type Edge=readonly[P,P];
const {residualBoundaryEdges,edgeOnSegment,edgeOnOrientedSurfaceSegment}=perimeter;
const near=(a:number,b:number,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} != ${b}`);
const length=(edges:readonly Edge[])=>edges.reduce((n,[a,b])=>n+Math.hypot(a.x-b.x,a.z-b.z),0);
const point=(x:number,z:number,y=0):P=>({x,y,z});
const rect=(x:number,z:number,w:number,h:number,y=0):P[]=>[point(x,z,y),point(x,z+h,y),point(x+w,z+h,y),point(x+w,z,y)];
const seam=(edges:readonly Edge[],x:number,lo:number,hi:number)=>edges.filter(e=>e.every(p=>Math.abs(p.x-x)<1e-7&&p.z>=lo-1e-7&&p.z<=hi+1e-7));
function square(id:string,x:number,z:number,y:number):DividerFace{
 const source:MedianStripSpec={roadId:id,roadName:'fixture',ax:x,az:z,bx:x+1,bz:z,lat1:0,lon1:0,lat2:0,lon2:0,widthM:1,yStart:y,yEnd:y,aslStart:y,aslEnd:y,dividerBoundaryOwners:['shared','other']};
 return {source,index:0,minX:x,maxX:x+1,minZ:z,maxZ:z+1,ring:rect(x,z,1,1,y)};
}
// The two ends meet along a complete projected edge, but belong to separate
// levels there. Seven genuine contacts elsewhere make one global component.
const chain=[square('a',0,0,0),square('b',-1,0,.1),square('c',-1,1,.2),square('d',-1,2,.3),square('e',0,2,.4),square('f',1,2,.5),square('g',1,1,.6),square('h',1,0,.7)];
const height=(f:DividerFace)=>f.source.yStart;
const groups=dividerAreaComponents(chain,new MedianPolygonBudget(),height,(a,b,p)=>compatibleReservationGrade(a,b,p,height));
assert.equal(groups.length,1,'global component must include both levels');
const welded=weldDividerFaces(groups[0],height,new MedianPolygonBudget());
const edges=residualBoundaryEdges(welded.map(f=>f.ring));
const endEdges=seam(edges,1,0,1);
assert.equal(endEdges.length,2,'both unwelded exterior edges must survive');
near(length(endEdges),2);near(length(edges),18);
// The real adjoining faces may weld one endpoint to another neighbor, but
// the unwelded edge must retain the source-side grade at both endpoints.
const endHeights=endEdges.map(e=>e.map(p=>p.y).sort((a,b)=>a-b)).sort((a,b)=>a[0]-b[0]);
near(endHeights[0][0],0);near(endHeights[0][1],0);near(endHeights[1][0],.65);near(endHeights[1][1],.7);
const reversed=residualBoundaryEdges([...welded].reverse().map(f=>f.ring));
near(length(reversed),18);assert.equal(seam(reversed,1,0,1).length,2);
// Genuine planar shared seams cancel across T-junction subdivision.
const tee=residualBoundaryEdges([rect(0,0,2,2),rect(2,0,2,1),rect(2,1,2,1)]);
near(length(tee),12);assert.equal(seam(tee,2,0,2).length,0);
// Entire shared affine edges must agree even on sloping terrain.
const slope=(p:P)=>({...p,y:.2*p.z+.05*p.x});
const sloping=residualBoundaryEdges([rect(0,0,2,2).map(slope),rect(2,0,2,1).map(slope),rect(2,1,2,1).map(slope)]);
near(length(sloping),12);assert.equal(seam(sloping,2,0,2).length,0);
// A single equal-height endpoint is insufficient evidence of a weld.
const divergent=residualBoundaryEdges([rect(0,0,1,1),rect(1,0,1,1).map(p=>({...p,y:p.z*.1}))]);
near(length(divergent),8);assert.equal(seam(divergent,1,0,1).length,2);
// Stacked same-direction duplicate boundaries must not erase a level.
const stacked=residualBoundaryEdges([rect(0,0,1,1),rect(0,0,1,1,.4)]);
near(length(stacked),8);assert.equal(stacked.length,8);
const duplicate=residualBoundaryEdges([rect(0,0,1,1),rect(0,0,1,1)]);
near(length(duplicate),4);assert.equal(duplicate.length,4);
// Retain the existing sub-micrometre seam behavior and real gap control.
const numerical=residualBoundaryEdges([rect(0,0,2.00000049,2),rect(2.00000051,0,1.99999949,2,.00000002)]);
near(length(numerical),12,1e-5);
const gap=residualBoundaryEdges([rect(0,0,2,2),rect(2.01,0,1.99,2)]);
near(length(gap),15.98);
// XY-only helper intentionally recognizes a raised curb above its base.
assert.equal(edgeOnSegment([point(0,0,.16),point(1,0,.16)],point(0,0),point(1,0)),true);
// Perimeter material/resident ownership must follow the actual oriented
// source edge, not a horizontally coincident face within the old 4cm band.
const ownerEdge:Edge=[point(1,0,.035),point(1,1,.035)];
assert.equal(edgeOnOrientedSurfaceSegment(ownerEdge,point(1,0,.035),point(1,1,.035)),true);
assert.equal(edgeOnOrientedSurfaceSegment(ownerEdge,point(1,0,0),point(1,1,0)),false);
assert.equal(edgeOnOrientedSurfaceSegment(ownerEdge,point(1,1,.035),point(1,0,.035)),false);
assert.equal(edgeOnOrientedSurfaceSegment([point(1,.2,.035),point(1,.8,.035)],...ownerEdge),true);
assert.equal(edgeOnOrientedSurfaceSegment([point(1,-.001,.035),point(1,.8,.035)],...ownerEdge),false);
// Each actual exterior edge has at least one correctly oriented source
// witness in the same welded component, including the two separated ends.
for(const edge of edges)assert.ok(welded.some(f=>f.ring.some((p,i)=>edgeOnOrientedSurfaceSegment(edge,p,f.ring[(i+1)%f.ring.length]))));
assert.throws(()=>residualBoundaryEdges([rect(0,0,1,1,NaN)]),/Invalid divider perimeter edge/);
// Use the actual extracted production emitter and real quad buffer. The
// explicit affine fixture projection is injected via its production contract;
// no production geodesy or full world collision registration is claimed.
const {emitDividerAreaLayer}=await import('../src/planet/dividerAreaLayerMesh.ts');
const vertex=(p:P):DeckVertex=>[-p.z/100000,p.x/100000,p.y];
const project=(a:P,b:P,c:P,d:P):readonly DeckTriangle[]=>[[vertex(a),vertex(b),vertex(c)],[vertex(a),vertex(c),vertex(d)]];
const buffer=():PosNormUvBuf=>({pos:[],norm:[],uv:[]});
const emit=(ids:readonly string[])=>{
 const buffers=new Map(chain.map(f=>[f.source.roadId,buffer()])),strips:SurfaceStripCollider[]=[];
 emitDividerAreaLayer(welded,edges,m=>buffers.get(m.roadId)!,strips,project,.24,0,m=>ids.includes(m.roadId));
 return {buffers,strips};
};
const aOnly=emit(['a']),hOnly=emit(['h']);
// Independently count vertical triangles on the shared projected edge;
// top triangles have positive vertical normal and must not count as walls.
const wallCount=(buf:PosNormUvBuf,x:number,z0:number,z1:number)=>{
 let count=0;
 for(let i=0;i<buf.pos.length;i+=9){
  if(Math.abs(buf.norm[i+1])>1e-8)continue;
  if([0,3,6].every(j=>Math.abs(buf.pos[i+j]-x)<1e-7&&buf.pos[i+j+2]>=z0-1e-7&&buf.pos[i+j+2]<=z1+1e-7))count++;
 }
 return count;
};
assert.equal(wallCount(aOnly.buffers.get('a')!,1,0,1),2);
assert.equal(wallCount(hOnly.buffers.get('h')!,1,0,1),2);
assert.equal(wallCount(aOnly.buffers.get('a')!,0,0,1),0,'no wall at actual welded seam');
for(const [out,id,x,z] of [[aOnly,'a',.5,.5],[hOnly,'h',1.5,.5]] as const){
 assert.equal(out.strips.length,1);
 for(const [key,buf] of out.buffers)if(key!==id)assert.equal(buf.pos.length,0,'nonresident buffer unchanged');
 const buf=out.buffers.get(id)!;
 // Convert emitted top vertices independently to fixture geography and
 // compare the complete triangle stream to registered support triangles.
 const meshTriangles:DeckTriangle[]=[];
 for(let i=0;i<buf.pos.length;i+=9)if(buf.norm[i+1]>0){
  const v=(j:number):DeckVertex=>[-buf.pos[i+j+2]/100000,buf.pos[i+j]/100000,buf.pos[i+j+1]];
  meshTriangles.push([v(0),v(3),v(6)]);
 }
 assert.deepEqual(out.strips[0].triangles,meshTriangles);
 const support=deckTriangleElevation(out.strips[0].triangles!,-z/100000,x/100000);
 const expected=meshTriangles[0][0][2];
 assert.notEqual(support,null);near(support!,expected,1e-6);
 assert.equal(deckTriangleElevation(out.strips[0].triangles!,0,-.0001),null);
}
// Both near-grade faces are exterior at the interface when independent
// owner tolerance is 3cm. Verify no 4cm matcher misroutes their walls.
const low=square('low',0,0,0),high=square('high',1,0,.035);
low.source.dividerBoundaryOwners=['low-left','low-right'];
high.source.dividerBoundaryOwners=['high-left','high-right'];
assert.equal(dividerAreaComponents([low,high],new MedianPolygonBudget(),height,(a,b,p)=>compatibleReservationGrade(a,b,p,height)).length,2);
const pair=[low,high],pairEdges=residualBoundaryEdges(pair.map(f=>f.ring));
const lowBuf=buffer(),highBuf=buffer(),pairStrips:SurfaceStripCollider[]=[];
emitDividerAreaLayer(pair,pairEdges,m=>m===low.source?lowBuf:highBuf,pairStrips,project,.24,0,m=>m===high.source);
assert.equal(lowBuf.pos.length,0);assert.equal(wallCount(highBuf,1,0,1),2);
assert.equal(pairStrips.length,1);
// Orchestration must handle this explicit error and rollback; the layer
// alone intentionally does not own rollback state.
assert.throws(()=>emitDividerAreaLayer(pair,[[point(99,0),point(99,1)]],()=>buffer(),[],project,.24,0,()=>true),/Unowned divider perimeter edge/);
console.log(JSON.stringify({connectedComponents:groups.length,physicalPerimeterM:length(edges),separateEndEdges:endEdges.length,endHeights,teePerimeterM:length(tee),slopingPerimeterM:length(sloping),stackedPerimeterM:length(stacked),residentWallTriangles:4,topSupportStreamParity:'PASS',nearGradeResidentWall:'PASS',controls:'PASS'}));
