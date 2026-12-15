/**
 * File: src/planet/architectureResultOwners.ts — L3 batch ownership admission.
 * Owns exact requested-owner coverage checks, not mesh decoding, packet hashing,
 * scheduling, collision publication, persistence or source positions.
 * Depends on architectureAsset.ts (ArchitecturePacket type); consumed by architectureStream.ts.
 * Public matchesArchitectureOwners; chunk IDs, no physical units or IO.
 * Deterministic validation before any plan mutation; reject missing, extra or
 * non-object packets. This is routing validation, not geometry integrity proof.
 * Tests: tests/architecture-result-owners.ts; knowledge r214-release-audit.md.
 * Status: R214 candidate; hosted and gameplay validation separate.
 */
import type {ArchitecturePacket} from './architectureAsset.ts';

// The trusted worker must return exactly one object per requested occupied owner.
// Retained owners are excluded, so a response cannot overwrite their packets.
export function matchesArchitectureOwners(expected:ReadonlySet<string>,packets:unknown):packets is Map<string,ArchitecturePacket>{
 if(!(packets instanceof Map)||packets.size!==expected.size)return false;
 for(const [id,packet] of packets){
  if(!expected.has(id)||packet===null||typeof packet!=='object')return false;
 }
 return true;
}
