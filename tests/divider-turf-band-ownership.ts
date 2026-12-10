/**
 * File: tests/divider-turf-band-ownership.ts — locally welded landscape inset.
 * L3 numerical regression; owns fixture faces and temporary mesh/support buffers.
 * Depends on dividerTurfPlan.ts, dividerTurfBandOwnership.ts, dividerAreaComponents.ts,
 * dividerGradeWeld.ts, polygonResidualBoundary.ts, finitePolygonDifference.ts,
 * medianPolygonBudget.ts, dividerAreaLayerMesh.ts, pedestrianDeckSupport.ts,
 * dividerAreaPlan.ts, chunkCorridorTypes.ts, roadSurfaceTriangles.ts and
 * worldCollisionSystem.ts (types), node:assert/strict.
 * Consumer tests/divider-area-reconstruction.ts via scripts/validateGeometry.mjs.
 * Local east/up/south metres; deterministic synthetic fixture, no real survey,
 * GPU, world archive, persistent state or IO except final test output.
 * Assert actual turf area, separate grades, shared seams, mesh/support parity,
 * explicit budget and owner failures. Knowledge core-dependencies.md,
 * recording-audit-register.md; v0.1.117-alpha candidate.
 */
import assert from 'node:assert/strict';
import {planDividerTurf} from '../src/planet/dividerTurfPlan.ts';
import {planDividerTurfBands} from '../src/planet/dividerTurfBandOwnership.ts';
import {dividerAreaComponents} from '../src/planet/dividerAreaComponents.ts';
import {faceHeightAt} from '../src/planet/dividerGradeWeld.ts';
import {residualBoundaryEdges} from '../src/planet/polygonResidualBoundary.ts';
import {signedPolygonArea,type XZ} from '../src/planet/finitePolygonDifference.ts';
import {MedianPolygonBudget,polygonBounds,PolygonBudgetExceeded} from '../src/planet/medianPolygonBudget.ts';
import {emitDividerAreaLayer} from '../src/planet/dividerAreaLayerMesh.ts';
import {deckTriangleElevation,type DeckVertex,type DeckTriangle} from '../src/planet/pedestrianDeckSupport.ts';
import type {DividerFace} from '../src/planet/dividerAreaPlan.ts';
import type {RoadSurfacePoint as P} from '../src/planet/roadSurfaceTriangles.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
const close=(a:number,b:number,eps=1e-7)=>assert.ok(Math.abs(a-b)<=eps,`${a} != ${b}`);
const area=(faces:readonly DividerFace[])=>faces.reduce((n,f)=>n+Math.abs(signedPolygonArea(f.ring)),0);
const budget=()=>new MedianPolygonBudget(8_000_000,120_000);
const slopeBySource=new Map<string,(p:XZ)=>number>();
/** Exact clockwise fixture rings with known affine grade on each face. */
function rect(id:string,x0:number,z0:number,x1:number,z1:number,h:(p:XZ)=>number):DividerFace{
 const ring=[{x:x0,z:z0},{x:x0,z:z1},{x:x1,z:z1},{x:x1,z:z0}].map(p=>({...p,y:h(p)}));
 const source={roadId:id,roadName:id,ax:x0,az:(z0+z1)/2,bx:x1,bz:(z0+z1)/2,lat1:0,lon1:0,lat2:0,lon2:0,widthM:z1-z0,yStart:h(ring[0]),yEnd:h(ring[2]),aslStart:h(ring[0]),aslEnd:h(ring[2])};
 slopeBySource.set(id,h);
 return {ring,source,index:slopeBySource.size,...polygonBounds(ring)};
}
const height=(f:DividerFace,p:XZ)=>slopeBySource.get(f.source.roadId)!(p);
const plan=(faces:DividerFace[])=>planDividerTurf(faces,residualBoundaryEdges(faces.map(f=>f.ring)),height,budget());
// Low and high faces overlap horizontally; a ramp around their outside
// connects them through actual same-height edges, not through the overlap.
const low=rect('low',0,0,4,4,()=>0),high=rect('high',1,1,5,3,()=>.7);
const group=[low,high,rect('west',-1,0,0,4,()=>0),rect('southwest',-1,-1,0,0,()=>0),
 rect('ramp',0,-1,6,0,p=>.7*p.x/6),rect('southeast',6,-1,7,0,()=>.7),
 rect('east',6,0,7,3,()=>.7),rect('highlink',5,1,6,3,()=>.7)];
assert.equal(dividerAreaComponents(group,budget(),faceHeightAt).length,1,'fixture has one connected reservation');
const result=plan(group),byId=(id:string)=>result.faces.filter(f=>f.source.roadId===id);
// Independent analytical areas: left (low) and right (high) joins are
// internal, while three genuine exterior sides receive 21cm insets.
const lowArea=area(byId('low')),highArea=area(byId('high'));
close(lowArea,3.79*3.58);close(highArea,3.79*1.58);
// No cross-layer band may claim an interior point near the foreign edge.
const support=(faces:DividerFace[],x:number,z:number)=>faces.find(f=>f.ring.every((a,i)=>{const b=f.ring[(i+1)%f.ring.length];return (b.x-a.x)*(z-a.z)-(b.z-a.z)*(x-a.x)<=1e-8;}));
for(const [id,x,z,expected,y] of [['low',2,1.05,true,.05],['low',2,2.95,true,.05],['high',4.05,2,true,.75],['high',2,1.05,false,.75],['low',3.95,2,false,.05],['low',.05,2,true,.05],['high',4.95,2,true,.75]] as const){
 const face=support(byId(id),x,z);assert.equal(!!face,expected,`${id}: ${x},${z}`);if(face)close(faceHeightAt(face,{x,z}),y);
}
// The same area must remain when input ordering is reversed.
const reverse=plan([...group].reverse());close(area(reverse.faces.filter(f=>f.source.roadId==='low')),lowArea);close(area(reverse.faces.filter(f=>f.source.roadId==='high')),highArea);
// A genuine width transition and T subdivision share the same curb band
// across local seams. Ordinary flat inset remains the analytical rectangle.
const flat=[rect('flat0',0,10,2,12,()=>0),rect('flat1',2,10,4,11,()=>0),rect('flat2',2,11,4,12,()=>0)];
const flatPlan=plan(flat);close(area(flatPlan.faces),3.58*1.58);
assert.ok(support(flatPlan.faces,2,11));
// Steep affine grade and an independently subdivided seam must not lose
// clearance because of an artificial height-difference threshold.
const sh=(p:XZ)=>.4*p.x+.3*p.z;
const sloped=[rect('slope0',0,20,2,22,sh),rect('slope1',2,20,4,21,sh),rect('slope2',2,21,4,22,sh)];
const slopePlan=plan(sloped);close(area(slopePlan.faces),3.58*1.58);
const midpoint=support(slopePlan.faces,2,21);assert.ok(midpoint);close(faceHeightAt(midpoint,{x:2,z:21}),sh({x:2,z:21})+.05);
// Positive length welded seam near a band endpoint: propagate the square
// cap into a wide neighbor, preserving the original flat width transition.
const neck=[rect('wide0',0,30,4,34,()=>0),rect('neck',4,31,6,33,()=>0),rect('wide1',6,30,10,34,()=>0)];
const neckPlan=plan(neck);
assert.ok(support(neckPlan.faces,4.01,32));assert.equal(support(neckPlan.faces,4.05,31.05),undefined);
assert.equal(support(neckPlan.faces,3.95,31.05),undefined,'local square cap crosses actual seam');
// A standalone foreign level cannot be cut even when its boundary has the
// same plan-view position. A real opening retains both end insets.
const stacked=[rect('stack0',0,40,2,42,()=>0),rect('stack1',0,40,2,42,()=>.4)];
const stackedPlan=plan(stacked);close(area(stackedPlan.faces),2*1.58*1.58);
const gap=[rect('gap0',0,50,2,52,()=>0),rect('gap1',2.01,50,4.01,52,()=>0)];
close(area(plan(gap).faces),2*1.58*1.58);
// Exercise exact numeric emission and triangle registration using a simple
// injected affine chart. This is not full geographic collision registration.
const buffers=new Map(group.map(f=>[f.source.roadId,{pos:[] as number[],norm:[] as number[],uv:[] as number[]} ]));
const strips:SurfaceStripCollider[]=[];
const vertex=(p:P):DeckVertex=>[-p.z/100000,p.x/100000,p.y];
const project=(a:P,b:P,c:P,d:P):readonly DeckTriangle[]=>[[vertex(a),vertex(b),vertex(c)],[vertex(a),vertex(c),vertex(d)]];
emitDividerAreaLayer(result.faces,result.edges,m=>buffers.get(m.roadId)!,strips,project,.08,.05,()=>true);
for(const [id,x,z,y] of [['low',2,1.05,.05],['high',4.05,2,.75]] as const){
 const s=strips.find(s=>s.roadName===id);assert.ok(s);close(deckTriangleElevation(s.triangles!,-z/100000,x/100000)!,y,1e-6);
 const b=buffers.get(id)!;const actual:DeckTriangle[]=[];
 for(let i=0;i<b.pos.length;i+=9)if(b.norm[i+1]>0){const at=(j:number):DeckVertex=>[-b.pos[i+j+2]/100000,b.pos[i+j]/100000,b.pos[i+j+1]];actual.push([at(0),at(3),at(6)]);}
 assert.deepEqual(s.triangles,actual);
}
// A piecewise sloping but welded interface is physical even when the
// adjacent surface planes differ. The curb must cross the local seam.
const crease=[rect('crease0',0,60,2,62,p=>.15*p.x),rect('crease1',2,60,4,62,p=>.3-.12*(p.x-2))];
const creasePlan=plan(crease);close(area(creasePlan.faces),3.58*1.58);
assert.ok(support(creasePlan.faces,2,61));
// Finely subdivided long corridor, one complete exterior inset. No per-cell
// curb or artificial cap at any of the 199 source stations.
const strip=Array.from({length:200},(_,i)=>rect('strip'+i,i,70,i+1,72,()=>0));
const stripPlan=plan(strip);close(area(stripPlan.faces),199.58*1.58,1e-6);
for(let i=1;i<200;i++)assert.ok(support(stripPlan.faces,i,71),'source station '+i);
// Bounded failure and unowned edge must never silently erase landscaping.
assert.throws(()=>planDividerTurfBands(group,residualBoundaryEdges(group.map(f=>f.ring)),new MedianPolygonBudget(1,100)),PolygonBudgetExceeded);
assert.throws(()=>planDividerTurfBands([low],[[{x:100,y:0,z:100},{x:101,y:0,z:100}]],budget()),/Unowned divider turf perimeter edge/);
console.log(JSON.stringify({lowTurfAreaM2:lowArea,highTurfAreaM2:highArea,flatTurfAreaM2:area(flatPlan.faces),slopingTurfAreaM2:area(slopePlan.faces),meshSupportOwners:strips.length,subdividedStations:199,subdividedTurfAreaM2:area(stripPlan.faces),controls:'PASS'}));
