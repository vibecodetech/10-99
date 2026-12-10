/**
 * File: src/planet/buildingDoorRuntime.ts — physical exterior/interior door state and residency.
 * Purpose: bind actual pose mesh and finite barrier to the same door state.
 * Responsibilities: chunk instance lifecycle, nearest eligible door, player sweep
 * guard, atomic collision replacement followed by visual pose switch.
 * Non-responsibilities: source plans, authentication/locks, other actors, animation,
 * full swept static-scene collision, persistent save/network state.
 * Layer L3; owns session-only changed door states and resident instances. Chunk
 * manager owns mesh geometry disposal and collision index; no L2 mutation.
 * Depends on three, buildingDoorGeometry.ts, buildingDoorBatch.ts, chunkGeodeticProjection.ts, types.ts.
 * Consumer narcoChunk3dManager.ts; tests/building-openings.ts.
 * Public register, prepare, installPrepared, preparedBarriers, barriers, interact, unregister, clear.
 * R87: detached preparation preserves old door instances during neighborhood staging. Metres/WGS84 ASL.
 * Deterministic pose transition; no network. Only visible resident chunks eligible.
 * Exterior and per-floor partition leaves initially open to preserve established access. Changed state survives GPU
 * eviction within the same session, not app restart. No claim of surveyed style.
 * Batched rendering keeps one geometry per nonempty resident chunk; physical state unchanged.
 * Knowledge gameplay.md, world-reconstruction.md; CHANGELOG.md v0.1.18-alpha.
 * Status experimental; CI/browser and owner acceptance pending.
 */
import * as THREE from 'three';
import type {GeodeticCoord} from '../types.ts';
import {doorBarrier,doorInteractionDistance,doorSweepClear,type DoorDefinition} from './buildingDoorGeometry.ts';
import type {BarrierSegmentCollider} from './worldCollisionSystem.ts';
import type {ChunkGeodeticProjection} from './chunkGeodeticProjection.ts';

import {BuildingDoorBatch} from './buildingDoorBatch.ts';

type Instance={definition:DoorDefinition;open:boolean;index:number};
export type PreparedDoorChunk={group:THREE.Group;doors:Instance[];base:readonly BarrierSegmentCollider[];batch:BuildingDoorBatch};

export class BuildingDoorRuntime{
 private readonly resident=new Map<string,PreparedDoorChunk>();
 private readonly changed=new Map<string,boolean>();

 /** One current-pose batch is projected and disposed by the chunk owner. */
 register(id:string,group:THREE.Group,definitions:readonly DoorDefinition[],
  base:readonly BarrierSegmentCollider[],projection:ChunkGeodeticProjection,
  material:THREE.Material,geometries:THREE.BufferGeometry[]):void{
  if(this.resident.has(id))throw Error('Duplicate door chunk '+id);
  this.installPrepared(id,this.prepare(id,group,definitions,base,projection,material,geometries));
 }
 /** Build detached poses without modifying the current resident map. */
 prepare(id:string,group:THREE.Group,definitions:readonly DoorDefinition[],base:readonly BarrierSegmentCollider[],projection:ChunkGeodeticProjection,material:THREE.Material,geometries:THREE.BufferGeometry[]):PreparedDoorChunk{
  const doors=definitions.map((definition,index)=>({definition,index,open:this.changed.get(definition.id)??true}));
  const batch=new BuildingDoorBatch(doors,projection);
  if(batch.geometry){
   geometries.push(batch.geometry);
   const mesh=new THREE.Mesh(batch.geometry,material);
   mesh.name='physical-doors:'+id;mesh.receiveShadow=true;
   group.add(mesh);
  }
  return {group,doors,base,batch};
 }
 /** Publish a previously prepared chunk after its physical index is ready. */
 installPrepared(id:string,chunk:PreparedDoorChunk):void{this.resident.set(id,chunk);}
 preparedBarriers(chunk:PreparedDoorChunk):BarrierSegmentCollider[]{
  return [...chunk.base,...chunk.doors.map(d=>doorBarrier(d.definition,d.open))];
 }
 barriers(id:string):BarrierSegmentCollider[]{
  const chunk=this.resident.get(id);
  if(!chunk)throw Error('Unregistered door chunk '+id);
  return this.preparedBarriers(chunk);
 }
 unregister(id:string):void{this.resident.delete(id);}
 clear():void{this.resident.clear();this.changed.clear();}

 /** Replace physical registry before switching the visible pose, on the same
  * synchronous input event. No direct player teleport or state injection. */
 interact(player:GeodeticCoord,replace:(id:string,barriers:BarrierSegmentCollider[])=>void):string{
  let best:{id:string;door:Instance}|undefined,distance=3.0;
  for(const [id,chunk] of this.resident){
   if(!chunk.group.visible)continue;
   for(const door of chunk.doors){
    const d=doorInteractionDistance(door.definition,player);
    if(d<distance){distance=d;best={id,door};}
   }
  }
  if(!best)return 'No physical door within reach.';
  const {id,door}=best;
  if(!doorSweepClear(door.definition,player))return 'Step clear of the door swing.';
  const chunk=this.resident.get(id)!;
  const next=!door.open;
  // The caller rebuilds one active chunk index. All other barriers stay identical.
  const barriers=[...chunk.base,...chunk.doors.map(d=>doorBarrier(d.definition,d===door?next:d.open))];
  const applyPose=chunk.batch.stage(door.index,door.definition,next);
  replace(id,barriers);
  applyPose();door.open=next;
  if(next)this.changed.delete(door.definition.id);else this.changed.set(door.definition.id,false);
  return next?'Door opened.':'Door closed.';
 }
}
