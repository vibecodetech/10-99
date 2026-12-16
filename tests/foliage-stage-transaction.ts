/**
 * File: tests/foliage-stage-transaction.ts — foliage habitat and CPU publication regression.
 * L3 tests actual BiomeFoliageLayer, LocalTerrainFrame and GeospatialPipeline with
 * controlled terrain samples; no botanical survey, GPU or runtime acceptance.
 * Depends on src/planet/biomeFoliageLayer.ts, foliageInstanceTransaction.ts, localTerrainFrame.ts,
 * src/geospatial/geospatialPipeline.ts, src/types.ts, three, node:assert.
 * Consumer: scripts/validateGeometry.mjs. Deterministic 14 m seed grid, metres in
 * legacy-game-asl, positive depth = local water stage minus bed. Owns test fixtures.
 * Failure checks retain resident matrix/color bytes, counts and update versions.
 * Knowledge: unified-construction.md, planetary-continuity.md, R91 register,
 * CHANGELOG.md. Candidate.
 * R256 implemented. Local asset selection and placement integration.
 * Tests: tests/pocket-botany.ts, tests/foliage-stage-transaction.ts. ADR and map: artifacts/r256.md, CHANGELOG.md.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {FoliageInstanceTransaction} from '../src/planet/foliageInstanceTransaction.ts';
import {BiomeFoliageLayer} from '../src/planet/biomeFoliageLayer.ts';
import {LocalTerrainFrame} from '../src/planet/localTerrainFrame.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import type {TerrainSample} from '../src/types.ts';

const layer=new BiomeFoliageLayer(),frame=new LocalTerrainFrame(17.49,-88.19),pipe=new GeospatialPipeline();
const meshes=layer.children as THREE.InstancedMesh[];
const make=(elevationMeters:number,isLand:boolean,biome:TerrainSample['biome'],waterSurfaceElevM?:number,isInlandWaterway=false):TerrainSample=>({
 elevationMeters,isLand,biome,waterSurfaceElevM,isInlandWaterway,landMask:isLand?1:-1,colorR:.3,colorG:.4,colorB:.2,temperatureC:25,moisture:.8,vegetationDensity:1,provenance:'procedural-detail'});
// Read actual instance counts; trunk/crown pairs represent one plant.
const counts=()=>meshes.map(m=>m.count);
const populate=(s:TerrainSample)=>{pipe.sampleTerrain=()=>s;layer.populate(pipe,frame,()=>false);return counts();};
const snap=()=>meshes.map(m=>({count:m.count,matrix:m.instanceMatrix.array.slice(),mv:m.instanceMatrix.version,color:m.instanceColor?.array.slice()??null,cv:m.instanceColor?.version??null}));
try{
 // Fresh layer failure cannot publish a previously absent color attribute.
 const initial=snap();let initialReads=0;
 pipe.sampleTerrain=()=>{if(++initialReads===80)throw new Error('initial foliage failure');return make(5,true,'tropical_rainforest');};
 assert.throws(()=>layer.populate(pipe,frame,()=>false),/initial foliage/);assert.deepEqual(snap(),initial);
 const positive=populate(make(5,true,'tropical_rainforest'));
 const negative=populate(make(-3,true,'tropical_rainforest'));
 const dryCoral=populate(make(-3,true,'coral_reef'));
 const oceanCoral=populate(make(-3,false,'coral_reef',0));
 const inlandCoral=populate(make(97,false,'coral_reef',100,true));
 const negativeStageCoral=populate(make(-13,false,'coral_reef',-10));
 const deepCoral=populate(make(-29,false,'coral_reef',0));
 const shallowCoral=populate(make(-.5,false,'coral_reef',0));
 const deepMangrove=populate(make(1,false,'mangrove_wetland',10,true));
 const shallowMangrove=populate(make(99.9,false,'mangrove_wetland',100,true));
 // Trigger failure only after real writes have already occurred in R90.
 populate(make(5,true,'tropical_rainforest'));const before=snap();let reads=0;
 pipe.sampleTerrain=()=>{if(++reads===80)throw new Error('injected foliage sample failure');return make(9,true,'tropical_rainforest');};
 assert.throws(()=>layer.populate(pipe,frame,()=>false),/injected foliage/);
 const after=snap();const mutated=after.filter((m,i)=>m.matrix.some((v,j)=>v!==before[i].matrix[j])||m.color?.some((v,j)=>v!==before[i].color?.[j])).length;
 console.log(JSON.stringify({positive,negative,dryCoral,oceanCoral,inlandCoral,deepMangrove,shallowMangrove,mutated,reads}));
 assert.deepEqual(negative,positive);assert.equal(dryCoral[9],0);assert.ok(oceanCoral[9]>0);assert.equal(inlandCoral[9],0);assert.deepEqual(negativeStageCoral,oceanCoral);assert.equal(deepCoral[9],0);assert.equal(shallowCoral[9],0);
 assert.equal(deepMangrove[6],0);assert.ok(shallowMangrove[6]>0);assert.deepEqual(after,before);
 // Success after failure must be identical to a fresh deterministic build.
 const retry=populate(make(9,true,'tropical_rainforest'));assert.deepEqual(retry,positive);const first=snap();populate(make(9,true,'tropical_rainforest'));const second=snap();
 for(let i=0;i<meshes.length;i++){assert.deepEqual(first[i].matrix,second[i].matrix);assert.deepEqual(first[i].color,second[i].color);assert.equal(first[i].count,second[i].count);}
 // Invalid wet classification must fail without touching resident data.
 const valid=snap();pipe.sampleTerrain=()=>make(5,false,'coral_reef');assert.throws(()=>layer.populate(pipe,frame,()=>false),RangeError);assert.deepEqual(snap(),valid);
 // Guard reentry, incomplete counts and nonfinite encoding without committing.
 pipe.sampleTerrain=()=>make(5,true,'tropical_rainforest');
 assert.throws(()=>layer.populate(pipe,frame,()=>{layer.populate(pipe,frame,()=>false);return false;}),/Reentrant/);assert.deepEqual(snap(),valid);
 const tx=new FoliageInstanceTransaction(meshes);
 try{assert.throws(()=>tx.publish(meshes.map(m=>[m,1])),/count/);assert.deepEqual(snap(),valid);}finally{tx.close();}
 const tx2=new FoliageInstanceTransaction(meshes);
 try{const bad=new THREE.Matrix4().makeTranslation(Infinity,0,0);tx2.setMatrixAt(meshes[0],0,bad);assert.throws(()=>tx2.publish(meshes.map((m,i)=>[m,i===0?1:0])),/Nonfinite/);assert.deepEqual(snap(),valid);}finally{tx2.close();}
 // Corrupt color data, nonsequential writes and duplicate ownership must also fail
 // before any resident matrix/color publication.
 const tx3=new FoliageInstanceTransaction(meshes);
 try{tx3.setMatrixAt(meshes[0],0,new THREE.Matrix4());tx3.setColorAt(meshes[0],0,new THREE.Color().setRGB(Infinity,0,0));assert.throws(()=>tx3.publish(meshes.map((m,i)=>[m,i===0?1:0])),/Nonfinite foliage color/);assert.deepEqual(snap(),valid);}finally{tx3.close();}
 const tx4=new FoliageInstanceTransaction(meshes);
 try{assert.throws(()=>tx4.setMatrixAt(meshes[0],1,new THREE.Matrix4()),/Nonsequential/);assert.throws(()=>tx4.setColorAt(meshes[0],0,new THREE.Color()),/Nonsequential/);}finally{tx4.close();}
 assert.throws(()=>new FoliageInstanceTransaction([meshes[0],meshes[0]]),/duplicate/);assert.deepEqual(snap(),valid);
 const tooLarge=new THREE.InstancedMesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial(),10001);
 try{assert.throws(()=>new FoliageInstanceTransaction([tooLarge]),/capacity/);}finally{tooLarge.dispose();tooLarge.geometry.dispose();(tooLarge.material as THREE.Material).dispose();}
 // Each habitat must place its own geometry and exclude the other three.
 for(const [bed,slot] of [[.04,6],[.3,7],[.8,10],[1.7,11]]){
  const result=populate(make(bed,true,'mangrove_wetland'));
  for(const i of [6,7,10,11])assert.equal(result[i]>0,i===slot);
 }
 // Occupancy exclusion must clear all visible instances without reallocating.
 layer.populate(pipe,frame,()=>true);assert.deepEqual(counts(),Array(12).fill(0));
 console.log('PASS foliage habitat, failed publication, deterministic retry, invalid stage, occupancy and instance ownership');
}finally{
 // Verify per-instance renderer resource disposal events as well as geometry/material.
 let disposals=0;for(const m of meshes)m.addEventListener('dispose',()=>{disposals++;});
 layer.dispose();assert.equal(disposals,meshes.length);
}
