/**
 * File: tests/architecture-stream-overlap.ts — global angular overlap regressions.
 * Owns synthetic seam fixtures and deterministic angular oracle, not world assets.
 * Depends on node:assert/strict, src/planet/architectureStream.ts,
 * architectureDemandOverlap.ts, and src/world/worldRegistryTypes.ts.
 * Consumer tests/architecture-stream.ts (geometry runner). WGS84 degrees.
 * Mock worker tests retention, reversal, late messages, completion and fallback.
 * No GPU, network, actual worker construction or browser persistence validation.
 * R212 candidate; R215 shape-valid fixtures from architecture-packet-fixture.ts.
 * Knowledge r212-stream-overlap-audit.md, r215-packet-shape-audit.md; CHANGELOG.md.
 */
import assert from 'node:assert/strict';
import {ArchitectureStream} from '../src/planet/architectureStream.ts';
import {emptyArchitecturePacket} from './architecture-packet-fixture.ts';
import {exceedsArchitectureOverlap} from '../src/planet/architectureDemandOverlap.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

// Independent longitude-image oracle includes both representations of the seam.
const controls=[
 [0,179.998,0,-179.9999,false],[0,-179.998,0,179.9999,false],
 [0,180,0,-180,false],[0,-180,0,180,false],
 [0,179.998,0,-179.999,true],[0,-179.998,0,179.999,true],
 [0,179.998,.003,-179.9999,true],[0,0,0,.0024,false],
 [0,0,0,.002401,true],[0,0,.002401,0,true]
] as const;
let legacyMismatches=0;
for(const [a,b,lat,lon,expected] of controls){
 if((Math.abs(a-lat)>.0024||Math.abs(b-lon)>.0024)!==expected)legacyMismatches++;
 assert.equal(exceedsArchitectureOverlap({lat:a,lon:b},lat,lon),expected);
}
let state=12;
const rand=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
for(let i=0;i<100000;i++){
 const side=i%2===0?1:-1;
 const cell={lat:rand()*180-90,lon:side*(180-rand()*.006)};
 const lat=Math.max(-90,Math.min(90,cell.lat+(rand()-.5)*.007));
 const lon=-side*(180-rand()*.006);
 const min=Math.min(...[-360,0,360].map(k=>Math.abs(cell.lon-(lon+k))));
 assert.equal(exceedsArchitectureOverlap(cell,lat,lon),Math.abs(cell.lat-lat)>.0024||min>.0024);
 // The nonseam guard must remain byte-for-byte equivalent in its decisions.
 const ordinary={lat:cell.lat,lon:rand()*350-175};
 const dest=ordinary.lon+(rand()-.5)*.01;
 assert.equal(exceedsArchitectureOverlap(ordinary,lat,dest),Math.abs(ordinary.lat-lat)>.0024||Math.abs(ordinary.lon-dest)>.0024);
}

// One building just outside the old demand mask and inside the next mask.
function fixture(side:number):NarcoChunkData{
 const lon=-side*179.9985;
 return {id:'seam',row:0,col:0,bounds:{minLat:-.001,maxLat:.001,minLon:lon-.001,maxLon:lon+.001},
  roads:[],pois:[],waterways:[],naturalAreas:[],buildings:[{id:'test',name:'Fixture',kind:'residential',height:6.4,
   center:[0,lon],roofShape:'flat',heightEvidence:{source:'osm_levels_estimate',value:'2'},
   footprint:[[0,lon],[.0001,lon],[.0001,lon+.00001],[0,lon+.00001]]}]};
}
const workers:WorkerMock[]=[];
class WorkerMock{
 terminated=false;
 job?:{masks:Map<string,string>};
 onmessage!:(event:unknown)=>void;
 constructor(){workers.push(this);}
 postMessage(job:{masks:Map<string,string>}){this.job=job;}
 terminate(){this.terminated=true;}
 // Return shape-valid fixtures for exactly the requested occupied owners;
 // the test observes scheduler state and does not decode geometry.
 respond(){this.onmessage({data:{result:{packets:new Map([...this.job!.masks.keys()].map(id=>[id,emptyArchitecturePacket()])),hits:0,writes:0,archives:0}}});}
}
const previous=Reflect.get(globalThis,'Worker');
Reflect.set(globalThis,'Worker',WorkerMock);
let checks=0;
try{
 for(const side of [1,-1]){
  const chunk=fixture(side),source=[chunk];
  const stream=new ArchitectureStream();
  try{
   const old=stream.resolve(source,1,0,side*179.998,true);
   assert.equal(old.masks.get(chunk.id),'0');checks++;
   // Within overlap, the old plan remains active until the worker completes.
   assert.equal(stream.resolve(source,1,0,-side*179.9999,false),old);checks++;
   const worker=workers.at(-1)!;
   assert.equal(worker.terminated,false);checks++;
   assert.equal(worker.job?.masks.get(chunk.id),'1');checks++;
   // Reverse and deliberately deliver a stale reply after cancellation.
   assert.equal(stream.resolve(source,1,0,side*179.998,false),old);checks++;
   assert.equal(worker.terminated,true);checks++;
   worker.respond();await Promise.resolve();
   assert.equal(stream.resolve(source,1,0,side*179.998,false),old);checks++;
   assert.equal(stream.resolve(source,1,0,-side*179.9999,false),old);checks++;
   workers.at(-1)!.respond();await Promise.resolve();
   const ready=stream.resolve(source,1,0,-side*179.9999,false);
   assert.equal(ready.masks.get(chunk.id),'1');checks++;
   // Ensure this is real packet admission, not a synchronous fallback.
   assert.equal(ready.packets.has(chunk.id),true);checks++;
   assert.notEqual(ready,old);checks++;
  }finally{stream.clear();}
  // Genuine exhaustion still cancels the worker and selects detail immediately.
  const escape=new ArchitectureStream();
  try{
   const initial=escape.resolve(source,1,0,side*179.998,true);
   const outside=escape.resolve(source,1,0,-side*179.999,false);
   assert.notEqual(outside,initial);checks++;
   assert.equal(outside.masks.get(chunk.id),'1');checks++;
   assert.equal(workers.at(-1)!.terminated,true);checks++;
  }finally{escape.clear();}
 }
}finally{Reflect.set(globalThis,'Worker',previous);}
console.log('ARCHITECTURE_OVERLAP_PASS',JSON.stringify({explicit:controls.length,legacyMismatches,seam:100000,ordinary:100000,lifecycle:checks}));
