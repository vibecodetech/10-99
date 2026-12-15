/**
 * File: tests/architecture-worker-lifecycle.ts — L3 worker deadline/ownership regression.
 * Owns a deterministic clock, synthetic source and mock worker; no world data,
 * geometry, persistence or actual browser scheduling. Depends on node:assert/strict,
 * architectureStream.ts, architectureAsset.ts (type), worldRegistryTypes.ts (type).
 * Consumer tests/architecture-stream.ts. Units: WGS84 degrees, monotonic ms.
 * Tests the real stream state machine with mock delivery; structural packet
 * fixtures from architecture-packet-fixture.ts do not prove physical geometry. Restores globals and clears all worker timers.
 * R213 candidate; R215 fixture migration; knowledge r213-worker-lifecycle-audit.md,
 * r215-packet-shape-audit.md, r217-release-audit.md, CHANGELOG.md.
 * R217 additionally measures the post-validation deadline boundary.
 */
import assert from 'node:assert/strict';
import {ArchitectureStream} from '../src/planet/architectureStream.ts';
import {emptyArchitecturePacket} from './architecture-packet-fixture.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

const chunk:NarcoChunkData={id:'owner',row:0,col:0,
 bounds:{minLat:0,maxLat:.02,minLon:0,maxLon:.02},roads:[],pois:[],waterways:[],naturalAreas:[],
 buildings:[{id:'fixture',name:'Fixture',kind:'residential',height:6.4,center:[.005,.005],
 roofShape:'flat',heightEvidence:{source:'osm_levels_estimate',value:'2'},
 footprint:[[.005,.005],[.0051,.005],[.0051,.0051],[.005,.0051]]}]};
const source=[chunk];
// Only packet identity is observed; shape-valid but empty synthetic fixture.
const marker=emptyArchitecturePacket();
let now=100,constructorCost=0,postCost=0,replyReadCost=0,checks=0;
const workers:WorkerMock[]=[];
class WorkerMock{
 onmessage!:(e:unknown)=>void;
 onerror!:(e:{message:string})=>void;
 onmessageerror!:()=>void;
 terminated=false;
 posts=0;
 constructor(){workers.push(this);now+=constructorCost;}
 postMessage(){this.posts++;now+=postCost;}
 terminate(){this.terminated=true;}
 respond(){this.onmessage({data:{result:{packets:new Map([[chunk.id,marker]]),hits:1,writes:0,archives:0}}});}
}
const originalWorker=Object.getOwnPropertyDescriptor(globalThis,'Worker');
const originalPerformance=Object.getOwnPropertyDescriptor(globalThis,'performance');
const restore=(key:string,descriptor:PropertyDescriptor|undefined)=>{
 if(descriptor)Object.defineProperty(globalThis,key,descriptor);
 else Reflect.deleteProperty(globalThis,key);
};
const eq=(actual:unknown,expected:unknown)=>{assert.equal(actual,expected);checks++;};
const last=()=>workers.at(-1)!;
// Use the real timer implementation, but deliver a queued message before the
// timer task. Simulated monotonic time makes the blocked-main-thread race exact.
Object.defineProperty(globalThis,'Worker',{configurable:true,writable:true,value:WorkerMock});
Object.defineProperty(globalThis,'performance',{configurable:true,writable:true,value:{now:()=>{const current=now;now+=replyReadCost;return current;}}});
try{
 for(const elapsed of [0,34999,35000,35001,70000]){
  const stream=new ArchitectureStream();
  try{
   const pending=stream.prepare(source,1,.005,.005);
   const worker=last();now+=elapsed;worker.respond();await pending;
   eq(worker.terminated,true);
   const selected=stream.resolve(source,1,.005,.005,true);
   eq(selected.packets.get(chunk.id),elapsed<35000?marker:undefined);
   eq(selected.masks.get(chunk.id),'1');
   // A duplicate/late event may not mutate the already selected plan.
   worker.respond();eq(selected.packets.get(chunk.id),elapsed<35000?marker:undefined);
  }finally{stream.clear();}
 }
 // Constructor/snapshot admission uses the same absolute budget. No message is
 // posted if startup already consumed it; cloning delays cannot bypass it.
 for(const [startup,posting] of [[35000,0],[34999,1],[20000,14999]]){
  const stream=new ArchitectureStream();constructorCost=startup;postCost=posting;
  try{
   const pending=stream.prepare(source,1,.005,.005);
   const worker=last();eq(worker.posts,startup>=35000?0:1);
   worker.respond();await pending;
   eq(stream.resolve(source,1,.005,.005,true).packets.get(chunk.id),startup+posting<35000?marker:undefined);
   eq(worker.terminated,true);
  }finally{stream.clear();constructorCost=0;postCost=0;}
 }
 // Simulate time consumed during reply validation. A reply initially inside
 // budget is not admitted if validation itself crosses the absolute deadline.
 for(const [elapsed,cost,admitted] of [[34998,1,true],[34999,1,false],[34999,0,true]] as const){
  const stream=new ArchitectureStream();
  try{
   const pending=stream.prepare(source,1,.005,.005);const worker=last();
   now+=elapsed;replyReadCost=cost;worker.respond();replyReadCost=0;await pending;
   eq(stream.resolve(source,1,.005,.005,true).packets.get(chunk.id),admitted?marker:undefined);
   eq(worker.terminated,true);
  }finally{replyReadCost=0;stream.clear();}
 }
 // Superseding a destination with an already active plan must retire the old
 // ticket before its resolved cancellation promise can write a stale ready plan.
 const stream=new ArchitectureStream();
 try{
  const active=stream.resolve(source,1,0,0,true);
  const abandoned=stream.prepare(source,1,.005,.005);const worker=last();
  await stream.prepare(source,1,0,0);await abandoned;
  eq(worker.terminated,true);eq(Reflect.get(stream,'destination'),undefined);
  eq(Reflect.get(stream,'ready'),undefined);
  worker.respond();eq(stream.resolve(source,1,0,0,false),active);
  // A direct claim while destination warming is in flight must also retire it.
  const pending=stream.prepare(source,1,.005,.005);const pendingWorker=last();
  const claimed=stream.resolve(source,1,.005,.005,true);
  eq(pendingWorker.terminated,true);pendingWorker.respond();await pending;
  eq(Reflect.get(stream,'ready'),undefined);eq(claimed.packets.size,0);
  // Failure stays a local-build fallback, never a successful packet admission.
  const failed=stream.prepare(source,2,.005,.005);const failedWorker=last();
  failedWorker.onerror({message:'fixture failure'});await failed;
  eq(failedWorker.terminated,true);failedWorker.respond();
  eq(stream.resolve(source,2,.005,.005,true).packets.size,0);
  // Disposal retires a pending request and ignores queued completion.
  const disposed=stream.prepare(source,3,.005,.005);const disposedWorker=last();
  stream.clear();disposedWorker.respond();await disposed;
  eq(disposedWorker.terminated,true);eq(Reflect.get(stream,'ready'),undefined);
 }finally{stream.clear();}
}finally{restore('Worker',originalWorker);restore('performance',originalPerformance);}
console.log('ARCHITECTURE_WORKER_LIFECYCLE_PASS',JSON.stringify({checks}));
