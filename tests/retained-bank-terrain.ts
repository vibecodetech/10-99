/**
 * R248 runs the same two-sided grade thresholds through the new production finite-ring prepartition; see r248-breakline-audit.md.
 * R247 additionally checks actual ground-only water-side rays at 40/70 mm inside the wet edge, outside the concrete. See r247-surface-precision-audit.md.
 * tests/retained-bank-terrain.ts — finite land contact and actual terrain ray regression.
 * Depends on node:assert, three, ../src/planet/{retainedBankTerrain,canalMaskSections,
 * canalTerrainGrade,terrainBankTransition,continuousChannelTerrain,localTerrainFrame,
 * microTerrainGrid,microTerrainGeometry,terrainBoundaryMesh,chunkCorridorTypes}.ts.
 * Consumer scripts/validateGeometry.mjs. Local metres, provisional ASL.
 * Owns disposable synthetic source segments and CPU mesh only. No survey, GPU,
 * physical wet-bed or deployed acceptance. No walls or water conceal ground rays.
 * Deterministic; failures propagate. R246 candidate; r246-bank-contact-audit.md.
 */
import assert from 'node:assert/strict';
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {retainedBankReach} from '../src/planet/retainedBankTerrain.ts';
import {canalGradeSections} from '../src/planet/canalMaskSections.ts';
import {CanalTerrainGradeField} from '../src/planet/canalTerrainGrade.ts';
import {bankTransitionSample} from '../src/planet/terrainBankTransition.ts';
import {continuousChannelSample} from '../src/planet/continuousChannelTerrain.ts';
import {LocalTerrainFrame} from '../src/planet/localTerrainFrame.ts';
import {createMicroTerrainGrid} from '../src/planet/microTerrainGrid.ts';
import {rebuildMicroTerrainGeometry,terrainVertex} from '../src/planet/microTerrainGeometry.ts';
import {refineTerrainBoundaries} from '../src/planet/terrainBoundaryMesh.ts';
import type {ResolvedWaterwaySegment} from '../src/planet/chunkCorridorTypes.ts';
import type {TerrainSample} from '../src/types.ts';

const raw:TerrainSample={elevationMeters:1.42,isLand:true,landMask:1,colorR:.2,colorG:.5,colorB:.2,
 temperatureC:28,moisture:.5,vegetationDensity:0,biome:'grassland',provenance:'procedural-detail'};
const frame=new LocalTerrainFrame(17.493786,-88.185392);
let scalar=0,rays=0,oldDrops=0,wetRays=0;
for(const angle of [0,17,43,79]){
 const rad=angle*Math.PI/180,ux=Math.cos(rad),uz=Math.sin(rad),nx=-uz,nz=ux;
 const xy=(t:number,d:number)=>[.137+t*ux+d*nx,-.213+t*uz+d*nz] as const;
 const point=(t:number)=>{const [e,s]=xy(t,0),p=frame.coordinate(e,s);return {e,s,lat:p.latDeg,lon:p.lonDeg,elev:0};};
 const seg:ResolvedWaterwaySegment={waterwayId:'retained-fixture',kind:'canal',a:point(-60),b:point(60),len:120,
  ux,uz,nx,nz,halfW:4,waterY:.04,curveDrop:0,bankTopY:1.5,bankTopAsl:1.5,crossingBreaks:[]};
 const sections=[...canalGradeSections([seg],frame)];
 const field=new CanalTerrainGradeField(sections,310,2048);
 // Old policy control: same exact wet and raster rings but no finite land contact.
 const old=new CanalTerrainGradeField(sections.map(({retained,...s})=>s),310,2048);
 const compose=(f:CanalTerrainGradeField,x:number,z:number)=>{
  const bank=bankTransitionSample(raw,f.landTransitionAt(x,z));
  return continuousChannelSample(bank,f.bedAt(x,z,bank.elevationMeters),raw.elevationMeters);
 };
 for(const side of [-1,1])for(const t of [-40,-10,0,15,40])for(const d of [.06,.15,.3,.46,.55,.7]){
  const [x,z]=xy(t,side*(4+d));
  const sample=compose(field,x,z);
  assert.ok(sample.isLand&&Math.abs(sample.elevationMeters-1.42)<1e-9);
  if(compose(old,x,z).elevationMeters<1.415)oldDrops++;
  scalar++;
 }
 // Interior bed and actual road reservation remain wet, never filled by contact.
 assert.ok(!compose(field,...xy(0,0)).isLand);
 const broken=new CanalTerrainGradeField([...canalGradeSections([{...seg,crossingBreaks:[[.4,.6]]}],frame)],310,2048);
 assert.ok(compose(broken,...xy(0,4.2)).elevationMeters<1.415);
 assert.ok(Math.abs(compose(broken,...xy(30,4.5)).elevationMeters-1.42)<1e-9);
 const reversed=new CanalTerrainGradeField([...sections].reverse(),310,2048);
 assert.deepEqual(reversed.bedAt(...xy(20,4.2),1.42),field.bedAt(...xy(20,4.2),1.42));
 // An independent overlapping wet ribbon cannot be suppressed by the bank.
 const wet=sections.find(s=>s.bed)!;
 const peer={...wet,bed:{...wet.bed!},ring:wet.ring.map(([x,z])=>[x+nx*4,z+nz*4] as const)};
 const overlap=new CanalTerrainGradeField([...sections,peer],310,2048);
 assert.ok(overlap.bedAt(...xy(0,4.3),1.42)?.inside);
 scalar+=5;
 // Probe ground height, not simply ray coverage, at the landward wall face.
 // Constant dry grade isolates interpolation from DEM and road seating.
 for(const software of [true,false]){
  const base=createMicroTerrainGrid(software),labels=new Uint8Array(base.getAttribute('aMicroXZ').count);
  const sample=(_la:number,_lo:number,x:number,z:number)=>compose(field,x,z);
  const dry=rebuildMicroTerrainGeometry(base,frame,sample,undefined,labels);
  const next=refineTerrainBoundaries(base,frame,labels,dry,(x,z)=>terrainVertex(frame,x,z,sample),t=>field.touchesBoundary(t),t=>[...field.boundaryRings(t)]);
  const mat=new MeshBasicMaterial({side:DoubleSide}),mesh=new Mesh(next.geometry,mat);
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  for(const side of [-1,1])for(let t=-35;t<=35;t+=.5)for(const d of [.95*.48+.07,.95*.48+.2]){
   const [x,z]=xy(t,side*(4+d));
   const p=frame.coordinate(x,z),expected={x:0,y:0,z:0};frame.point(p.latDeg,p.lonDeg,1.42,expected);
   ray.ray.origin.set(expected.x,20,expected.z);
   const hit=ray.intersectObject(mesh,false)[0];
   assert.ok(hit&&Math.abs(hit.point.y-expected.y)<.005,'land-side grade discontinuity '+JSON.stringify({angle,software,t,d,actual:hit?.point.y,expected:expected.y}));
   rays++;
  }
  // Independently test the channel side of the wall. The inner wall face
  // overlaps the water ribbon by 24 mm; probes 40 and 70 mm inside are
  // outside the concrete footprint and must not encounter high soil spikes.
  for(const side of [-1,1])for(let t=-35;t<=35;t+=.5)for(const d of [.04,.07]){
   const [x,z]=xy(t,side*(4-d));
   const p=frame.coordinate(x,z),expected={x:0,y:0,z:0};frame.point(p.latDeg,p.lonDeg,-2.05,expected);
   ray.ray.origin.set(expected.x,20,expected.z);
   const hit=ray.intersectObject(mesh,false)[0];
   assert.ok(hit&&Math.abs(hit.point.y-expected.y)<.005,'water-side bed intrusion '+JSON.stringify({angle,software,t,d,actual:hit?.point.y,expected:expected.y}));
   wetRays++;
  }
  if(next.geometry!==base)next.geometry.dispose();base.dispose();mat.dispose();
 }
}
assert.ok(oldDrops>0);assert.equal(retainedBankReach(.48),.8);assert.equal(retainedBankReach(.85),.95*.85+.12);
assert.throws(()=>retainedBankReach(0),RangeError);
console.log('R246 RETAINED BANK PASS',JSON.stringify({scalar,rays,wetRays,oldDrops,qualityModes:2}));
