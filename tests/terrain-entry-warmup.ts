/**
 * File: tests/terrain-entry-warmup.ts — ready-frontier entry and deferred detail.
 * Purpose: regression for synchronous title/spawn/teleport terrain preparation.
 * Engineering CPU integration: real TerrainQuadtree and Three.js geometry, flat
 * deterministic terrain fixture, no browser, GPU, network, or source writes.
 * Depends on terrainQuadtree.ts, terrainTile.ts, GeospatialPipeline,
 * FloatingOrigin, wgs84.ts, types.ts, three and node:assert/strict.
 * Consumer scripts/validateGeometry.mjs. Units: ECEF metres, tile counts, bytes,
 * sample calls. Caller supplies actual camera pose; six pinned roots must exist.
 * Ready coverage must publish without optional tile construction; subsequent
 * frame budgets must still refine. Fixed clock tests work counts, not latency.
 * Failure: nonzero assertion exit. KB r188-world-entry-audit.md; CHANGELOG R188.
 * Status: CPU integration; actual frame latency and player acceptance separate.
 */
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3,type Mesh} from 'three';
import {TerrainQuadtree} from '../src/planet/terrainQuadtree.ts';
import {makeTileId,type BuiltTerrainTile} from '../src/planet/terrainTile.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {geodeticToEcef} from '../src/geodesy/wgs84.ts';
import type {TerrainSample} from '../src/types.ts';

const sample:TerrainSample={elevationMeters:100,isLand:true,landMask:1,biome:'grassland',colorR:.25,colorG:.5,colorB:.75,temperatureC:0,moisture:0,vegetationDensity:0,provenance:'procedural-detail'};
const pipe=new GeospatialPipeline();let samples=0;
// Count actual vertex sampling; constant land avoids unrelated source noise.
pipe.sampleTerrain=()=>{samples++;return sample;};
const camera=new PerspectiveCamera(60,1.6,.15,50_000_000),origin=new FloatingOrigin();
const clock=Object.getOwnPropertyDescriptor(globalThis,'performance')!;
let cases=0,normalBuilds=0,refinedCases=0,relocations=0,flushRecoveries=0;
type Observed={tileCache:Map<string,BuiltTerrainTile>;activeMeshes:Map<string,Mesh>};
try{
 // Preserve the frame budget's count semantics without wall-clock variability.
 Object.defineProperty(globalThis,'performance',{configurable:true,value:{now:()=>0}});
 for(const [lat,lon,alt] of [[17.5,-70,3_150_000],[17.495376,-88.186983,1500],[0,0,1500],[0,90,1500],[0,179,1500],[0,-90,1500],[80,0,1500],[-80,0,1500]]){
  const beforeRoots=samples;const tree=new TerrainQuadtree(pipe,true);const rootSamples=samples-beforeRoots;
  const state=tree as unknown as Observed;
  const ecef=geodeticToEcef(lat,lon,alt);origin.setOrigin(ecef);
  camera.position.set(0,0,0);camera.up.set(0,0,1);
  camera.lookAt(new Vector3(-ecef.x,-ecef.y,-ecef.z));camera.updateProjectionMatrix();
  try{
   const before=samples,rootBytes=tree.getStats().terrainBufferBytes;
   tree.prewarmAround(ecef,camera,origin);
   const ready=tree.getStats();
   assert.equal(samples,before,'entry must not build optional terrain');
   assert.equal(ready.cachedTiles,6);assert.equal(ready.activeTiles,6);
   assert.equal(ready.terrainBuildCount,0);assert.equal(ready.terrainCoverageFailures,0);
   assert.equal(ready.terrainBufferBytes,rootBytes);assert.ok(ready.queuedBuilds>0);
   // All six actual root geometries remain resident and directly drawable.
   for(let face=0;face<6;face++){
    const id=makeTileId({face,level:0,x:0,y:0});
    assert.equal(state.activeMeshes.get(id)?.geometry,state.tileCache.get(id)?.geometry);
   }
   // Ordinary streaming—not the entry input callback—owns optional refinement.
   for(let frame=0;frame<8;frame++){
    tree.updateStreaming(ecef,camera,origin);
    const s=tree.getStats();assert.ok(s.terrainBuildCount<=3);
    assert.equal(s.terrainCoverageFailures,0);normalBuilds+=s.terrainBuildCount;
   }
   const refined=tree.getStats();assert.ok(refined.cachedTiles>6);
   if(refined.maxLodLevel>0)refinedCases++;
   // A repeat warmup may select existing finer geometry but cannot construct more.
   const repeatSamples=samples,repeatCount=refined.cachedTiles,repeatBytes=refined.terrainBufferBytes;
   tree.prewarmAround(ecef,camera,origin);
   const repeat=tree.getStats();assert.equal(samples,repeatSamples);
   assert.equal(repeat.cachedTiles,repeatCount);assert.equal(repeat.terrainBufferBytes,repeatBytes);
   assert.equal(repeat.terrainCoverageFailures,0);assert.ok(repeat.activeTiles>0);
   // An antipodal relocation must also publish a ready, nonoverlapping frontier
   // from the existing cache, without constructing the newly queued detail.
   const opposite=geodeticToEcef(-lat,lon>0?lon-180:lon+180,alt);
   origin.setOrigin(opposite);camera.lookAt(new Vector3(-opposite.x,-opposite.y,-opposite.z));
   tree.prewarmAround(opposite,camera,origin);
   const moved=tree.getStats();assert.equal(samples,repeatSamples);
   assert.equal(moved.cachedTiles,repeatCount);assert.equal(moved.terrainCoverageFailures,0);
   assert.ok(moved.activeTiles>0);
   for(const [id,mesh] of state.activeMeshes){
    const tile=state.tileCache.get(id);assert.ok(tile);assert.equal(mesh.geometry,tile.geometry);
    let {face,level,x,y}=tile.key;
    while(level>0){level--;x=Math.floor(x/2);y=Math.floor(y/2);assert.ok(!state.activeMeshes.has(makeTileId({face,level,x,y})));}
   }
   relocations++;
   // A real explicit flush is different: six mandatory roots are rebuilt, but
   // optional detail remains deferred. Verify recovery without hiding its work.
   tree.clearTileCache();const afterFlush=samples;
   tree.prewarmAround(opposite,camera,origin);const recovered=tree.getStats();
   assert.equal(samples-afterFlush,rootSamples);assert.equal(recovered.cachedTiles,6);
   assert.equal(recovered.activeTiles,6);assert.equal(recovered.terrainBuildCount,0);
   assert.equal(recovered.terrainCoverageFailures,0);flushRecoveries++;
   cases++;
  }finally{tree.dispose();assert.equal(tree.getStats().terrainBufferBytes,0);}
 }
 assert.equal(refinedCases,cases,'all destinations refine under ordinary frames');
 console.log(JSON.stringify({suite:'R188 terrain entry warmup',cases,optionalEntryBuilds:0,normalBuilds,refinedCases,relocations,flushRecoveries,status:'PASS'}));
}finally{Object.defineProperty(globalThis,'performance',clock);}
