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
 * R87 register, unified-construction.md, CHANGELOG.md; implemented locally.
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
 const failures:unknown[]=[];
 const run=(action:()=>void)=>{try{action();}catch(error){failures.push(error);}};
 group.visible=false;
 run(()=>group.removeFromParent());
 // InstancedMesh owns instance buffers even when its base geometry/material is shared.
 group.traverse(object=>{if(object instanceof InstancedMesh)run(()=>object.dispose());});
 for(const geo of new Set([...geometries,...(debug?.geometries??[])]))run(()=>geo.dispose());
 for(const sign of signs){run(()=>sign.material.dispose());run(()=>sign.texture.dispose());}
 if(failures.length)throw new AggregateError(failures,'Chunk resource release failed');
}

/** Withdraw stale diagnostics independently of physical chunk/door ownership. */
export function releaseChunkDebugOverlays(debug:ChunkDebugOverlays):void{
 const failures:unknown[]=[];
 const groups=[debug.collisionGroup,debug.topologyGroup,debug.waterwayGroup];
 for(const group of groups)group.visible=false;
 for(const group of groups)try{group.removeFromParent();}catch(error){failures.push(error);}
 for(const geo of new Set(debug.geometries))try{geo.dispose();}catch(error){failures.push(error);}
 if(failures.length)throw new AggregateError(failures,'Chunk diagnostic release failed');
}
