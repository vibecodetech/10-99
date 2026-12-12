/**
 * File: tests/terrain-scene-membership.ts — actual terrain scene event faults.
 * CPU integration; owns synthetic flat geography, actual Three.js meshes and
 * callback fault fixtures. Not GPU, physical geography or browser timing.
 * Depends on terrainQuadtree.ts, terrainTile.ts, geospatialPipeline.ts,
 * floatingOrigin.ts, wgs84.ts, types.ts, three and node:assert/strict.
 * Consumer scripts/validateGeometry.mjs. Units: ECEF/local metres and counts.
 * Deterministic frozen scheduler; no external IO; exact failure propagation.
 * Tests attach/detach ownership, callback reentry, transforms and recovery.
 * KB r189-continuity-reconciliation.md; CHANGELOG R190 pending. Not yet run.
 */
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3,type Mesh,type Object3D} from 'three';
import {TerrainQuadtree} from '../src/planet/terrainQuadtree.ts';
import type {BuiltTerrainTile} from '../src/planet/terrainTile.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {geodeticToEcef} from '../src/geodesy/wgs84.ts';
import type {TerrainSample} from '../src/types.ts';

const sample:TerrainSample={elevationMeters:100,isLand:true,landMask:1,biome:'grassland',colorR:.25,colorG:.5,colorB:.75,temperatureC:0,moisture:0,vegetationDensity:0,provenance:'procedural-detail'};
const pipe=new GeospatialPipeline();pipe.sampleTerrain=()=>sample;
const camera=new PerspectiveCamera(60,1.6,.15,50_000_000),origin=new FloatingOrigin();
const ecef=geodeticToEcef(17.5,-88.2,1500);origin.setOrigin(ecef);
camera.up.set(0,0,1);camera.lookAt(new Vector3(-ecef.x,-ecef.y,-ecef.z));camera.updateProjectionMatrix();
const tree=new TerrainQuadtree(pipe,true);
const state=tree as unknown as {tileCache:Map<string,BuiltTerrainTile>;activeMeshes:Map<string,Mesh>};
const clock=Object.getOwnPropertyDescriptor(globalThis,'performance')!;
const addFault=Error('childadded failure'),removeFault=Error('childremoved failure');
/** Verify actual scene membership and metrics, not only index cardinality. */
function checkOwnership():void {
 assert.equal(tree.children.length,state.activeMeshes.size);
 assert.equal(new Set(tree.children).size,tree.children.length);
 let triangles=0,maxLod=0;
 for(const [id,mesh] of state.activeMeshes){
  const tile=state.tileCache.get(id);assert.ok(tile);assert.equal(mesh.geometry,tile.geometry);
  assert.equal(mesh.parent,tree);assert.ok(tree.children.includes(mesh));
  const expected=new Vector3();origin.ecefToLocal(tile.centerEcef,expected);
  assert.ok(mesh.position.distanceTo(expected)<1e-6);
  triangles+=tile.triangleCount;maxLod=Math.max(maxLod,tile.key.level);
 }
 const stats=tree.getStats();assert.equal(stats.activeTiles,tree.children.length);
 assert.equal(stats.visibleTriangles,triangles);assert.equal(stats.maxLodLevel,maxLod);
}
const onAdded=(event:{child:Object3D})=>{
 // Three.js has already attached the child when this notification runs.
 assert.ok([...state.activeMeshes.values()].some(mesh=>mesh===event.child));
 checkOwnership();assert.throws(()=>tree.clearTileCache(),/streaming in progress/);throw addFault;
};
const onRemoved=(event:{child:Object3D})=>{
 // A retired draw member must not remain indexed after a throwing listener.
 assert.ok(![...state.activeMeshes.values()].some(mesh=>mesh===event.child));
 checkOwnership();assert.throws(()=>tree.dispose(),/streaming in progress/);throw removeFault;
};
try {
 Object.defineProperty(globalThis,'performance',{configurable:true,value:{now:()=>0}});
 tree.addEventListener('childadded',onAdded);
 assert.throws(()=>tree.prewarmAround(ecef,camera,origin),e=>e===addFault);
 tree.removeEventListener('childadded',onAdded);checkOwnership();assert.equal(tree.children.length,1);
 tree.prewarmAround(ecef,camera,origin);checkOwnership();assert.equal(tree.children.length,6);
 // Ordinary bounded detail frames eventually replace a ready root frontier.
 tree.addEventListener('childremoved',onRemoved);let observed=false;
 for(let i=0;i<12;i++){
  try{tree.updateStreaming(ecef,camera,origin);}catch(error){assert.equal(error,removeFault);observed=true;break;}
 }
 assert.ok(observed,'expected a real frontier retirement');tree.removeEventListener('childremoved',onRemoved);
 checkOwnership();tree.updateStreaming(ecef,camera,origin);checkOwnership();assert.equal(tree.getStats().terrainCoverageFailures,0);
 console.log(JSON.stringify({suite:'R189 actual terrain scene membership',faults:2,status:'PASS'}));
}finally{
 tree.removeEventListener('childadded',onAdded);tree.removeEventListener('childremoved',onRemoved);
 Object.defineProperty(globalThis,'performance',clock);tree.dispose();
 assert.equal(tree.getStats().terrainBufferBytes,0);assert.equal(tree.children.length,0);
}
