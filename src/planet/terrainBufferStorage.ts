/**
 * File: src/planet/terrainBufferStorage.ts — cube-sphere buffer budget and staging.
 * Purpose: enforce explicit owned typed-array capacity for the fixed tile layout.
 * Responsibilities: reserve final and temporary index extents before tile build,
 * validate actual retained backing buffers, release on failure and retirement.
 * Non-responsibilities: culling, geometry sampling, renderer/GPU allocations,
 * GC/JS heap, texture storage, cache selection or L2 mutation.
 * Layer L3; owns byte leases by tile identity. Depends on terrainTile.ts,
 * ../world/streaming/byteLeasePool.ts, three (type). Consumer terrainQuadtree.ts.
 * Public TerrainBufferStorage, TERRAIN_TILE_BYTES, TERRAIN_TILE_SCRATCH_BYTES,
 * terrainBufferCapacity, retainedTerrainBufferBytes. Units: bytes/counts.
 * Contracts: one synchronous staged tile at a time; charge all five Float32
 * attributes, full Uint32 index and temporary main-grid Uint32 index. Fixed layout
 * must match builder; a layout change requires updating this explicit contract.
 * Retained byte mismatch rejects publication. Morph attributes are unsupported. No arbitrary object overhead
 * or GPU/GC lifetime guarantee. Failure throws before publication; existing tiles
 * survive failed construction. Caller owns scene publication and retirement.
 * Tests tests/terrain-buffer-budget.ts, tests/terrain-cache-admission.ts.
 * Knowledge hierarchical-world-streaming.md, planetary-continuity.md; GOV-005; R98.
 * Status: candidate CPU buffer accounting only.
 */
import type {BufferGeometry} from 'three';
import {TILE_GRID_SEGMENTS,type BuiltTerrainTile} from './terrainTile.ts';
import {ByteLeasePool} from '../world/streaming/byteLeasePool.ts';
const n=TILE_GRID_SEGMENTS;
// Retained geometry owns five three-component Float32 arrays and one Uint32 index.
export const TERRAIN_TILE_BYTES=((n+1)**2+4*(n+1))*5*3*4+(n*n+4*n)*6*4;
export const TERRAIN_TILE_SCRATCH_BYTES=n*n*6*4;
const STAGING_BYTES=TERRAIN_TILE_BYTES+TERRAIN_TILE_SCRATCH_BYTES;
export function terrainBufferCapacity(slots:number):number{
 const capacity=slots*TERRAIN_TILE_BYTES+STAGING_BYTES;
 if(!Number.isSafeInteger(slots)||slots<6||!Number.isSafeInteger(capacity))throw new RangeError('Invalid terrain slot capacity');
 return capacity;
}
/** Count unique complete backing allocations, not attribute views or object estimates. */
export function retainedTerrainBufferBytes(geometry:BufferGeometry):number{
 if(Object.keys(geometry.morphAttributes).length)throw Error('Unsupported terrain morph buffers');
 const buffers=new Set<ArrayBufferLike>();
 for(const attribute of [...Object.values(geometry.attributes),geometry.index]){
  if(!attribute)continue;
  // Current builder uses only non-interleaved attributes. Fail closed on a new layout.
  if(!('array' in attribute)||!ArrayBuffer.isView(attribute.array))throw Error('Unsupported terrain buffer layout');
  buffers.add(attribute.array.buffer);
 }
 return [...buffers].reduce((total,buffer)=>total+buffer.byteLength,0);
}
export class TerrainBufferStorage {
 readonly residentCapacity:number;
 private readonly budget:ByteLeasePool;
 private readonly owned=new Map<BuiltTerrainTile,()=>void>();
 constructor(countLimit:number,totalBytes:number){
  terrainBufferCapacity(countLimit); // Validate even when constructed directly.
  this.budget=new ByteLeasePool(totalBytes);
  // Reserve one full detached replacement plus scratch even at a full resident cache.
  this.residentCapacity=Math.min(countLimit,Math.floor((totalBytes-STAGING_BYTES)/TERRAIN_TILE_BYTES));
  if(this.residentCapacity<6)throw new RangeError('Terrain byte capacity cannot retain six roots and staging');
 }
 build(builder:()=>BuiltTerrainTile):BuiltTerrainTile{
  const release=this.budget.tryReserve(TERRAIN_TILE_BYTES);
  if(!release)throw Error('Terrain tile byte admission exhausted');
  const releaseScratch=this.budget.tryReserve(TERRAIN_TILE_SCRATCH_BYTES);
  if(!releaseScratch){release();throw Error('Terrain scratch byte admission exhausted');}
  let tile:BuiltTerrainTile|undefined;
  try{
   // Reserve before any builder work; verify the real allocation before handoff.
   tile=builder();
   // A faulty builder must never transfer an already-owned tile a second time.
   if(this.owned.has(tile)){tile=undefined;throw Error('Terrain builder returned resident tile');}
   if(retainedTerrainBufferBytes(tile.geometry)!==TERRAIN_TILE_BYTES)throw Error('Terrain tile byte contract mismatch');
   this.owned.set(tile,release);return tile;
  }catch(error){
   // Failed detached geometry must not become resident or hold a logical lease.
   try{tile?.geometry.dispose();}finally{release();}
   throw error;
  }finally{releaseScratch();}
 }
 retire(tile:BuiltTerrainTile):void{
  const release=this.owned.get(tile);
  if(!release)throw Error('Retiring unowned terrain tile');
  this.owned.delete(tile);
  // The ownership boundary is logical retirement, not a claim of immediate GC.
  try{tile.geometry.dispose();}finally{release();}
 }
 stats(){return this.budget.stats();}
}
