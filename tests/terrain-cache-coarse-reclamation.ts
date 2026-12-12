/**
 * File: tests/terrain-cache-coarse-reclamation.ts — actual terrain admission lifecycle.
 * Engineering CPU integration; owns synthetic dormant-cache fixture, not route
 * prevalence, GPU timing, measured geography or persisted world data.
 * Depends on terrainQuadtree.ts, terrainTile.ts, geospatialPipeline.ts,
 * geodesy/wgs84.ts, floatingOrigin.ts, types.ts, three and node:assert/strict.
 * Consumer scripts/validateGeometry.mjs; units degrees, ECEF metres, counts/bytes.
 * Deterministic synthetic clock; real geometry and byte leases; no external IO.
 * Contract: six roots survive, inactive coarse tiles retire only after safe
 * replacement construction; active meshes own resident geometry. Failure throws.
 * R186 adds a throwing dispose listener and subsequent cache recovery control.
 * R188 asserts callback reentry cannot mutate the live frontier; KB r188-terrain-lifecycle-audit.md.
 * KB r185-cache-admission-audit.md, r186-terrain-publication-audit.md;
 * CHANGELOG v0.1.143-alpha baseline. Candidate.
 */
import assert from 'node:assert/strict';
import {Mesh,PerspectiveCamera,Vector3} from 'three';
import {TerrainQuadtree} from '../src/planet/terrainQuadtree.ts';
import {makeTileId,type BuiltTerrainTile,type TerrainTileKey} from '../src/planet/terrainTile.ts';
import {TERRAIN_TILE_BYTES} from '../src/planet/terrainBufferStorage.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {geodeticToEcef} from '../src/geodesy/wgs84.ts';
import type {TerrainSample} from '../src/types.ts';

// Seed a synthetic dormant cache using the real accounted tile builder, not
// fabricated mesh objects. These nodes are outside the cold root hierarchy.
const sample:TerrainSample={elevationMeters:100,isLand:true,landMask:1,biome:'urban_coastal',colorR:.25,colorG:.5,colorB:.75,temperatureC:0,moisture:0,vegetationDensity:0,provenance:'procedural-detail'};
const pipeline=new GeospatialPipeline();pipeline.sampleTerrain=()=>sample;
// Preserve the original normal-path fixture and repeat it with a retirement fault.
for(const injectFault of [false,true]){
const tree=new TerrainQuadtree(pipeline,true,10);
type Observed={tileCache:Map<string,BuiltTerrainTile>;activeMeshes:Map<string,Mesh>;buildAccountedTile(key:TerrainTileKey):BuiltTerrainTile};
const state=tree as unknown as Observed;
const roots=[...state.tileCache.values()];
const dormant:BuiltTerrainTile[]=[];
const disposed=new Set<string>();
const clock=Object.getOwnPropertyDescriptor(globalThis,'performance')!;
try {
  // All ten resident slots are occupied; four inactive level-3 tiles are safe victims.
  for(let x=0;x<4;x++){
    const tile=state.buildAccountedTile({face:0,level:3,x,y:0});
    tile.lastUsedFrame=x+1;
    tile.geometry.addEventListener('dispose',()=>disposed.add(tile.id));
    state.tileCache.set(tile.id,tile);dormant.push(tile);
  }
  assert.equal(tree.getStats().cachedTiles,10);
  const origin=new FloatingOrigin(),camera=new PerspectiveCamera(60,1.6,.1,40_000_000);
  const ecef=geodeticToEcef(17.5,-88.2,1500);origin.setOrigin(ecef);
  camera.position.set(0,0,0);camera.up.set(0,0,1);
  camera.lookAt(new Vector3(-ecef.x,-ecef.y,-ecef.z));camera.updateProjectionMatrix();
  // Freeze only scheduling time; real geometry construction still executes.
  Object.defineProperty(globalThis,'performance',{configurable:true,value:{now:()=>0}});
  if(injectFault){
    // A real BufferGeometry listener throws during the first old owner's retirement.
    const retirementError=Error('injected terrain disposal callback');
    const onDispose=()=>{
      // The replacement has published; nested work must not detach its owner.
      assert.throws(()=>tree.clearTileCache(),/streaming in progress/);
      assert.throws(()=>tree.updateStreaming(ecef,camera,origin,0),/streaming in progress/);
      assert.throws(()=>tree.setLodHeatMode(true),/streaming in progress/);
      assert.throws(()=>tree.dispose(),/streaming in progress/);
      throw retirementError;
    };
    dormant[0].geometry.addEventListener('dispose',onDispose);
    try{
      assert.throws(()=>tree.updateStreaming(ecef,camera,origin,4),error=>error===retirementError);
    }finally{dormant[0].geometry.removeEventListener('dispose',onDispose);}
    const failed=tree.getStats();
    assert.equal(failed.cachedTiles,10,'replacement remains reachable after disposal failure');
    assert.equal(failed.terrainBufferBytes,10*TERRAIN_TILE_BYTES,'no orphaned byte charge');
    assert.equal(disposed.size,1);
    assert.ok(roots.every(t=>state.tileCache.get(t.id)===t));
    // Finish the remaining admissions in a subsequent frame, without retrying
    // the retired geometry or relaxing root, count or byte constraints.
    tree.updateStreaming(ecef,camera,origin,3);
  }else{
    tree.updateStreaming(ecef,camera,origin,4);
  }
  const stats=tree.getStats();
  assert.equal(stats.terrainBuildCount,injectFault?3:4);assert.equal(stats.terrainAdmissionDenials,0);
  assert.equal(stats.cachedTiles,10);assert.equal(stats.terrainCoverageFailures,0);
  assert.equal(disposed.size,4);
  assert.ok(dormant.every(t=>disposed.has(t.id)&&!state.tileCache.has(t.id)));
  assert.ok(roots.every(t=>state.tileCache.get(t.id)===t&&t.key.level===0));
  for(let face=0;face<6;face++)assert.ok(state.tileCache.has(makeTileId({face,level:0,x:0,y:0})));
  for(const [id,mesh] of state.activeMeshes)assert.equal(mesh.geometry,state.tileCache.get(id)?.geometry);
  assert.ok(stats.terrainPeakBufferBytes<=stats.terrainBufferCapacityBytes);
  console.log(JSON.stringify({suite:'R185 actual dormant coarse cache reclamation',reclaimed:disposed.size,builds:stats.terrainBuildCount,injectedRetirementFault:injectFault,coverageFailures:stats.terrainCoverageFailures,status:'PASS'}));
}finally {
  Object.defineProperty(globalThis,'performance',clock);tree.dispose();
  assert.equal(tree.getStats().terrainBufferBytes,0);
}
}
