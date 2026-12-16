/**
 * File: tests/bank-transition-overlap.ts — R237 dry bank seam and support regression.
 * CPU geometry test registered by scripts/validateGeometry.mjs. No exports.
 * Depends on node:assert/strict, three, ../src/types.ts and ../src/planet/
 * {canalTerrainGrade,terrainBankTransition,localTerrainFrame,localTerrainSurface,
 * microTerrainGrid,microTerrainGeometry,terrainBoundaryMesh}.ts.
 * Owns disposable synthetic meshes only. Deterministic local east/south and ASL
 * metres, WGS84 degrees. Throws on discontinuity, lost refinement or false support.
 * No GPU, live hydrology or survey claims. Implemented. See CHANGELOG.md and
 * 10-99/knowledge/project_engineering_reference/artifacts/r237-audit.md.
 */
import assert from 'node:assert/strict';
import {Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import type {TerrainSample} from '../src/types.ts';
import {CanalTerrainGradeField,type CanalGradeSection} from '../src/planet/canalTerrainGrade.ts';
import {bankTransitionSample} from '../src/planet/terrainBankTransition.ts';
import {LocalTerrainFrame} from '../src/planet/localTerrainFrame.ts';
import {LocalTerrainSurface} from '../src/planet/localTerrainSurface.ts';
import {createMicroTerrainGrid} from '../src/planet/microTerrainGrid.ts';
import {rebuildMicroTerrainGeometry,terrainVertex} from '../src/planet/microTerrainGeometry.ts';
import {refineTerrainBoundaries} from '../src/planet/terrainBoundaryMesh.ts';

// Two finite parallel walls with a dry gap. Grade targets after seating are 1 and 3 m.
function wall(sign:number,gap:number):CanalGradeSection{
 const z=sign*gap/2,outer=z+sign*.48,top=2.08+sign;
 return {ax:-20,az:z,bx:20,bz:z,bank:true,startTopAsl:top,endTopAsl:top,
  ring:[[-20,z],[20,z],[20,outer],[-20,outer]]};
}
const raw:TerrainSample={isLand:true,elevationMeters:2,landMask:1,colorR:.3,colorG:.4,
 colorB:.2,temperatureC:20,moisture:.5,vegetationDensity:0,biome:'grassland',provenance:'procedural-detail'};
let maxJump=0,rays=0;
// Vary spacing across full-strength, partial and nearly exhausted support bands.
for(const gap of [.6,1,2,3,4.8]){
 const pair=[wall(-1,gap),wall(1,gap)];
 const field=new CanalTerrainGradeField(pair,310,2048);
 const reversed=new CanalTerrainGradeField([...pair].reverse(),310,2048);
 const height=(f:CanalTerrainGradeField,z:number)=>bankTransitionSample(raw,f.landTransitionAt(0,z)).elevationMeters;
 // Symmetry requires the centre to meet the original 2 m terrain continuously.
 const jump=Math.abs(height(field,-1e-6)-height(field,1e-6));
 maxJump=Math.max(maxJump,jump);
 assert.ok(jump<.0001,'dry bank step in metres '+jump+' at gap '+gap);
 assert.ok(Math.abs(height(field,0)-2)<1e-12);
 // Reverse source order and sweep across the entire overlap, including both walls.
 for(let i=-50;i<=50;i++){
  const z=gap*i/100,h=height(field,z);
  assert.ok(h>=1-1e-12&&h<=3+1e-12);
  assert.ok(Math.abs(h-height(reversed,z))<1e-12);
 }
 assert.equal(field.landTransitionAt(30,0),null);
 assert.equal(field.gradeAt(0,-gap/2),1);
}
// Exercise homogeneous dry labels on both real grid resolutions. Compare independent
// triangle rays along the geodetic normal to the indirect production BVH.
for(const software of [true,false]){
 const frame=new LocalTerrainFrame(-17,179.9999),base=createMicroTerrainGrid(software);
 const field=new CanalTerrainGradeField([wall(-1,2),wall(1,2)],310,2048);
 const sample=(_lat:number,_lon:number,x:number,z:number)=>bankTransitionSample(raw,field.landTransitionAt(x,z));
 const labels=new Uint8Array(base.getAttribute('position').count);
 const dry=rebuildMicroTerrainGeometry(base,frame,sample,undefined,labels);
 const probe=(x:number,z:number)=>terrainVertex(frame,x,z,sample);
 const next=refineTerrainBoundaries(base,frame,labels,dry,probe,t=>field.touchesBoundary(t));
 assert.ok(next.geometry.getAttribute('position').count>labels.length);
 const surface=new LocalTerrainSurface(next.geometry,frame,next.dry);
 const material=new MeshBasicMaterial(),mesh=new Mesh(next.geometry,material);
 // Probe the gap and each exterior approach. A positive mask must always deny support.
 for(const z of [-3,-.8,0,.8,3]){
  const {latDeg:lat,lonDeg:lon}=frame.coordinate(.37,z);
  const origin=new Vector3(),ground=new Vector3();
  frame.point(lat,lon,10,origin);frame.point(lat,lon,0,ground);
  const hit=new Raycaster(origin,ground.sub(origin).normalize()).intersectObject(mesh,false)[0];
  const h=surface.elevation(lat,lon,280,()=>false);
  assert.ok(hit&&h!==null&&Math.abs(h-(10-hit.distance))<1e-5);
  assert.equal(surface.elevation(lat,lon,280,()=>true),null);
  rays++;
 }
 next.geometry.dispose();base.dispose();material.dispose();
}
console.log('BANK_OVERLAP_PASS',JSON.stringify({maxJump,rays}));
