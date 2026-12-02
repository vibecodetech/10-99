/**
 * File: tests/finite-sidewalk-polygon-mesh.ts — residual polygon and curb controls.
 * Engineering validation, no rendering dependency, source mutation, IO or survey.
 * Depends on finiteSidewalkVehicleCut.ts, finiteSidewalkPolygonMesh.ts,
 * civilPavementClip.ts, civilFootprintGeometry.ts, roadSurfaceTriangles.ts,
 * roadSidewalkSpans.ts and pedestrianDeckSupport.ts. Consumer validateGeometry.mjs.
 * Local metres and WGS84; deterministic analytic fixture. Native Cleghorn
 * coverage is independently checked by finite-sidewalk-vehicle-cuts.ts.
 * Imports sidewalk-ground-clearance.ts to exercise independent ground blockers.
 * Contracts: area preservation, actual top/paint overlap, boundary-only walls,
 * retained hard cuts, stale charts and grade-separated negative controls.
 * Knowledge consolidated-repair-working.md. Status: uncommitted candidate.
 */
import './sidewalk-ground-clearance.ts';
import assert from 'node:assert/strict';
import {finiteSidewalkIntersections,type FiniteSidewalkChart} from '../src/planet/finiteSidewalkVehicleCut.ts';
import {planFiniteSidewalkMesh,emitFiniteSidewalkMesh} from '../src/planet/finiteSidewalkPolygonMesh.ts';
import {civilArea,intersectCivilConvex} from '../src/planet/civilFootprintGeometry.ts';
import {createPavementExclusionIndex} from '../src/planet/civilPavementClip.ts';
import {polygonBounds} from '../src/planet/medianPolygonBudget.ts';
import {createRoadSurfaceVertexProjector,type RoadSurfacePoint as P,type RoadSurfaceQuad} from '../src/planet/roadSurfaceTriangles.ts';
import {deckTriangleElevation,type DeckTriangle} from '../src/planet/pedestrianDeckSupport.ts';
import {edgeOnSegment} from '../src/planet/polygonResidualBoundary.ts';
import type {PosNormUvBuf} from '../src/planet/meshQuadBuffer.ts';
const pt=(x:number,z:number,y=1):P=>({x,y,z});
const q:RoadSurfaceQuad=[pt(0,0),pt(0,2),pt(4,2),pt(4,0)];
const chart={quad:q,triangles:[[q[0],q[1],q[2]],[q[0],q[2],q[3]]] as const,planar:true};
const v=[pt(1,1),pt(3,3),pt(3,1)] as const;
const a:FiniteSidewalkChart={vehicle:chart.triangles,left:chart,right:chart,bounds:polygonBounds(q)};
const b:FiniteSidewalkChart={...a,vehicle:[v],bounds:polygonBounds(v)};
const records=finiteSidewalkIntersections(a,b,true),cuts=records.map(r=>r.interval);
assert.ok(records.length>0);
const raised=q.map(p=>({...p,y:p.y+.16})) as unknown as RoadSurfaceQuad;
const plan=planFiniteSidewalkMesh(raised,.16,0,1,cuts,records,0,.5)!;assert.ok(plan);
const area=(p:typeof plan)=>p.triangles.reduce((n,t)=>n+Math.abs(civilArea(t)),0);
// Analytic triangle intersection: ∫[1,2](x−1)dx + ∫[2,3]1dx = 1.5 m².
assert.ok(Math.abs(area(plan)-6.5)<1e-8);
const buffer=():PosNormUvBuf=>({pos:[],norm:[],uv:[]});
const mesh=buffer(),paint=buffer();emitFiniteSidewalkMesh(plan,mesh,.16,true,paint);
const project=createRoadSurfaceVertexProjector(17.5,-88.2,110000,106000);
const geo=plan.triangles.map(t=>t.map(project) as unknown as DeckTriangle);
let topArea=0,walls=0,paintArea=0;
const read=(b:PosNormUvBuf,i:number)=>[0,3,6].map(k=>pt(b.pos[i+k],b.pos[i+k+2],b.pos[i+k+1])) as unknown as readonly[P,P,P];
// Independently inspect each emitted triangle, including real curb risers.
for(let i=0;i<mesh.pos.length;i+=9){
 const t=read(mesh,i);assert.ok(Math.abs(Math.hypot(...mesh.norm.slice(i,i+3))-1)<1e-8);
 if(mesh.norm[i+1]>.5){
  topArea+=Math.abs(civilArea(t));assert.ok(Math.abs(civilArea(intersectCivilConvex(t,v)))<1e-8);
  const c=pt(t.reduce((s,p)=>s+p.x,0)/3,t.reduce((s,p)=>s+p.z,0)/3,1.16);
  const [lat,lon,h]=project(c);assert.ok(Math.abs(deckTriangleElevation(geo,lat,lon)!-h)<1e-5);
 }else{
  // Every wall lies on an original shoulder or an actual vehicle edge;
  // artificial station boundaries and internal tessellation must stay clear.
  const p=t[0],r=t.find(x=>Math.hypot(x.x-p.x,x.z-p.z)>1e-8);assert.ok(r);
  assert.ok(edgeOnSegment([p,r],q[0],q[3])||edgeOnSegment([p,r],q[1],q[2])||v.some((x,j)=>edgeOnSegment([p,r],x,v[(j+1)%3])));
  walls++;
 }
}
assert.ok(Math.abs(topArea-6.5)<1e-8&&walls>0);
// Top paint is fully contained in surviving support, never the cut opening.
for(let i=0;i<paint.pos.length;i+=9){
 if(paint.norm[i+1]<.5)continue;
 const t=read(paint,i),n=Math.abs(civilArea(t));paintArea+=n;
 assert.ok(Math.abs(civilArea(intersectCivilConvex(t,v)))<1e-8);
 const cover=plan.triangles.reduce((s,p)=>s+Math.abs(civilArea(intersectCivilConvex(t,p))),0);
 assert.ok(Math.abs(cover-n)<1e-8);
}
assert.ok(paintArea>0);
for(const [x,z,expected] of [[.5,1,true],[2,.5,true],[2,1.5,false],[3.5,1.5,true]] as const){
 const [lat,lon]=project(pt(x,z));assert.equal(deckTriangleElevation(geo,lat,lon)!==null,expected);
}
// Independent hard interval and building exclusion must remain removed.
const hard:[number,number]=[0,.125];
const blocked=[pt(3.5,0),pt(3.5,1),pt(4,1),pt(4,0)];
const veto=planFiniteSidewalkMesh(raised,.16,0,1,[...cuts,hard],records,0,.5,createPavementExclusionIndex([{ring:blocked,bounds:polygonBounds(blocked)}]))!;
assert.ok(Math.abs(area(veto)-5)<1e-8);
assert.equal(planFiniteSidewalkMesh(raised,.16,0,1,cuts.map(c=>[...c] as [number,number]),records,0,.5),null);
const moved=raised.map(p=>({...p,x:p.x+.01})) as unknown as RoadSurfaceQuad;
assert.equal(planFiniteSidewalkMesh(moved,.16,0,1,cuts,records,0,.5),null);
const high={...b,vehicle:[v.map(p=>({...p,y:p.y+10})) as unknown as typeof v]};
assert.deepEqual(finiteSidewalkIntersections(a,high,true),[]);
// Nonplanar trimmed chart keeps the source diagonal rather than re-slicing
// into a different grade plane. Test heights on both sides of that diagonal.
const skew:RoadSurfaceQuad=[q[0],q[1],{...q[2],y:1.2},q[3]];
const sc={quad:skew,triangles:[[skew[0],skew[1],skew[2]],[skew[0],skew[2],skew[3]]] as const,planar:false};
const sr=finiteSidewalkIntersections({...a,left:sc},b,true);
const srq=skew.map(p=>({...p,y:p.y+.16})) as unknown as RoadSurfaceQuad;
const sp=planFiniteSidewalkMesh(srq,.16,.05,.95,sr.map(r=>r.interval),sr,0,.5)!;
const sg=sp.triangles.map(t=>t.map(project) as unknown as DeckTriangle);
for(const [x,z,h] of [[1,1.8,1.21],[3,.2,1.18]] as const){
 const [la,lo,expected]=project(pt(x,z,h));const actual=deckTriangleElevation(sg,la,lo);
 assert.ok(actual!==null&&Math.abs(actual-expected)<1e-5,`${x},${z}: ${actual} vs ${expected}`);
}
console.log(`Finite sidewalk polygon: ${topArea.toFixed(3)}m² retained (2.5m² more than station cut), ${walls} wall triangles, ${paintArea.toFixed(3)}m² clipped paint; grade, support, hard-cut and stale-chart controls PASS`);
