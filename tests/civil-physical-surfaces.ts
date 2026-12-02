/**
 * File: tests/civil-physical-surfaces.ts — native graded surface regression.
 * Engineering fixture, Node assert. Depends on civilAreaPartition.ts,
 * civilConstructionPlan.ts, civilPhysicalSurfacePlan.ts, civilRefugeGrade.ts,
 * civilPhysicalMesh.ts, civilPhysicalBuffer.ts, civilNativeSurfaceReplacement.ts.
 * Consumer pending scripts/validateGeometry.mjs. Local metric synthetic areas;
 * independent area, winding, point interpolation, wall and support checks.
 * No actual Belize survey, GPU raycaster, full collision system or IO.
 * Status: staged, uncommitted.
 */
import assert from 'node:assert/strict';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {civilArea,type CivilXZ} from '../src/planet/civilFootprintGeometry.ts';
import {planCivilConstruction} from '../src/planet/civilConstructionPlan.ts';
import {partitionCivilAreas} from '../src/planet/civilAreaPartition.ts';
import {prepareCivilPhysicalCells} from '../src/planet/civilPhysicalSurfacePlan.ts';
import {gradeCivilRefuge,type CivilGradedCell} from '../src/planet/civilRefugeGrade.ts';
import {buildCivilPhysicalMesh,type CivilMeshTriangle} from '../src/planet/civilPhysicalMesh.ts';
import {packCivilPhysicalMesh} from '../src/planet/civilPhysicalBuffer.ts';
import {replaceCivilLegacyTop} from '../src/planet/civilNativeSurfaceReplacement.ts';
import type {CivilSourceEvidence,CivilSourceCoordinate} from '../src/world/civilSourceEvidence.ts';
const p=(x:number,z:number):CivilXZ=>({x,z});
const rect=(x0:number,x1:number,z0:number,z1:number)=>[p(x0,z0),p(x0,z1),p(x1,z1),p(x1,z0)];
const near=(a:number,b:number,e=1e-6)=>assert.ok(Math.abs(a-b)<=e,`${a} != ${b}`);
const chart={lat:17.5042,lon:-88.1966,my:111000,mx:106200,radiusM:6371008.8};
const project=([lat,lon]:CivilSourceCoordinate)=>({x:lon,z:lat});
function area(id:string,role:'pavement_area'|'island_area',ring:CivilXZ[]):CivilSourceEvidence{
 const coordinates=[...ring,ring[0]].map(v=>[v.z,v.x] as const);
 return {id,sourceType:'way',sourceId:id,roles:[role],geometryKind:'area',nodeRefs:coordinates.map((_,i)=>i===coordinates.length-1?'0':String(i)),coordinates,tags:{'area:highway':role==='island_area'?'traffic_island':'primary'},marking:'unknown'};
}
const path:CivilSourceEvidence={id:'refuge',sourceType:'way',sourceId:'refuge',roles:['refuge_path'],geometryKind:'line',nodeRefs:['a','b'],coordinates:[[0,4],[0,8]],tags:{width:'2',footway:'traffic_island'},marking:'unknown'};
const records=[area('west','pavement_area',rect(0,4,-5,5)),area('east','pavement_area',rect(8,12,-5,5)),area('island','island_area',rect(4,8,-5,5)),path];
const partition=partitionCivilAreas(planCivilConstruction(records,project));
const control={a:p(4,0),b:p(8,0),startY:1,endY:1,deckY:1.12,startRunM:1.5,endRunM:1.5,maxSlope:.08};
const incomplete=prepareCivilPhysicalCells(partition,()=>null,()=>null);
assert.equal(incomplete.cells.length,0);assert.equal(incomplete.issues.length,4);
const planned=prepareCivilPhysicalCells(partition,s=>({basis:'estimated',reference:'synthetic test',heightAt:()=>s.role==='island'?1.16:1,material:s.role==='island'?'grass':'asphalt',wallMaterial:'concrete'}),()=>({basis:'estimated',reference:'synthetic ramp test',grade:control,material:'concrete',wallMaterial:'concrete'}));
assert.equal(planned.issues.length,0);assert.equal(planned.decisions.size,4);
const mesh=buildCivilPhysicalMesh(planned.cells,()=>1),batch=packCivilPhysicalMesh(mesh,chart);
near(mesh.tops.reduce((n,t)=>n-civilArea(t.triangle),0),120,1e-5);
assert.equal(mesh.unknownExteriorEdges,0);assert.equal(mesh.higherExteriorEdges,0);
assert.ok(mesh.walls.every(w=>w.material==='concrete'));
assert.ok(mesh.walls.length>0);assert.equal(batch.strips.reduce((n,s)=>n+s.triangles.length,0),mesh.tops.length);
// Independent top point query on rendered triangles, and separately on
// the geographic support triangles after undoing the curvature correction.
function probe(tris:readonly CivilMeshTriangle[],x:number,z:number):number|null{
 let best:number|null=null;
 for(const [a,b,c] of tris){const det=(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);if(Math.abs(det)<1e-12)continue;
  const u=((x-a.x)*(c.z-a.z)-(z-a.z)*(c.x-a.x))/det,v=((b.x-a.x)*(z-a.z)-(b.z-a.z)*(x-a.x))/det;
  if(u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8){const y=a.y+u*(b.y-a.y)+v*(c.y-a.y);best=best===null?y:Math.max(best,y);}
 }
 return best;
}
const tops=mesh.tops.map(t=>t.triangle),support=batch.strips.flatMap(s=>s.triangles.map(t=>t.map(([lat,lon,asl])=>{const x=(lon-chart.lon)*chart.mx,z=(chart.lat-lat)*chart.my;return {x,z,y:asl-(x*x+z*z)/(2*chart.radiusM)};}) as unknown as CivilMeshTriangle));
for(const [x,z,y] of [[2,0,1],[4,0,1],[4.75,0,1.06],[5.5,0,1.12],[6,0,1.12],[7.25,0,1.06],[8,0,1],[10,0,1],[6,3,1.16]]){
 near(probe(tops,x,z)!,y);near(probe(support,x,z)!,y);
 // Actual frozen engine triangle query, not only an independent inverse.
 const actual=deckTriangleElevation(batch.strips.flatMap(s=>s.triangles),chart.lat-z/chart.my,chart.lon+x/chart.mx);
 assert.ok(actual!==null);near(actual-(x*x+z*z)/(2*chart.radiusM),y,1e-5);
}
assert.equal(deckTriangleElevation(batch.strips.flatMap(s=>s.triangles),chart.lat-6/chart.my,chart.lon+6/chart.mx),null);
assert.equal(probe(tops,6,6),null);assert.equal(probe(support,6,6),null);
// Same-grade splits at ramp transitions and interior triangulation must
// not produce transverse walls. Island/refuge side walls must survive.
assert.ok(mesh.walls.every(w=>!w.triangle.every(v=>Math.abs(v.x-5.5)<1e-6&&Math.abs(v.z)<.999)));
assert.ok(mesh.walls.some(w=>w.triangle.every(v=>Math.abs(v.z-1)<1e-6)));
assert.throws(()=>gradeCivilRefuge('steep',[rect(4,8,-1,1)],'concrete','concrete',{...control,startRunM:.1}),/slope bound/);
assert.throws(()=>gradeCivilRefuge('outside',[rect(3,8,-1,1)],'concrete','concrete',control),/outside finite/);
// T-junction in a sloping shared plane; exactly one set of exterior edges
// and no wall on the internal junction, even with different subdivisions.
const cell=(id:string,ring:CivilXZ[],heightAt:(p:CivilXZ)=>number=()=>1):CivilGradedCell=>({sourceId:id,ring,heightAt,role:'median',material:'concrete',wallMaterial:'concrete'});
const plane=(v:CivilXZ)=>1+v.z*.03;
const joined=buildCivilPhysicalMesh([cell('a',rect(0,2,0,2),plane),cell('b',rect(2,4,0,1),plane),cell('c',rect(2,4,1,2),plane)],()=>0);
assert.ok(joined.tops.some(t=>t.sourceId==='a'&&t.triangle.some(v=>v.x===2&&v.z===1)));
assert.ok(joined.walls.every(w=>!w.triangle.every(v=>v.x===2)));
near(joined.tops.reduce((s,t)=>s-civilArea(t.triangle),0),8);
assert.throws(()=>buildCivilPhysicalMesh([{...cell('no-finish',rect(0,2,0,2)),wallMaterial:null}],()=>0),/wall material unresolved/);
assert.ok(buildCivilPhysicalMesh([cell('higher-outside',rect(0,2,0,2))],()=>2).higherExteriorEdges>0);
// Numerical contact within 0.02 micrometres is canonicalized to one
// rendered edge, while the centimetre-scale physical opening is preserved.
const close=buildCivilPhysicalMesh([cell('a',rect(0,2,0,2)),cell('b',rect(2.00000002,4,0,2))],()=>0);
assert.ok(close.walls.every(w=>!w.triangle.every(v=>Math.abs(v.x-2)<1e-6)));
assert.ok(close.tops.filter(t=>t.sourceId==='b').some(t=>t.triangle.some(v=>v.x===2)));
const separated=buildCivilPhysicalMesh([cell('a',rect(0,2,0,2)),cell('b',rect(2.01,4,0,2))],()=>0);
assert.equal(probe(separated.tops.map(t=>t.triangle),2.005,1),null);
assert.ok(separated.walls.some(w=>w.triangle.every(v=>v.x===2)));
assert.throws(()=>buildCivilPhysicalMesh([cell('a',rect(10000,10000.0001,10000,10000.0001))]),/Collapsed civil physical top/);
const original: CivilMeshTriangle[]=[[{x:0,z:0,y:1},{x:0,z:4,y:1},{x:4,z:4,y:1}],[{x:0,z:0,y:1},{x:4,z:4,y:1},{x:4,z:0,y:1}]];
const mask={sourceId:'native',ring:rect(1,3,1,3),groundAt:()=>1,maxGradeDeltaM:.01};
const residual=replaceCivilLegacyTop(original,[mask],false);
near(residual.reduce((s,t)=>s-civilArea(t),0),12);assert.equal(probe(residual,2,2),null);near(probe(residual,.5,.5)!,1);
assert.deepEqual(replaceCivilLegacyTop(original,[mask],true),original);
assert.throws(()=>replaceCivilLegacyTop(original,[{...mask,groundAt:()=>2}],false),/Conflicting ground grade/);
console.log('Civil physical surfaces PASS: 120m² native mesh, 9 render/support probes, ramp grades, T-junction, real opening, replacement and negative controls');
