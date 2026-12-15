/**
 * File: tests/architecture-finite-admission.ts — global numeric packet admission.
 * Owns synthetic Float32 attributes and mock batch/cache admission; no scene,
 * GPU, actual worker, IndexedDB or geographical evidence. Depends on node:assert/strict,
 * architectureResultOwners.ts, architectureStore.ts, architecture-packet-fixture.ts.
 * Consumer architecture-stream.ts. Local metres, unit normals, UV/RGB; deterministic.
 * Nonfinite values must reject entire owner batch and persistent checksum generation;
 * finite values preserve historical checksums. See r217-release-audit.md, CHANGELOG.md.
 * Status: R217 scoped regression; physical parity not asserted.
 */
import assert from 'node:assert/strict';
import {matchesArchitectureOwners} from '../src/planet/architectureResultOwners.ts';
import {packetChecksum,checkedPacket} from '../src/planet/architectureStore.ts';
import {emptyArchitecturePacket} from './architecture-packet-fixture.ts';

// A complete triangle with optional color exercises every numeric channel.
function fixture(){
 const packet=emptyArchitecturePacket();
 const mesh={position:new Float32Array(9),normal:new Float32Array(9),
  uv:new Float32Array(6),color:new Float32Array(9)};
 packet.meshes.walls=mesh;
 return {packet,mesh};
}
const expected=new Set(['good','bad']);
const good=fixture().packet;
let checks=0;
// Place each invalid value at the end of its attribute so scanning only the
// first coordinate or only positions cannot accidentally pass these fixtures.
for(const attribute of ['position','normal','uv','color'] as const){
 for(const value of [NaN,Infinity,-Infinity]){
  const {packet,mesh}=fixture();
  mesh[attribute][mesh[attribute].length-1]=value;
  assert.equal(matchesArchitectureOwners(expected,new Map([['good',good],['bad',packet]])),false);checks++;
  await assert.rejects(packetChecksum('finite',packet),/Nonfinite architecture mesh/);checks++;
 }
}
// Finite negative values and signed zero remain admissible; no clamping or
// coordinate mutation is allowed. The test does not claim physical validity.
const {packet,mesh}=fixture();
mesh.position.set([-1,-0,1,2,3,4,5,6,7]);
mesh.uv[5]=-2;
assert.equal(matchesArchitectureOwners(expected,new Map([['bad',packet],['good',good]])),true);checks++;
const checksum=await packetChecksum('finite',packet);
assert.equal(await checkedPacket('finite',{key:'finite',checksum,packet}),packet);checks++;
assert.equal(Object.is(mesh.position[1],-0),true);checks++;
console.log('ARCHITECTURE_FINITE_ADMISSION_PASS',JSON.stringify({checks}));
