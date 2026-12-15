/**
 * File: src/planet/architectureCollisionRecords.ts — L3 packet physical-record admission.
 * Owns adaptation from a structurally admitted architecture packet to the shared
 * collision record contract, not shape checking, mesh validation, index allocation,
 * hash/IO, terrain construction, or exact mesh/collision parity.
 * Depends on architectureAsset.ts (type) and collisionIndexAdmission.ts;
 * consumers architectureResultOwners.ts and architectureStore.ts.
 * Public hasValidArchitectureCollisionRecords; WGS84 degrees, signed ASL/SI metres.
 * Deterministic synchronous scan; preserves valid geometry and checksum bytes.
 * Invalid record containers or RangeError from physical validation reject the
 * whole packet. Unexpected implementation errors propagate; no data clipping.
 * Checks strips, barriers, building rings and faces, not door/sign/inspection
 * semantics, completeness, provenance, physical equivalence or index cell budgets.
 * Tests tests/architecture-collision-admission.ts; knowledge artifacts/r218-collision-record-audit.md.
 * Status: R218 uncommitted candidate; hosted integration not yet run.
 */
import type {ArchitecturePacket} from './architectureAsset.ts';
import {validateCollisionRecords} from './collisionIndexAdmission.ts';

// The structural gate checks arrays, not the individual records. Reject holes,
// nulls and non-record elements before typed field access in the shared validator.
function recordsPresent(records:readonly unknown[]):boolean{
 for(const record of records){
  if(record===null||typeof record!=='object'||Array.isArray(record))return false;
  const prototype=Object.getPrototypeOf(record);
  if(prototype!==Object.prototype&&prototype!==null)return false;
 }
 return true;
}

// The caller has already admitted the packet shape. No invented chunk bounds,
// disks or ownership data: architecture packets contain only these three kinds.
export function hasValidArchitectureCollisionRecords(packet:ArchitecturePacket):boolean{
 const {interiorStrips,interiorBarriers,colliders}=packet.records;
 if(!recordsPresent(interiorStrips)||!recordsPresent(interiorBarriers)||!recordsPresent(colliders))return false;
 try{
  validateCollisionRecords({strips:interiorStrips,disks:[],barriers:interiorBarriers,buildings:colliders});
 }catch(error){
  if(error instanceof RangeError)return false;
  throw error;
 }
 return true;
}
