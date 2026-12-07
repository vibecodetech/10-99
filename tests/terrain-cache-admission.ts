/**
 * File: tests/terrain-cache-admission.ts — production quadtree residency stress.
 * Purpose: independently observe actual Map publication, visible mesh references,
 * hierarchy metadata and pressure behavior across a deterministic globe route.
 * Responsibilities: bounded resident count, ready parent coverage, nonoverlap,
 * root-only pressure, flush and reuse; LRU helper controls.
 * Non-responsibilities: GPU execution, surveyed geography, byte or frame budgets.
 * Engineering layer; real Three.js meshes, synthetic flat terrain, no disk/network IO.
 * Depends on terrainQuadtree.ts, terrainTile.ts, GeospatialPipeline, FloatingOrigin,
 * WGS84 geodesy, world/streaming/residentVictim.ts, three, node:assert/strict.
 * Consumer scripts/validateGeometry.mjs. Degrees/metres/counts; fixed synthetic
 * clock for deterministic build count, not a performance benchmark.
 * Failure: assert nonzero; no weakening prior terrain coverage controls.
 * Knowledge hierarchical-world-streaming.md, planetary-continuity.md; CHANGELOG R97.
 * Status: candidate regression, browser/GPU acceptance outstanding.
 */
import assert from 'node:assert/strict';
import {Mesh,PerspectiveCamera,Vector3} from 'three';
import {TerrainQuadtree} from '../src/planet/terrainQuadtree.ts';
import {makeTileId,type BuiltTerrainTile} from '../src/planet/terrainTile.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {geodeticToEcef} from '../src/geodesy/wgs84.ts';
import {selectResidentVictim} from '../src/world/streaming/residentVictim.ts';
import type {TerrainSample} from '../src/types.ts';

// Stable tie-breaking and the all-protected boundary are independent of cache order.
const candidates=[{id:'b',age:2},{id:'a',age:2},{id:'pinned',age:0}];
for(const list of [candidates,[...candidates].reverse()])assert.equal(selectResidentVictim(list,r=>r.id!=='pinned',r=>r.age,r=>r.id)?.id,'a');
assert.equal(selectResidentVictim(candidates,()=>false,r=>r.age,r=>r.id),null);

const sample:TerrainSample={elevationMeters:100,isLand:true,landMask:1,biome:'urban_coastal',colorR:.25,colorG:.5,colorB:.75,temperatureC:0,moisture:0,vegetationDensity:0,provenance:'procedural-detail'};
const pipe=new GeospatialPipeline();pipe.sampleTerrain=()=>sample;
const camera=new PerspectiveCamera(60,1.6,.1,40_000_000),origin=new FloatingOrigin();
const position=(lat:number,lon:number)=>{
 const ecef=geodeticToEcef(lat,lon,1500);origin.setOrigin(ecef);camera.position.set(0,0,0);
 camera.up.set(0,0,1);camera.lookAt(new Vector3(-ecef.x,-ecef.y,-ecef.z));camera.updateProjectionMatrix();return ecef;
};
type Node={id:string;children:Node[]|null};
type Observed={tileCache:Map<string,BuiltTerrainTile>;activeMeshes:Map<string,Mesh>;roots:Node[];splitHistory:Set<string>};
const observed=(tree:TerrainQuadtree)=>tree as unknown as Observed;
const countNodes=(node:Node):number=>1+(node.children?.reduce((sum,n)=>sum+countNodes(n),0)??0);
const tree=new TerrainQuadtree(pipe,true),pressure=new TerrainQuadtree(pipe,true,6);
const state=observed(tree),cache=state.tileCache;
let peak=cache.size,peakNodes=0,frames=0,evictions=0,denials=0;
const disposed=new WeakSet<object>();
const watch=(tile:BuiltTerrainTile)=>tile.geometry.addEventListener('dispose',()=>{disposed.add(tile.geometry);evictions++;});
for(const tile of cache.values())watch(tile);
// Observe every insertion, including mid-frame publication, rather than only end-of-frame diagnostics.
const set=cache.set.bind(cache);cache.set=(id,tile)=>{set(id,tile);watch(tile);peak=Math.max(peak,cache.size);assert.ok(cache.size<=760,'resident count exceeded declared cap');return cache;};
const originalClock=Object.getOwnPropertyDescriptor(globalThis,'performance')!;
try{
 // Freeze the clock only for scheduling: each update consumes its explicit build-count quota.
 Object.defineProperty(globalThis,'performance',{configurable:true,value:{now:()=>0}});
 for(const lat of [-65,-30,0,30,65])for(const lon of [-175,-120,-60,0,60,120,175]){
  const ecef=position(lat,lon);
  for(let i=0;i<8;i++){
   tree.updateStreaming(ecef,camera,origin,24);const stats=tree.getStats();frames++;
   assert.equal(stats.terrainCoverageFailures,0);assert.equal(stats.terrainCacheCapacity,760);
   assert.equal(stats.terrainBufferBytes,[...cache.values()].reduce((sum,t)=>sum+Object.values(t.geometry.attributes).reduce((n,a)=>n+a.array.byteLength,0)+(t.geometry.index?.array.byteLength??0),0));
   assert.ok(stats.terrainPeakBufferBytes<=stats.terrainBufferCapacityBytes);
   assert.ok(stats.cachedTiles<=760);assert.equal(stats.activeTiles,state.activeMeshes.size);denials+=stats.terrainAdmissionDenials;
   // Every drawn tile owns a currently resident, non-disposed mesh, and no
   // selected ancestor overlaps one of its descendants.
   for(const [id,mesh] of state.activeMeshes){
    const tile=cache.get(id);assert.ok(tile);assert.equal(mesh.geometry,tile.geometry);assert.ok(!disposed.has(mesh.geometry));
    let {face,level,x,y}=tile.key;
    while(level>0){level--;x=Math.floor(x/2);y=Math.floor(y/2);assert.ok(!state.activeMeshes.has(makeTileId({face,level,x,y})));}
   }
   for(let face=0;face<6;face++)assert.ok(cache.has(makeTileId({face,level:0,x:0,y:0})));
   const nodes=state.roots.reduce((n,root)=>n+countNodes(root),0);peakNodes=Math.max(peakNodes,nodes);
   // Only current requested splits own child metadata; old locations cannot accumulate indefinitely.
   assert.equal(nodes,6+4*state.splitHistory.size);assert.ok(nodes<=6+4*cache.size);
  }
 }
 assert.equal(peak,760);assert.ok(evictions>0,'test must exercise eviction');
 // With exactly six root slots all replacement detail is deferred; coverage stays intact.
 const ecef=position(17.5,-88.2);pressure.updateStreaming(ecef,camera,origin,24);
 const small=pressure.getStats();assert.equal(small.cachedTiles,6);assert.equal(small.activeTiles,6);
 assert.equal(small.terrainCoverageFailures,0);assert.equal(small.terrainBuildCount,0);assert.ok(small.terrainAdmissionDenials>0);
 assert.ok(observed(pressure).roots.every(r=>observed(pressure).activeMeshes.has(r.id)));
 // Flush clears only transient state and metadata; next update reconstructs pinned roots.
 tree.clearTileCache();assert.equal(tree.getStats().cachedTiles,0);assert.equal(tree.getStats().activeTiles,0);
 assert.equal(state.splitHistory.size,0);assert.ok(state.roots.every(r=>r.children===null));
 tree.updateStreaming(ecef,camera,origin,0);assert.equal(tree.getStats().activeTiles,6);assert.equal(tree.getStats().terrainCoverageFailures,0);
 console.log(JSON.stringify({status:'PASS',frames,locations:35,peakResidentDuringBuild:peak,peakMetadataNodes:peakNodes,evictions,routeAdmissionDenials:denials,rootOnlyAdmissionDenials:small.terrainAdmissionDenials,coverageFailures:0,flushRecovery:true}));
}finally{
 Object.defineProperty(globalThis,'performance',originalClock);tree.dispose();pressure.dispose();
}
