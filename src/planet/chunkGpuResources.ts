/**
 * File: src/planet/chunkGpuResources.ts — owned L3 candidate/resident cleanup.
 * Tracks returned per-chunk geometries before projection, releases instances,
 * sign atlases and debug geometry. Shared materials/foliage are never disposed.
 * Depends on three, buildingNameSigns.ts, chunkDebugOverlayBuilder.ts.
 * Consumers chunkGpuCandidate.ts, narcoChunk3dManager.ts; chunk-replacement-transaction.ts.
 * Public trackReturnedGeometries, releaseChunkResources, releaseChunkDebugOverlays. Resource identities, not coordinates.
 * Synchronous; collect cleanup errors and attempt every owned resource exactly once.
 * No L2 mutation, network, registry changes or GPU completion guarantee.
 * Builders own allocations until returned; arbitrary listener side effects not rollbackable.
 * R107 snapshots resource identities before any detach/disposal event so live
 * graph or array mutations cannot skip owned resources; no arbitrary callback rollback.
 * R87/R107 registers, unified-construction.md, CHANGELOG.md; implemented locally.
 */
import {BufferGeometry,InstancedMesh,type Group} from 'three';
import type {BuildingSignBatch} from './buildingNameSigns.ts';
import type {ChunkDebugOverlays} from './chunkDebugOverlayBuilder.ts';

/** All existing builders expose owned geometries as direct result fields. */
export function trackReturnedGeometries(result:object,owned:BufferGeometry[]):void{
 for(const value of Object.values(result))if(value instanceof BufferGeometry)owned.push(value);
}
/** Retirement is independent of same-ID registry ownership. */
export function releaseChunkResources(group:Group,geometries:readonly BufferGeometry[],signs:readonly BuildingSignBatch[],debug:ChunkDebugOverlays|null):void{
 // Capture the complete original ownership set before detach or disposal can
 // invoke listeners. Three.js traverse reads a mutable children array; disposing
 // inline can skip siblings or throw if a listener removes a child.
 const instances=new Set<InstancedMesh>();
 group.traverse(object=>{if(object instanceof InstancedMesh)instances.add(object);});
 const ownedGeometries=new Set([...geometries,...signs.map(sign=>sign.geometry),...(debug?.geometries??[])]);
 const ownedMaterials=new Set(signs.map(sign=>sign.material));
 const ownedTextures=new Set(signs.map(sign=>sign.texture));
 const failures:unknown[]=[];
 const run=(action:()=>void)=>{try{action();}catch(error){failures.push(error);}};
 group.visible=false;
 run(()=>group.removeFromParent());
 // Instances own their instance buffers, not shared base geometry/material.
 for(const instance of instances)run(()=>instance.dispose());
 for(const geo of ownedGeometries)run(()=>geo.dispose());
 for(const material of ownedMaterials)run(()=>material.dispose());
 for(const texture of ownedTextures)run(()=>texture.dispose());
 if(failures.length)throw new AggregateError(failures,'Chunk resource release failed');
}

/** Withdraw stale diagnostics independently of physical chunk/door ownership. */
export function releaseChunkDebugOverlays(debug:ChunkDebugOverlays):void{
 const failures:unknown[]=[];
 // Capture geometry identities before group removal can dispatch callbacks.
 const groups=[debug.collisionGroup,debug.topologyGroup,debug.waterwayGroup];
 const geometries=new Set(debug.geometries);
 for(const group of groups)group.visible=false;
 for(const group of groups)try{group.removeFromParent();}catch(error){failures.push(error);}
 for(const geo of geometries)try{geo.dispose();}catch(error){failures.push(error);}
 if(failures.length)throw new AggregateError(failures,'Chunk diagnostic release failed');
}
