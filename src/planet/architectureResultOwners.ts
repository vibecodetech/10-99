/**
 * File: src/planet/architectureResultOwners.ts — L3 batch ownership admission.
 * Owns exact requested-owner coverage and structural packet admission, not
 * mesh decoding, packet hashing, scheduling, collision publication or IO.
 * R217 additionally rejects nonfinite mesh attributes before batch admission.
 * Depends on architectureAsset.ts (ArchitecturePacket type) and
 * architecturePacketShape.ts and architectureMeshFinite.ts; consumer architectureStream.ts.
 * Public matchesArchitectureOwners; chunk IDs, no physical units or IO.
 * Deterministic validation before any plan mutation; reject the whole batch
 * for missing, extra or structurally invalid packets. No geometry parity proof.
 * Tests: tests/architecture-result-owners.ts, tests/architecture-packet-shape.ts;
 * knowledge artifacts/r214-release-audit.md, artifacts/r215-packet-shape-audit.md.
 * Tests: tests/architecture-finite-admission.ts; knowledge r217-release-audit.md.
 * Status: R217 candidate; hosted and gameplay validation separate.
 */
import type {ArchitecturePacket} from './architectureAsset.ts';
import {hasArchitecturePacketShape} from './architecturePacketShape.ts';
import {hasFiniteArchitectureMesh} from './architectureMeshFinite.ts';

// Retained owners are excluded, so a response cannot overwrite their packets.
// Validate complete shape for each requested owner before any caller can merge.
export function matchesArchitectureOwners(expected:ReadonlySet<string>,packets:unknown):packets is Map<string,ArchitecturePacket>{
 if(!(packets instanceof Map)||packets.size!==expected.size)return false;
 for(const [id,packet] of packets){
  if(!expected.has(id)||!hasArchitecturePacketShape(packet)||!hasFiniteArchitectureMesh(packet))return false;
 }
 return true;
}
