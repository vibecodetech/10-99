/**
 * File: tests/terrain-cache-cleanup.ts — full terrain cache retirement fault controls.
 * Engineering CPU integration; owns synthetic flat terrain, real Three.js disposal
 * callbacks and assertions. Not GPU memory, surveyed geography or timing evidence.
 * Depends on terrainQuadtree.ts, terrainTile.ts, terrainBufferStorage.ts,
 * geospatialPipeline.ts, floatingOrigin.ts, wgs84.ts, types.ts, three, node:assert/strict.
 * Consumer scripts/validateGeometry.mjs. ECEF metres, bytes, counts; no external IO.
 * Tests all resident retirement, first/multiple errors, root recovery and material
 * cleanup; exact errors are observable. KB r187-release-audit.md; CHANGELOG R187.
 * R188 adds material notification reentry and terminal idempotence controls.
 * KB r188-terrain-lifecycle-audit.md; integration pending; hardware acceptance separate.
 */
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3,type MeshStandardMaterial} from 'three';
import {TerrainQuadtree} from '../src/planet/terrainQuadtree.ts';
import type {BuiltTerrainTile} from '../src/planet/terrainTile.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {geodeticToEcef} from '../src/geodesy/wgs84.ts';
import type {TerrainSample} from '../src/types.ts';
const sample:TerrainSample={elevationMeters:100,isLand:true,landMask:1,biome:'urban_coastal',colorR:.25,colorG:.5,colorB:.75,temperatureC:0,moisture:0,vegetationDensity:0,provenance:'procedural-detail'};
const pipe=new GeospatialPipeline();pipe.sampleTerrain=()=>sample;
const origin=new FloatingOrigin(),camera=new PerspectiveCamera(60,1.6,.1,40_000_000);
const ecef=geodeticToEcef(17.5,-88.2,1500);origin.setOrigin(ecef);camera.up.set(0,0,1);camera.lookAt(new Vector3(-ecef.x,-ecef.y,-ecef.z));camera.updateProjectionMatrix();
let cases=0;
// Actual mesh/root disposal faults, with one or multiple throwing callbacks.
for(const count of [1,2]){
 const tree=new TerrainQuadtree(pipe,true,6);
 tree.updateStreaming(ecef,camera,origin,0);
 const state=tree as unknown as {tileCache:Map<string,BuiltTerrainTile>;material:MeshStandardMaterial};
 const errors=Array.from({length:count},(_,i)=>Error('retire-'+i));
 let disposed=0,materialDisposed=0;
 const tiles=[...state.tileCache.values()];
 for(const [i,tile] of tiles.entries())tile.geometry.addEventListener('dispose',()=>{
  disposed++;
  if(i===0){
   // A callback must not create new owners while old leases are being retired.
   assert.throws(()=>tree.updateStreaming(ecef,camera,origin,0),/cleanup in progress/);
   assert.throws(()=>tree.clearTileCache(),/cleanup in progress/);
  }
  if(i<count)throw errors[i];
 });
 state.material.addEventListener('dispose',()=>{
  materialDisposed++;
  // Terminal disposal holds the same gate even after the cache is detached.
  assert.throws(()=>tree.updateStreaming(ecef,camera,origin,0),/cleanup in progress/);
  assert.throws(()=>tree.clearTileCache(),/cleanup in progress/);
  assert.throws(()=>tree.setLodHeatMode(true),/cleanup in progress/);
  assert.throws(()=>tree.prewarmAround(ecef,camera,origin),/cleanup in progress/);
  assert.throws(()=>tree.setWireframe(true),/cleanup in progress/);
  assert.throws(()=>tree.setViewportHeightProvider(()=>1080),/cleanup in progress/);
  assert.throws(()=>tree.dispose(),/cleanup in progress/);
 });
 let error:unknown;
 try{tree.clearTileCache();}catch(e){error=e;}
 assert.ok(count===1?error===errors[0]:error instanceof AggregateError&&error.errors.length===2&&error.errors.every((e,i)=>e===errors[i]));
 assert.equal(disposed,6);assert.equal(tree.getStats().cachedTiles,0);assert.equal(tree.getStats().activeTiles,0);assert.equal(tree.getStats().terrainBufferBytes,0);assert.equal(tree.children.length,0);
 // Fresh frame reconstructs only pinned roots, and prior failures are not retried.
 tree.updateStreaming(ecef,camera,origin,0);assert.equal(tree.getStats().cachedTiles,6);assert.equal(tree.getStats().terrainCoverageFailures,0);
 const next=[...state.tileCache.values()];const finalError=Error('final retire');
 next[0].geometry.addEventListener('dispose',()=>{throw finalError;});
 assert.throws(()=>tree.dispose(),e=>e===finalError);
 assert.equal(materialDisposed,1);assert.equal(tree.getStats().terrainBufferBytes,0);assert.equal(tree.getStats().cachedTiles,0);assert.equal(tree.children.length,0);
 // A failed terminal disposal cannot resurrect a cache or retry material retirement.
 assert.throws(()=>tree.updateStreaming(ecef,camera,origin,0),/disposed/);
 assert.throws(()=>tree.clearTileCache(),/disposed/);
 assert.throws(()=>tree.setLodHeatMode(true),/disposed/);
 tree.dispose();assert.equal(materialDisposed,1);
 cases++;
}
console.log(JSON.stringify({suite:'R187 terrain full cleanup',cases,status:'PASS'}));
