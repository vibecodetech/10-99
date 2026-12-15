/**
 * File: tests/architecture-result-owners.ts — worker batch owner admission.
 * Owns synthetic source fixtures and structural packet identities only; no geometry,
 * GPU, IO or permanent state. Depends on architectureStream.ts,
 * architecture-packet-fixture.ts, worldRegistryTypes.ts (type), node:assert/strict.
 * Consumer architecture-stream.ts.
 * WGS84 degrees, deterministic mock replies, restores Worker and releases timers.
 * Tests atomic admission for full destinations and incremental movement; invalid
 * batches must fall back without replacing retained owner packets.
 * R220 cross-owner door pose identity tests, including retained owners.
 * Knowledge r220-release-audit.md. Status R220 scoped CPU regression; knowledge r214-release-audit.md,
 * r215-packet-shape-audit.md, CHANGELOG.md.
 */
import assert from 'node:assert/strict';
import {ArchitectureStream} from '../src/planet/architectureStream.ts';
import {emptyArchitecturePacket} from './architecture-packet-fixture.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

// A changed detail mask and an unchanged owner share one source neighborhood.
function fixture(id:string,lon:number,occupied=true):NarcoChunkData{
 return {id,row:0,col:0,bounds:{minLat:-.01,maxLat:.01,minLon:-.01,maxLon:.01},
  roads:[],pois:[],waterways:[],naturalAreas:[],buildings:occupied?[{id,name:id,kind:'residential',height:6.4,
   center:[0,lon],roofShape:'flat',footprint:[[0,lon],[.0001,lon],[.0001,lon+.00001],[0,lon+.00001]]}]:[]};
}
const a=fixture('changed',.004),b=fixture('retained',0),empty=fixture('empty',0,false),source=[a,b,empty];
// Shape-valid markers test identity and routing, never actual mesh decoding.
const pa=emptyArchitecturePacket(),pb=emptyArchitecturePacket(),nextA=emptyArchitecturePacket(),wrong=emptyArchitecturePacket();
const workers:WorkerMock[]=[];
class WorkerMock{
 terminated=false;
 job?:{masks:Map<string,string>};
 onmessage!:(event:unknown)=>void;
 constructor(){workers.push(this);}
 postMessage(job:{masks:Map<string,string>}){this.job=job;}
 terminate(){this.terminated=true;}
 respond(packets:unknown){this.onmessage({data:{result:{packets,hits:0,writes:0,archives:0}}});}
}
const previous=Object.getOwnPropertyDescriptor(globalThis,'Worker');
Object.defineProperty(globalThis,'Worker',{configurable:true,writable:true,value:WorkerMock});
const last=()=>workers.at(-1)!;
let checks=0;
const eq=(actual:unknown,expected:unknown)=>{assert.equal(actual,expected);checks++;};
try{
 // A complete batch may arrive in arbitrary owner order; omitted, extra,
 // wrong and null entries must never partly populate a destination plan.
 const batches:[unknown,boolean][]=[
  [new Map([[b.id,pb],[a.id,pa]]),true],
  [new Map([[a.id,pa]]),false],
  [new Map([[a.id,pa],[b.id,pb],[empty.id,wrong]]),false],
  [new Map([[a.id,pa],['alien',wrong]]),false],
  [new Map([[a.id,pa],[b.id,null]]),false],
  [new Map([[a.id,pa],[b.id,undefined]]),false],
  [new Map<string,unknown>([[a.id,pa],[b.id,42]]),false],
  // Correct owner IDs with malformed packet shape must also reject the whole batch.
  [new Map<string,unknown>([[a.id,pa],[b.id,{}]]),false],
  [new Map(),false],[{},false]
 ];
 for(const [packets,valid] of batches){
  const stream=new ArchitectureStream();
  try{
   const pending=stream.prepare(source,1,0,0);const worker=last();
   worker.respond(packets);await pending;
   const plan=stream.resolve(source,1,0,0,true);
   eq(worker.terminated,true);eq(plan.packets.size,valid?2:0);
   eq(plan.packets.get(a.id),valid?pa:undefined);eq(plan.packets.get(b.id),valid?pb:undefined);
   eq(plan.masks.get(empty.id),'');
  }finally{stream.clear();}
 }
 // An incremental batch must contain only changed, occupied owners. In
 // particular, it may not overwrite an already retained packet with a stale one.
 for(const mode of ['wrong-owner','malformed','valid'] as const){
  const valid=mode==='valid';
  const stream=new ArchitectureStream();
  try{
   const initial=stream.prepare(source,1,0,0);last().respond(new Map([[a.id,pa],[b.id,pb]]));await initial;
   const plan=stream.resolve(source,1,0,0,true);
   eq(plan.masks.get(a.id),'0');eq(plan.masks.get(b.id),'1');eq(plan.packets.get(b.id),pb);
   eq(stream.resolve(source,1,0,.002,false),plan);
   const worker=last();eq(worker.job?.masks.size,1);eq(worker.job?.masks.get(a.id),'1');
   // The malformed case has exactly the correct owner; shape alone rejects it.
   worker.respond(valid?new Map([[a.id,nextA]]):mode==='malformed'?new Map([[a.id,{}]]):new Map([[a.id,nextA],[b.id,wrong]]));await Promise.resolve();
   const selected=stream.resolve(source,1,0,.002,false);
   eq(selected.masks.get(a.id),'1');eq(selected.packets.get(b.id),pb);
   eq(selected.packets.get(a.id),valid?nextA:undefined);eq(worker.terminated,true);
  }finally{stream.clear();}
 }
 // Door state is keyed globally by definition ID, not by chunk. Reject a
 // duplicate across fresh owners or a retained owner before publishing any reply.
 const withDoor=(id:string)=>{
  const packet=emptyArchitecturePacket();
  packet.records.entryDoors.push({id,name:'',hinge:{e:0,s:0},ux:1,uz:0,width:1,height:2,floorY:0,lat:0,lon:0,my:111000,mx:111000});
  return packet;
 };
 for(const duplicate of [true,false]){
  const stream=new ArchitectureStream();
  try{
   const left=withDoor('door-a'),right=withDoor(duplicate?'door-a':'door-b');
   const pending=stream.prepare(source,1,0,0);const worker=last();
   worker.respond(new Map([[a.id,left],[b.id,right]]));await pending;
   const selected=stream.resolve(source,1,0,0,true);
   eq(selected.packets.size,duplicate?0:2);eq(worker.terminated,true);
   eq(selected.packets.get(a.id),duplicate?undefined:left);
   eq(selected.packets.get(b.id),duplicate?undefined:right);
  }finally{stream.clear();}
 }
 for(const duplicate of [true,false]){
  const stream=new ArchitectureStream();
  try{
   const left=withDoor('door-a'),right=withDoor('door-b');
   const pending=stream.prepare(source,1,0,0);last().respond(new Map([[a.id,left],[b.id,right]]));await pending;
   const plan=stream.resolve(source,1,0,0,true);
   eq(plan.packets.get(b.id),right);
   eq(stream.resolve(source,1,0,.002,false),plan);
   const worker=last(),replacement=withDoor(duplicate?'door-b':'door-a');
   eq(worker.job?.masks.size,1);worker.respond(new Map([[a.id,replacement]]));await Promise.resolve();
   const selected=stream.resolve(source,1,0,.002,false);
   eq(selected.packets.get(b.id),right);
   eq(selected.packets.get(a.id),duplicate?undefined:replacement);eq(worker.terminated,true);
  }finally{stream.clear();}
 }
}finally{if(previous)Object.defineProperty(globalThis,'Worker',previous);else Reflect.deleteProperty(globalThis,'Worker');}
console.log('ARCHITECTURE_RESULT_OWNERS_PASS',JSON.stringify({checks}));
