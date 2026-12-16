/**
 * File: tests/terrain-feature-refinement.ts — independent finite boundary discovery.
 * L3 deterministic CPU geometry regression; no IO or production state writes.
 * Depends on node:assert/strict, canalTerrainGrade.ts, terrainConstraintIntersection.ts,
 * terrainBoundarySubdivision.ts, terrainBankTransition.ts. Consumer scripts/validateGeometry.mjs (staged).
 * Chart metres, triangle indices and square metres; verifies area conservation,
 * shared-edge incidence, exact feature discovery, remote rejection and vertex cap.
 * Synthetic only: no actual raster, Three.js mesh, survey, GPU or player acceptance.
 * R236 implemented; r236-audit.md and r236-map.md. Assertion failure is fatal.
 * R237 integration and dependencies in artifacts/r237-audit.md and CHANGELOG.md.
 */
import assert from 'node:assert/strict';
import {CanalTerrainGradeField,type CanalGradeSection} from '../src/planet/canalTerrainGrade.ts';
import {triangleTouchesRingBoundary,type ConstraintPoint as P,type ConstraintTriangle as T} from '../src/planet/terrainConstraintIntersection.ts';
import {subdivideBoundaries} from '../src/planet/terrainBoundarySubdivision.ts';
import {bankTransitionWeight,bankTransitionSample} from '../src/planet/terrainBankTransition.ts';
const rect=(x:number,z:number,w:number,h:number):CanalGradeSection=>({ring:[[x,z],[x+w,z],[x+w,z+h],[x,z+h]],ax:x,az:z+h/2,bx:x+w,bz:z+h/2,startTopAsl:1.5,endTopAsl:1.5});
const t:T=[[0,0],[10,0],[0,10]];
let boundaryCases=0,meshCases=0,oldMisses=0;
// Independently specified positive and negative geometry, including an enclosed
// narrow channel, transverse crossing, tangent edge and a broad wet interior.
for(const [s,expected] of [[rect(2,2,2,.4),true],[rect(-2,3,12,.4),true],[rect(10,0,1,1),true],[rect(7,7,1,1),false],[rect(-20,-20,50,50),false],[rect(11,0,2,2),false],[rect(3,0,1,.2),true],[rect(-2,0,1,1),false]] as const){
 const field=new CanalTerrainGradeField([s],310,2048);
 for(const tri of [t,[t[0],t[2],t[1]] as const])for(const ring of [s.ring,[...s.ring].reverse()]){
  assert.equal(triangleTouchesRingBoundary(tri,ring),expected);
  assert.equal(field.touchesBoundary(tri),expected);boundaryCases++;
 }
}
assert.throws(()=>triangleTouchesRingBoundary([[0,0],[1,1],[2,2]],rect(0,0,2,2).ring));
assert.throws(()=>triangleTouchesRingBoundary([[0,0],[1,NaN],[0,1]],rect(0,0,2,2).ring));
assert.equal(new CanalTerrainGradeField([],310,2048).touchesBoundary(t),false);
assert.equal(new CanalTerrainGradeField([rect(500,500,2,1)],310,2048).touchesBoundary(t),false);
boundaryCases+=4;
// A narrow feature is shifted and rotated across the mesh, including both
// triangles of the square and points on the shared diagonal. Original labels
// are intentionally homogeneous: this isolates geometry-driven discovery.
for(const angle of [0,15,35,60,90,120,150,179])for(const cx of [2,5,8]){
 const rad=angle*Math.PI/180,cz=4,ux=Math.cos(rad),uz=Math.sin(rad);
 const point=(a:number,b:number):P=>[cx+a*ux-b*uz,cz+a*uz+b*ux];
 const [a,b]=[point(-1.4,0),point(1.4,0)];
 const s:CanalGradeSection={ring:[point(-1.4,-.15),point(1.4,-.15),point(1.4,.15),point(-1.4,.15)],ax:a[0],az:a[1],bx:b[0],bz:b[1],startTopAsl:1,endTopAsl:1.2};
 const field=new CanalTerrainGradeField([s],310,2048),vertices:P[]=[[0,0],[10,0],[0,10],[10,10]],labels=[1,1,1,1];
 const input=[0,1,2,1,3,2];
 assert.ok(vertices.every(([x,z])=>field.gradeAt(x,z)===null));
 const original=subdivideBoundaries(input,2,labels,()=>{throw Error('Old policy must not sample homogeneous triangle');});
 assert.equal(original,input);oldMisses++;
 const touches=(i:number,j:number,k:number)=>field.touchesBoundary([vertices[i],vertices[j],vertices[k]]);
 const next=subdivideBoundaries(input,2,labels,(i,j)=>{
  const [a,b]=[vertices[i],vertices[j]],id=vertices.length;
  vertices.push([(a[0]+b[0])/2,(a[1]+b[1])/2]);labels.push(1);return id;
 },touches);
 assert.ok(next.length>input.length);
 let area=0,largest=0,hits=0;const edges=new Map<string,number>();
 for(let i=0;i<next.length;i+=3){
  const ids=[next[i],next[i+1],next[i+2]],p=ids.map(j=>vertices[j]);
  const twice=(p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[1][1]-p[0][1])*(p[2][0]-p[0][0]);
  assert.ok(twice>0,'winding or degenerate triangle');area+=twice/2;
  if(touches(ids[0],ids[1],ids[2])){hits++;for(let e=0;e<3;e++)largest=Math.max(largest,Math.hypot(p[e][0]-p[(e+1)%3][0],p[e][1]-p[(e+1)%3][1]));}
  for(let e=0;e<3;e++){
   const key=[ids[e],ids[(e+1)%3]].sort((a,b)=>a-b).join(',');edges.set(key,(edges.get(key)??0)+1);
  }
 }
 assert.ok(hits>0);assert.ok(largest<=Math.sqrt(200)/4+1e-10);assert.ok(Math.abs(area-100)<1e-10);
 for(const [key,n] of edges){
  const [a,b]=key.split(',').map(Number).map(i=>vertices[i]);
  const outer=[0,10].some(v=>(a[0]===v&&b[0]===v)||(a[1]===v&&b[1]===v));
  assert.equal(n,outer?1:2,'nonconforming shared edge');
 }
 meshCases++;
}
// Whole-pass budget admission must not invoke a midpoint when a candidate
// would exceed the existing 24,576 vertex staging cap.
const capLabels=new Array<number>(24575).fill(1),capInput=[0,1,2];
assert.equal(subdivideBoundaries(capInput,2,capLabels,()=>{throw Error('Budget escaped');},()=>true),capInput);
assert.equal(subdivideBoundaries(capInput,2,[1,1,1],()=>{throw Error('Remote feature sampled');},()=>false),capInput);
// The correction is bounded to the open concrete wall, continuous at both
// endpoints of its compact band, and never reclassifies wet exterior terrain.
const wall={...rect(0,0,20,.48),bank:true as const},wetOnly=rect(0,0,20,.48);
const gradeField=new CanalTerrainGradeField([wall],310,2048),noWall=new CanalTerrainGradeField([wetOnly],310,2048);
const tolerance=620*Math.SQRT2/2048+1e-6;
let transitionCases=0;
for(const raw of [-1,1,4])for(const side of [-1,1])for(const d of [0,.25,.5,1,1.5,1.75,2,2.01,5]){
 const z=side<0?-tolerance-d:.48+tolerance+d;
 const original={elevationMeters:raw,isLand:true};
 const c=gradeField.landTransitionAt(10,z),result=bankTransitionSample(original,c);
 const t=Math.min(1,d/2),weight=1-t*t*(3-2*t),expected=raw+(1.42-raw)*weight;
 assert.ok(Math.abs(result.elevationMeters-expected)<1e-10);
 assert.equal(result.isLand,true);assert.equal(original.elevationMeters,raw);
 assert.equal(noWall.landTransitionAt(10,z),null);
 const wet={elevationMeters:-2,isLand:false,waterSurfaceElevM:0};
 assert.equal(bankTransitionSample(wet,c),wet);
 if(d>2)assert.equal(result,original);
 transitionCases++;
}
const eps=1e-5;
assert.ok((1-bankTransitionWeight(eps))/eps<1e-4);
assert.ok(bankTransitionWeight(2-eps)/eps<1e-4);
assert.throws(()=>bankTransitionWeight(NaN));
assert.throws(()=>bankTransitionSample({elevationMeters:1,isLand:true},{grade:0,weight:2}));
console.log(JSON.stringify({status:'PASS',boundaryCases,meshCases,oldMisses,budgetControls:2,transitionCases,transitionControls:4}));
