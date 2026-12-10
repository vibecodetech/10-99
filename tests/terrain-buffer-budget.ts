/**
 * File: tests/terrain-buffer-budget.ts — actual terrain owned-buffer budget controls.
 * Purpose: verify declared storage against independent backing-array measurements,
 * low-byte pressure, failed staged construction and lease lifetime.
 * Responsibilities: actual cube-sphere tiles, six-root admission, scratch peak,
 * disposal and flush; generic byte lease boundary checks.
 * Non-responsibilities: measured GPU/heap use, timing, surveyed geography.
 * Engineering layer; depends on src/planet/terrainBufferStorage.ts, terrainTile.ts,
 * terrainQuadtree.ts, geospatialPipeline.ts, floatingOrigin.ts, wgs84.ts,
 * world/streaming/byteLeasePool.ts, three, node:assert/strict.
 * Consumer scripts/validateGeometry.mjs. Units bytes, degrees, metres. Synthetic
 * deterministic source; no external IO. Assertion failures exit nonzero.
 * Knowledge hierarchical-world-streaming.md, planetary-continuity.md; CHANGELOG R98.
 * Status: candidate regression; CPU only.
 */
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {ByteLeasePool} from '../src/world/streaming/byteLeasePool.ts';
import {TerrainBufferStorage,terrainBufferCapacity,TERRAIN_TILE_BYTES,TERRAIN_TILE_SCRATCH_BYTES} from '../src/planet/terrainBufferStorage.ts';
import {buildTerrainTile,type BuiltTerrainTile} from '../src/planet/terrainTile.ts';
import {TerrainQuadtree} from '../src/planet/terrainQuadtree.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {geodeticToEcef} from '../src/geodesy/wgs84.ts';
import type {TerrainSample} from '../src/types.ts';
for(const invalid of [0,-1,NaN,Infinity,1.1,Number.MAX_SAFE_INTEGER+1])assert.throws(()=>new ByteLeasePool(invalid));
const bytes=new ByteLeasePool(100);const a=bytes.tryReserve(80)!;assert.equal(bytes.tryReserve(21),null);const b=bytes.tryReserve(20)!;
a();a();assert.equal(bytes.stats().chargedBytes,20);b();assert.equal(bytes.stats().chargedBytes,0);assert.equal(bytes.stats().peakChargedBytes,100);
const sample:TerrainSample={elevationMeters:100,isLand:true,landMask:1,biome:'urban_coastal',colorR:.25,colorG:.5,colorB:.75,temperatureC:0,moisture:0,vegetationDensity:0,provenance:'procedural-detail'};
const pipe=new GeospatialPipeline();pipe.sampleTerrain=()=>sample;
const build=(face:number)=>buildTerrainTile({face,level:0,x:0,y:0},pipe,false);
// Independent measurement of the actual full backing allocations, not the formula.
function actual(tile:BuiltTerrainTile):number{
 const buffers=new Set<ArrayBufferLike>();
 for(const attr of [...Object.values(tile.geometry.attributes),tile.geometry.index]){
  assert.ok(attr&&'array' in attr);buffers.add(attr.array.buffer);
 }
 return Array.from(buffers).reduce((sum,b)=>sum+b.byteLength,0);
}
const storage=new TerrainBufferStorage(760,terrainBufferCapacity(6));assert.equal(storage.residentCapacity,6);
assert.throws(()=>new TerrainBufferStorage(760,terrainBufferCapacity(6)-1),/six roots/);
assert.throws(()=>new TerrainBufferStorage(NaN,terrainBufferCapacity(6)),/slot capacity/);
const roots=Array.from({length:6},(_,face)=>storage.build(()=>build(face)));
assert.ok(roots.every(r=>actual(r)===TERRAIN_TILE_BYTES));assert.equal(storage.stats().chargedBytes,roots.reduce((s,t)=>s+actual(t),0));
assert.throws(()=>storage.build(()=>{throw Error('injected builder failure');}),/injected builder failure/);
assert.equal(storage.stats().chargedBytes,6*TERRAIN_TILE_BYTES);
assert.throws(()=>storage.build(()=>roots[0]),/resident tile/);
assert.equal(storage.stats().chargedBytes,6*TERRAIN_TILE_BYTES);
// A mismatched final backing layout must be rejected and disposed before publication.
let disposed=0;assert.throws(()=>storage.build(()=>{const t=build(0);t.geometry.deleteAttribute('color');t.geometry.addEventListener('dispose',()=>disposed++);return t;}),/byte contract mismatch/);
assert.equal(disposed,1);assert.equal(storage.stats().chargedBytes,6*TERRAIN_TILE_BYTES);
const replacement=storage.build(()=>build(0));assert.equal(storage.stats().chargedBytes,7*TERRAIN_TILE_BYTES);
assert.equal(storage.stats().peakChargedBytes,7*TERRAIN_TILE_BYTES+TERRAIN_TILE_SCRATCH_BYTES);
storage.retire(roots[0]);for(const r of roots.slice(1))storage.retire(r);storage.retire(replacement);assert.equal(storage.stats().chargedBytes,0);
// Actual production quadtree with the count cap unchanged but low byte capacity.
const tree=new TerrainQuadtree(pipe,true,760,terrainBufferCapacity(6));
const camera=new PerspectiveCamera(60,1.6,.1,40_000_000),origin=new FloatingOrigin();
const ecef=geodeticToEcef(17.5,-88.2,1500);origin.setOrigin(ecef);camera.up.set(0,0,1);camera.lookAt(new Vector3(-ecef.x,-ecef.y,-ecef.z));camera.updateProjectionMatrix();
try{
 tree.updateStreaming(ecef,camera,origin,24);const s=tree.getStats();
 assert.equal(s.cachedTiles,6);assert.equal(s.activeTiles,6);assert.equal(s.terrainCoverageFailures,0);assert.ok(s.terrainAdmissionDenials>0);
 assert.equal(s.terrainBufferBytes,6*TERRAIN_TILE_BYTES);assert.equal(s.terrainBufferCapacityBytes,terrainBufferCapacity(6));
 assert.ok(s.terrainPeakBufferBytes<=s.terrainBufferCapacityBytes);
 tree.clearTileCache();assert.equal(tree.getStats().terrainBufferBytes,0);tree.updateStreaming(ecef,camera,origin,0);assert.equal(tree.getStats().terrainBufferBytes,6*TERRAIN_TILE_BYTES);
 console.log(JSON.stringify({status:'PASS',actualTileBytes:actual(replacement),scratchBytes:TERRAIN_TILE_SCRATCH_BYTES,rootOnlyCapacityBytes:s.terrainBufferCapacityBytes,rootOnlyResidentBytes:s.terrainBufferBytes,rootOnlyDeferred:s.terrainAdmissionDenials,stagePeakBytes:storage.stats().peakChargedBytes,flushRecovery:true,failureRollback:true}));
}finally{tree.dispose();assert.equal(tree.getStats().terrainBufferBytes,0);}
