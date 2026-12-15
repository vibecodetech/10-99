/**
 * File: src/planet/architectureResultOwners.ts — L3 batch ownership admission.
 * Owns exact requested-owner coverage and structural packet admission, not
 * mesh decoding, packet hashing, scheduling, collision publication or IO.
 * R217 rejects nonfinite mesh attributes; R218 checks collision records before admission.
 * Depends on architectureAsset.ts (ArchitecturePacket type) and
 * architecturePacketShape.ts, architectureMeshFinite.ts, architectureCollisionRecords.ts, architectureMetadataRecords.ts;
 * consumer architectureStream.ts.
 * Public matchesArchitectureOwners; chunk IDs, no physical units or IO.
 * Deterministic validation before any plan mutation; reject the whole batch
 * for missing, extra or structurally invalid packets. No geometry parity proof.
 * Tests: tests/architecture-result-owners.ts, tests/architecture-packet-shape.ts;
 * knowledge artifacts/r214-release-audit.md, artifacts/r215-packet-shape-audit.md.
 * Tests: tests/architecture-finite-admission.ts; knowledge r217-release-audit.md.
 * Tests: architecture-collision-admission.ts; knowledge r218-collision-record-audit.md.
 * R219 admits door, sign and inspection metadata through architectureMetadataRecords.ts;
 * tests/architecture-metadata-admission.ts, artifacts/r219-metadata-admission-audit.md.
 * R220 checks unique door pose IDs across incoming and retained packet owners.
 * Public hasUniqueArchitectureDoorOwners; tests/architecture-result-owners.ts,
 * artifacts/r220-release-audit.md. R220 hosted PASS.
 * R221 documents the additional runtime check in buildingDoorRuntime.ts.
 * See artifacts/r221-door-audit.md and CHANGELOG.md. Gameplay acceptance pending.
 */
import {hasValidArchitectureMetadataRecords} from './architectureMetadataRecords.ts';
import type {ArchitecturePacket} from './architectureAsset.ts';
import {hasArchitecturePacketShape} from './architecturePacketShape.ts';
import {hasFiniteArchitectureMesh} from './architectureMeshFinite.ts';
import {hasValidArchitectureCollisionRecords} from './architectureCollisionRecords.ts';

// Retained owners are excluded, so a response cannot overwrite their packets.
// Validate complete shape for each requested owner before any caller can merge.
export function matchesArchitectureOwners(expected:ReadonlySet<string>,packets:unknown):packets is Map<string,ArchitecturePacket>{
 if(!(packets instanceof Map)||packets.size!==expected.size)return false;
 for(const [id,packet] of packets){
  if(!expected.has(id)||!hasArchitecturePacketShape(packet)||!hasFiniteArchitectureMesh(packet)||!hasValidArchitectureCollisionRecords(packet)||!hasValidArchitectureMetadataRecords(packet))return false;
 }
 return true;
}

// Resident leaves require unique IDs even with chunk-scoped session storage.
// Check the entire proposed packet set before merging any incoming owner.
// The retained and incoming maps are disjoint by matchesArchitectureOwners
// and the stream's changed-mask selection. This gate does not certify IDs
// in missing packets. The manager validates final leaves after local reconstruction.
export function hasUniqueArchitectureDoorOwners(retained:ReadonlyMap<string,ArchitecturePacket>,incoming:ReadonlyMap<string,ArchitecturePacket>):boolean{
 const seen=new Set<string>();
 for(const packets of [retained,incoming]){
  for(const packet of packets.values()){
   for(const door of packet.records.entryDoors){
    if(seen.has(door.id))return false;
    seen.add(door.id);
   }
  }
 }
 return true;
}
