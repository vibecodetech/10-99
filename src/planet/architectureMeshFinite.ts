/**
 * File: src/planet/architectureMeshFinite.ts — numeric mesh admission.
 * Owns finite Float32 vertex-attribute validation after structural admission;
 * not projection, physical record semantics, hashing, mesh creation or IO.
 * Depends on architectureAsset.ts (ArchitecturePacket type) and architecturePacketShape.ts.
 * Consumers architectureResultOwners.ts and architectureStore.ts.
 * Public hasFiniteArchitectureMesh; local metres, unit normals, UV/RGB.
 * Pure linear scan, no allocations proportional to vertices and no mutation.
 * Rejects NaN and infinities; does not prove geometry or collision accuracy.
 * Tests tests/architecture-finite-admission.ts; knowledge r217-release-audit.md,
 * CHANGELOG.md. Status: R217 candidate, hosted and gameplay validation separate.
 */
import type {ArchitecturePacket} from './architectureAsset.ts';
import {ARCHITECTURE_MESH_CHANNELS} from './architecturePacketShape.ts';

// The caller establishes the shape first. Read all numeric channels, including
// normals, UVs and optional color, without silently replacing invalid values.
export function hasFiniteArchitectureMesh(packet:ArchitecturePacket):boolean{
 for(const name of ARCHITECTURE_MESH_CHANNELS){
  const mesh=packet.meshes[name];
  if(mesh===null)continue;
  for(const attribute of [mesh.position,mesh.normal,mesh.uv,mesh.color]){
   if(attribute===undefined)continue;
   // Avoid iterator allocation per vertex and return on the first invalid value.
   for(let i=0;i<attribute.length;i++){
    if(!Number.isFinite(attribute[i]))return false;
   }
  }
 }
 return true;
}
