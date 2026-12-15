/**
 * File: tests/architecture-packet-shape.ts — L3 packet admission regression.
 * Owns synthetic positive/negative structured-clone fixtures; no real assets,
 * scene, GPU, worker, physical collision or persisted data.
 * Depends on node:assert/strict, src/planet/architectureResultOwners.ts and
 * tests/architecture-packet-fixture.ts; consumer tests/architecture-stream.ts.
 * Native local metre Float32 triangle layouts; deterministic and no side effects.
 * Negative malformed envelopes must reject the entire requested-owner batch.
 * KB artifacts/r215-packet-shape-audit.md; status R215 uncommitted scoped test.
 */
import assert from 'node:assert/strict';
import {matchesArchitectureOwners} from '../src/planet/architectureResultOwners.ts';
import {emptyArchitecturePacket} from './architecture-packet-fixture.ts';

let checks=0;
const expected=new Set(['a','b']);
// Verify batch-level admission with one known-good packet in the other owner.
function check(packet:unknown,valid:boolean){
 const input=new Map<string,unknown>([['a',emptyArchitecturePacket()],['b',packet]]);
 assert.equal(matchesArchitectureOwners(expected,input),valid);checks++;
}
const triangle=()=>({position:new Float32Array(9),normal:new Float32Array(9),uv:new Float32Array(6)});
const withMesh=(mesh:unknown)=>({...emptyArchitecturePacket(),meshes:{...emptyArchitecturePacket().meshes,walls:mesh}});
// Root-cause reproducer: R214 accepts arbitrary objects as packet values.
check({},false);
for(const value of [null,undefined,[],new Date(),42,'packet'])check(value,false);
check(emptyArchitecturePacket(),true);
check(structuredClone(emptyArchitecturePacket()),true);
check(withMesh(triangle()),true);
check(withMesh({...triangle(),color:new Float32Array(9)}),true);
const archive=emptyArchitecturePacket();
Object.setPrototypeOf(archive.meshes,null);
archive.meshes.walls=triangle();Object.setPrototypeOf(archive.meshes.walls,null);
check(archive,true);
// Every required mesh or physical-record channel is independently removed,
// replaced, or supplemented; exact admission must not rely on iteration order.
for(const key of Object.keys(emptyArchitecturePacket().meshes)){
 const packet=emptyArchitecturePacket();Reflect.deleteProperty(packet.meshes,key);check(packet,false);
 check({...emptyArchitecturePacket(),meshes:{...emptyArchitecturePacket().meshes,[key]:undefined}},false);
}
for(const key of Object.keys(emptyArchitecturePacket().records)){
 const packet=emptyArchitecturePacket();Reflect.deleteProperty(packet.records,key);check(packet,false);
 check({...emptyArchitecturePacket(),records:{...emptyArchitecturePacket().records,[key]:{}}},false);
}
check({...emptyArchitecturePacket(),extra:true},false);
check({...emptyArchitecturePacket(),meshes:{...emptyArchitecturePacket().meshes,extra:null}},false);
check({...emptyArchitecturePacket(),records:{...emptyArchitecturePacket().records,extra:[]}},false);
check({...emptyArchitecturePacket(),records:null},false);
check({...emptyArchitecturePacket(),meshes:[]},false);
for(const mesh of [[],{}, {...triangle(),extra:new Float32Array(9)},
 {...triangle(),position:new Float64Array(9)}, {...triangle(),position:new Float32Array(0)},
 {...triangle(),position:new Float32Array(8)}, {...triangle(),normal:new Float32Array(6)},
 {...triangle(),uv:new Float32Array(9)}, {...triangle(),color:new Float32Array(6)},
 {...triangle(),color:undefined}, {...triangle(),position:new Float32Array(18).subarray(0,9)},
 {...triangle(),normal:new Float32Array(new SharedArrayBuffer(36))}])check(withMesh(mesh),false);
const reversed=emptyArchitecturePacket();
check({...reversed,meshes:Object.fromEntries(Object.entries(reversed.meshes).reverse())},true);
// Missing or extra owners remain rejected even when every packet shape is valid.
assert.equal(matchesArchitectureOwners(expected,new Map([['a',emptyArchitecturePacket()]])),false);checks++;
assert.equal(matchesArchitectureOwners(expected,new Map([['a',emptyArchitecturePacket()],['c',emptyArchitecturePacket()]])),false);checks++;
assert.equal(matchesArchitectureOwners(expected,new Map([['b',emptyArchitecturePacket()],['a',emptyArchitecturePacket()]])),true);checks++;
console.log('ARCHITECTURE_PACKET_SHAPE_PASS',JSON.stringify({checks}));
