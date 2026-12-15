/**
 * File: tests/architecture-packet-fixture.ts — synthetic native packet containers.
 * Owns test-only packet identity; no game world, real geometry or persistence.
 * Depends on src/planet/architectureAsset.ts (type only). Consumers:
 * architecture-result-owners.ts, architecture-stream-overlap.ts,
 * architecture-worker-lifecycle.ts, architecture-packet-shape.ts, architecture-cache-admission.ts, architecture-finite-admission.ts.
 * Public emptyArchitecturePacket; no units; fresh arrays per invocation.
 * Deterministic, no side effects, structurally valid but not physical evidence.
 * Tests/KB: architecture-packet-shape.ts, artifacts/r215-packet-shape-audit.md.
 * Status: R217 test fixture; CHANGELOG.md.
 */
import type {ArchitecturePacket} from '../src/planet/architectureAsset.ts';

// A completely empty packet is a legal structural result (e.g. all source
// footprints skipped); explicitly spell out the schema as an independent oracle.
export function emptyArchitecturePacket():ArchitecturePacket{
 return {meshes:{walls:null,roofs:null,windows:null,doorsTrim:null,accentPainted:null,
  concreteSteps:null,interiorFloors:null,interiorGlass:null},records:{entryDoors:[],
  interiorBarriers:[],interiorStrips:[],inspectRecords:[],nameSigns:[],colliders:[]}};
}
