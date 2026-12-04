/**
 * File: src/planet/buildingDoorBatch.ts — resident door rendering batch.
 * L3 rendering; owns one projected buffer per nonempty chunk, not door state
 * or collision. Depends on three, buildingDoorGeometry.ts, chunkGeometryUtils.ts,
 * chunkGeodeticProjection.ts. Consumer buildingDoorRuntime.ts; tests/building-openings.ts.
 * Public BuildingDoorBatch, DoorRange; metres east/up/south projected into chunk ENU.
 * Deterministic, no IO. Each leaf and its handles occupy a stable nonindexed
 * vertex range; changing one pose leaves all other vertices untouched.
 * GPU owner disposes batch on eviction; R87 releases failed constructor geometry. Pose staging verifies attributes before
 * physical registry replacement; changed temporary geometry is always disposed.
 * One draw call per nonempty chunk (material pass), not one per leaf. Bounds
 * recomputed on toggle; no animation or visibility-culling subdivisions.
 * Knowledge core-dependencies.md, operations.md; CHANGELOG.md v0.1.18-alpha.
 * Status experimental, exact-build performance/owner acceptance pending.
 */
import * as T from 'three';
import {emitDoorGeometry,doorMesh,type DoorDefinition} from './buildingDoorGeometry.ts';
import {createPosNormUvColBuf,toColoredBufferGeometry} from './chunkGeometryUtils.ts';
import type {ChunkGeodeticProjection} from './chunkGeodeticProjection.ts';

export type DoorRange={start:number;count:number};
const ATTRIBUTES=['position','normal','uv','color'] as const;

export class BuildingDoorBatch{
 readonly geometry:T.BufferGeometry|null;
 readonly ranges:readonly DoorRange[];
 constructor(poses:readonly {definition:DoorDefinition;open:boolean}[],
  private readonly projection:ChunkGeodeticProjection){
  const buffer=createPosNormUvColBuf(),ranges:DoorRange[]=[];
  // Construct only the currently selected pose. Project once for the batch.
  for(const pose of poses){
   const start=buffer.pos.length/3;
   emitDoorGeometry(buffer,pose.definition,pose.open);
   ranges.push({start,count:buffer.pos.length/3-start});
  }
  this.ranges=ranges;
  this.geometry=toColoredBufferGeometry(buffer);
  if(this.geometry){
   try{
   projection.geometry(this.geometry);
   for(const name of ATTRIBUTES){
    const attr=this.geometry.getAttribute(name);
    if(!(attr instanceof T.BufferAttribute))throw Error('Invalid door batch attribute '+name);
    attr.setUsage(T.DynamicDrawUsage);
   }
   }catch(error){this.geometry.dispose();throw error;}
  }
 }

 /** Prepare and verify the patch before changing collision. Returned closure
  * only copies validated typed-array ranges and updates render bounds. */
 stage(index:number,definition:DoorDefinition,open:boolean):()=>void{
  const target=this.geometry,range=this.ranges[index];
  if(!target||!range)throw Error('Missing physical door batch range');
  const pose=doorMesh(definition,open);
  try{
   this.projection.geometry(pose);
   const writes=ATTRIBUTES.map(name=>{
    const dst=target.getAttribute(name),src=pose.getAttribute(name);
    if(!(dst instanceof T.BufferAttribute)||!(src instanceof T.BufferAttribute)||
      !(dst.array instanceof Float32Array)||!(src.array instanceof Float32Array)||
      src.itemSize!==dst.itemSize||src.count!==range.count||range.start+range.count>dst.count)
     throw Error('Door batch attribute mismatch: '+name);
    // Reject nonfinite encoded poses before collision replacement.
    for(const value of src.array)if(!Number.isFinite(value))throw Error("Nonfinite door pose "+name);
    const offset=range.start*dst.itemSize;
    return {dst,offset,data:src.array.slice()};
   });
   return ()=>{
    for(const {dst,offset,data} of writes){
     (dst.array as Float32Array).set(data,offset);
     dst.addUpdateRange(offset,data.length);dst.needsUpdate=true;
    }
    target.computeBoundingBox();target.computeBoundingSphere();
   };
  }finally{pose.dispose();}
 }
}
