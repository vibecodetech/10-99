/**
 * File: src/planet/architectureAsset.ts — native unprojected building packets.
 * Transfers geometry and matching physical records together. No scene ownership,
 * terrain decisions, IO or door pose storage. Depends on three,
 * architecturePacketShape.ts (shared mesh channels) and chunkBuildingBuilder.ts (type). Consumers architectureBake.ts, chunkGpuCandidate.ts,
 * architectureStore.ts and architecture.worker.ts. Public pack/unpack, packetBuffers.
 * Local metres, unit normals, UV and RGB. Preserves typed array bits. Each
 * decode owns fresh arrays because live geodetic projection mutates positions.
 * Invalid attribute layouts throw. Static building meshes only, no instances.
 * Implemented R210; R215 shares the transfer schema, no byte layout change.
 * tests/architecture-stream.ts, r211-release-audit.md, r215-packet-shape-audit.md, CHANGELOG.md.
 */
import {BufferGeometry,BufferAttribute} from 'three';
import type {ChunkBuildingGeometries} from './chunkBuildingBuilder.ts';

import {ARCHITECTURE_MESH_CHANNELS as channels} from './architecturePacketShape.ts';
type Channel=typeof channels[number];
type Attributes={position:Float32Array;normal:Float32Array;uv:Float32Array;color?:Float32Array};
export type ArchitecturePacket={
 meshes:Record<Channel,Attributes|null>;
 records:Omit<ChunkBuildingGeometries,Channel>;
};

// Extract exactly the attributes emitted by chunkGeometryUtils. Reject contract
// drift instead of dropping an index, material group or new vertex channel.
export function pack(result:ChunkBuildingGeometries):ArchitecturePacket{
 const meshes={} as ArchitecturePacket['meshes'];
 const records={...result};
 for(const name of channels){
  const geo=result[name];
  Reflect.deleteProperty(records,name);
  meshes[name]=null;
  if(!geo)continue;
  if(geo.index||geo.groups.length||Object.keys(geo.attributes).some(k=>!['position','normal','uv','color'].includes(k)))
   throw Error('Unsupported architecture mesh '+name);
  const array=(key:string,size:number)=>{
   const a=geo.getAttribute(key);
   if(!a||a.itemSize!==size||!(a.array instanceof Float32Array)||a.normalized)throw Error('Invalid '+name+' '+key);
   return a.array;
  };
  meshes[name]={position:array('position',3),normal:array('normal',3),uv:array('uv',2),
   ...(geo.hasAttribute('color')?{color:array('color',3)}:{})};
 }
 return {meshes,records};
}

// Canonical order for hashing and transfer. Metadata stays in the structured
// clone so missing optional fields and physical binary64 values survive.
export function packetBuffers(packet:ArchitecturePacket):ArrayBuffer[]{
 const result:ArrayBuffer[]=[];
 for(const name of channels){
  const mesh=packet.meshes[name];
  if(!mesh)continue;
  for(const array of [mesh.position,mesh.normal,mesh.uv,mesh.color]){
   if(array===undefined)continue;
   if(!(array instanceof Float32Array)||!(array.buffer instanceof ArrayBuffer)||
      array.byteOffset!==0||array.byteLength!==array.buffer.byteLength)throw Error('Invalid architecture buffer');
   result.push(array.buffer);
  }
 }
 return result;
}

// Rebuild a detached candidate. Its caller owns projection and disposal.
export function unpack(packet:ArchitecturePacket):ChunkBuildingGeometries{
 const result={...structuredClone(packet.records)} as ChunkBuildingGeometries;
 for(const name of channels){
  const mesh=packet.meshes[name];
  result[name]=null;
  if(!mesh)continue;
  const n=mesh.position.length;
  if(!n||n%9||mesh.normal.length!==n||mesh.uv.length!==n/3*2||(mesh.color&&mesh.color.length!==n))
   throw Error('Inconsistent architecture channels: '+name);
  const geo=new BufferGeometry();
  for(const [key,array] of Object.entries(mesh)){
   if(!(array instanceof Float32Array))throw Error('Invalid architecture data: '+key);
   geo.setAttribute(key,new BufferAttribute(array.slice(),key==='uv'?2:3));
  }
  geo.computeBoundingSphere();
  result[name]=geo;
 }
 return result;
}
