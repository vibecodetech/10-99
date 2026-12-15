/**
 * File: tests/architecture-cache-admission.ts — persistent packet admission.
 * Owns synthetic cache records; no real IndexedDB, mesh, GPU, source assets or IO.
 * Depends on node:assert/strict, node:crypto, architectureStore.ts,
 * architectureAsset.ts (type), architecture-packet-fixture.ts.
 * Consumer tests/architecture-stream.ts. Local metre Float32 attributes and bytes.
 * Independent legacy digest oracle verifies no valid archive identity changes.
 * Invalid structure must reject even with a matching legacy digest. No mutation
 * of fixture data by admission. KB r216-cache-admission-audit.md; R216 candidate.
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {checkedPacket,packetChecksum} from '../src/planet/architectureStore.ts';
import type {ArchitecturePacket} from '../src/planet/architectureAsset.ts';
import {emptyArchitecturePacket} from './architecture-packet-fixture.ts';

const key='cache-test';let checks=0;
const hash=(bytes:Uint8Array|string)=>createHash('sha256').update(bytes).digest('hex');
// Reconstruct the historical byte ordering independently of packetBuffers and
// the structural gate. This also creates internally consistent corrupt fixtures.
function legacyChecksum(packet:ArchitecturePacket):string{
 const bytes:string[]=[];
 for(const channel of ['walls','roofs','windows','doorsTrim','accentPainted','concreteSteps','interiorFloors','interiorGlass'] as const){
  const mesh=packet.meshes[channel];if(!mesh)continue;
  for(const array of [mesh.position,mesh.normal,mesh.uv,mesh.color]){
   if(array!==undefined)bytes.push(hash(new Uint8Array(array.buffer,array.byteOffset,array.byteLength)));
  }
 }
 const layout=Object.entries(packet.meshes).map(([name,mesh])=>[name,mesh?Object.keys(mesh):null]);
 return hash(JSON.stringify([key,layout,packet.records,bytes]));
}
function triangle(){return {position:new Float32Array([1,2,3,4,5,6,7,8,9]),normal:new Float32Array(9),uv:new Float32Array(6)};}
function valid(){const p=emptyArchitecturePacket();p.meshes.walls=triangle();return p;}
// Valid historical packet identities are retained across ordinary and null-prototype containers.
for(const packet of [emptyArchitecturePacket(),valid(),structuredClone(valid()),Object.assign(valid(),{meshes:Object.assign(Object.create(null),valid().meshes)})]){
 const checksum=legacyChecksum(packet);
 assert.equal(await packetChecksum(key,packet),checksum);checks++;
 assert.equal(await checkedPacket(key,{key,checksum,packet}),packet);checks++;
 await assert.rejects(checkedPacket('wrong-key',{key,checksum,packet}));checks++;
 await assert.rejects(checkedPacket(key,{key,checksum:'0'.repeat(64),packet}));checks++;
}
// A checksum can match malformed data because it authenticates bytes, not schema.
const malformed:ArchitecturePacket[]=[];
for(const channel of Object.keys(valid().meshes)){
 const p=valid();Reflect.deleteProperty(p.meshes,channel);malformed.push(p);
}
for(const channel of Object.keys(valid().records)){
 const p=valid();Reflect.deleteProperty(p.records,channel);malformed.push(p);
 const q=valid();Reflect.set(q.records,channel,{});malformed.push(q);
}
for(const [name,value] of [['normal',new Float32Array(3)],['uv',new Float32Array(9)],['color',new Float32Array(3)],['position',new Float32Array(0)]] as const){
 const p=valid();Reflect.set(p.meshes.walls!,name,value);malformed.push(p);
}
const extra=valid();Reflect.set(extra.meshes,'unknown',null);malformed.push(extra);
const extraRecord=valid();Reflect.set(extraRecord.records,'unknown',[]);malformed.push(extraRecord);
for(const packet of malformed){
 const checksum=legacyChecksum(packet);
 await assert.rejects(checkedPacket(key,{key,checksum,packet}),/Invalid architecture packet shape/);checks++;
 await assert.rejects(packetChecksum(key,packet),/Invalid architecture packet shape/);checks++;
}
// Existing byte-integrity rejection is still effective for valid layouts.
const packet=valid(),checksum=await packetChecksum(key,packet);
packet.meshes.walls!.position[0]+=1;
await assert.rejects(checkedPacket(key,{key,checksum,packet}));checks++;
console.log('ARCHITECTURE_CACHE_ADMISSION_PASS',JSON.stringify({checks,malformed:malformed.length}));
