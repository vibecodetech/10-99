/**
 * File: src/planet/architecturePacketShape.ts — L3 architecture transfer shape.
 * Owns structural admission of native mesh channels and record-array containers;
 * not coordinate validation, mesh decoding, hashing, collision parity or IO.
 * Depends on architectureAsset.ts (ArchitecturePacket type only). Consumers:
 * architectureResultOwners.ts; architectureStore.ts; architectureAsset.ts and
 * architectureMeshFinite.ts (shared mesh channel list).
 * Public ARCHITECTURE_MESH_CHANNELS, ARCHITECTURE_RECORD_CHANNELS, hasArchitecturePacketShape.
 * Local metre Float32 positions, unit normals, UV/RGB; record contents untouched.
 * Deterministic bounded channel checks; no buffer copying or vertex traversal.
 * Rejects missing/extra keys, invalid arrays and incompatible attribute lengths.
 * Does not prove finite coordinates, per-record correctness or source identity.
 * Tests: tests/architecture-packet-shape.ts; KB artifacts/r215-packet-shape-audit.md.
 * Status: R217 candidate; finite validation separate in architectureMeshFinite.ts.
 */
import type {ArchitecturePacket} from './architectureAsset.ts';

export const ARCHITECTURE_MESH_CHANNELS = [
 'walls','roofs','windows','doorsTrim','accentPainted','concreteSteps','interiorFloors','interiorGlass'
] as const;
export const ARCHITECTURE_RECORD_CHANNELS = [
 'entryDoors','interiorBarriers','interiorStrips','inspectRecords','nameSigns','colliders'
] as const;

// Structured clone delivers ordinary records; archive decoding can also use
// null-prototype objects. Neither arrays nor typed arrays are record containers.
function record(value:unknown):value is Record<string,unknown>{
 if(value===null||typeof value!=='object')return false;
 const prototype=Object.getPrototypeOf(value);
 return prototype===Object.prototype||prototype===null;
}

// Exact enumerable keys detect missing channels and unsupported schema drift.
function exactKeys(value:Record<string,unknown>,keys:readonly string[]):boolean{
 return Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
}

// The worker transfers entire, privately owned Float32 buffers. These checks
// are constant-time in vertex count, and mirror unpack's triangle layout.
function floatBuffer(value:unknown):value is Float32Array{
 return value instanceof Float32Array&&value.buffer instanceof ArrayBuffer&&
  value.byteOffset===0&&value.byteLength===value.buffer.byteLength;
}

function meshShape(value:unknown):boolean{
 // Empty channels are represented by null, never an absent or empty buffer.
 if(value===null)return true;
 if(!record(value))return false;
 const keys=Object.hasOwn(value,'color')?['position','normal','uv','color']:['position','normal','uv'];
 if(!exactKeys(value,keys))return false;
 const {position,normal,uv,color}=value;
 if(!floatBuffer(position)||!floatBuffer(normal)||!floatBuffer(uv))return false;
 const n=position.length;
 if(n===0||n%9!==0||normal.length!==n||uv.length!==n/3*2)return false;
 return !Object.hasOwn(value,'color')||(floatBuffer(color)&&color.length===n);
}

// Validate every required channel and record container before any packet map
// is changed. This is a shape gate, not semantic validation of physical data.
export function hasArchitecturePacketShape(value:unknown):value is ArchitecturePacket{
 if(!record(value)||!exactKeys(value,['meshes','records']))return false;
 const {meshes,records}=value;
 if(!record(meshes)||!exactKeys(meshes,ARCHITECTURE_MESH_CHANNELS)||
    !record(records)||!exactKeys(records,ARCHITECTURE_RECORD_CHANNELS))return false;
 return ARCHITECTURE_MESH_CHANNELS.every(key=>meshShape(meshes[key]))&&
  ARCHITECTURE_RECORD_CHANNELS.every(key=>Array.isArray(records[key]));
}
