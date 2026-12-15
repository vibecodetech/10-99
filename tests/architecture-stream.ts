/**
 * File: tests/architecture-stream.ts — R211 architecture and streaming contracts.
 * Owns synthetic fixtures, no real user data, persistence or rendering.
 * Imports node:assert/strict, src/planet/{architectureDemand,architectureAsset,
 * architectureBake,architectureStore,architectureStream,chunkBuildingBuilder,
 * spawnPreparation}.ts, src/world/worldRegistryTypes.ts and structuredClone.
 * Called by scripts/validateGeometry.mjs; calls architecture-stream-overlap.ts
 * architecture-worker-lifecycle.ts, architecture-result-owners.ts,
 * architecture-packet-shape.ts, architecture-cache-admission.ts; uses architecture-packet-fixture.ts and
 * architecturePacketShape.ts for real packet structure checks.
 * WGS84 degrees, ASL/local metres.
 * Seeded input, checksum and publication assertions throw on regressions.
 * CPU validation only. See r211-release-audit.md, r212-stream-overlap-audit.md,
 * r213-worker-lifecycle-audit.md, r214-release-audit.md,
 * r215-packet-shape-audit.md, r217-release-audit.md and CHANGELOG.md.
 * R217 registers architecture-finite-admission.ts; R218 architecture-collision-admission.ts.
 * R219 registers architecture-metadata-admission.ts; artifacts/r219-metadata-admission-audit.md.
 * R220 extends architecture-result-owners.ts with cross-owner door admission.
 * Knowledge artifacts/r220-release-audit.md. Status: R220 candidate; hosted validation outstanding.
 */
import assert from 'node:assert/strict';
import {demandCell,detailMask} from '../src/planet/architectureDemand.ts';
import {pack,unpack} from '../src/planet/architectureAsset.ts';
import {hasArchitecturePacketShape} from '../src/planet/architecturePacketShape.ts';
import {emptyArchitecturePacket} from './architecture-packet-fixture.ts';
import {ArchitectureStream} from '../src/planet/architectureStream.ts';
import {bakeArchitecture} from '../src/planet/architectureBake.ts';
import {packetChecksum,checkedPacket,type StoredPacket} from '../src/planet/architectureStore.ts';
import {buildChunkBuildingsGeometry} from '../src/planet/chunkBuildingBuilder.ts';
import {SpawnPreparation} from '../src/planet/spawnPreparation.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

// Vary the hemisphere and longitude. The player can choose any coordinates.
function fixture(lat:number,lon:number):NarcoChunkData{
 const my=111132,mx=111320*Math.cos(lat*Math.PI/180);
 return {id:'owner',row:0,col:0,bounds:{minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01},
  roads:[],pois:[],waterways:[],naturalAreas:[],buildings:[{id:'test',name:'Fixture',kind:'residential',height:6.4,
   center:[lat,lon],roofShape:'flat',heightEvidence:{source:'osm_levels_estimate',value:'2'},
   footprint:[[-8,-7],[-8,7],[8,7],[8,-7]].map(([e,s])=>[lat-s/my,lon+e/mx])}]};
}

for(const [lat,lon] of [[17.5,-88.2],[-33,151],[51,-.5]]){
 const my=111132,mx=111320*Math.cos(lat*Math.PI/180);
 const chunk=fixture(lat,lon),original=JSON.stringify(chunk);
 assert.equal(detailMask(chunk,demandCell(lat,lon)),'1');
 assert.equal(detailMask(chunk,demandCell(lat+.01,lon)),'0');
 const build=(mask?:string)=>buildChunkBuildingsGeometry(chunk,lat,lon,my,mx,{sampleElevation:()=>1.5},chunk,mask);
 const near=build('1'),far=build('0');
 // Detailed content must be identical to the previous full builder. Coarse
 // collision must not create phantom doorways, ceilings or interior support.
 assert.deepEqual(pack(near),pack(build()));
 assert.equal(near.inspectRecords[0].constructedLevels,2);
 assert.equal(far.inspectRecords[0].construction?.reason,'detail-deferred');
 assert.equal(far.colliders.length,1);
 assert.deepEqual(far.colliders[0].roofTriangles,near.colliders[0].roofTriangles);
 assert.deepEqual(far.colliders[0].ring,near.colliders[0].ring);
 assert.equal(far.entryDoors.length+far.interiorStrips.length,0);
 assert.ok(far.walls&&far.roofs);
 assert.throws(()=>build(''));
 assert.throws(()=>build('2'));
 assert.equal(JSON.stringify(chunk),original);

 // Persist geometry and collision as one unit. Reject stale keys, metadata
 // tampering and changed vertex bytes. Projection must not mutate the packet.
 const packet=pack(near),key='fixture';
 // Real builder output must satisfy the shared worker admission shape.
 assert.equal(hasArchitecturePacketShape(packet),true);
 const saved={key,packet,checksum:await packetChecksum(key,packet)};
 const decoded=unpack(await checkedPacket(key,structuredClone(saved)));
 assert.deepEqual(pack(decoded),packet);
 decoded.walls!.getAttribute('position').setX(0,999);
 assert.notEqual(packet.meshes.walls!.position[0],999);
 await assert.rejects(checkedPacket('different-source',saved));
 const changed=structuredClone(saved);
 changed.packet.records.colliders[0].baseElevM+=.05;
 await assert.rejects(checkedPacket(key,changed));
 changed.packet=structuredClone(packet);
 changed.packet.meshes.walls!.position[0]+=1;
 await assert.rejects(checkedPacket(key,changed));
}
assert.equal(detailMask(fixture(0,-179.999),demandCell(0,179.999)),'1');
assert.throws(()=>demandCell(NaN,1));
assert.throws(()=>demandCell(90.1,0));

// Reopen an isolated store, change the level, then change the shared inputs.
// Empty terrain inputs exercise the real global fallback without actor state.
const store=new Map<string,StoredPacket>();
const open=async()=>({read:async(key:string)=>structuredClone(store.get(key)),
 write:async(record:StoredPacket)=>{store.set(record.key,structuredClone(record));},close:()=>{}});
const chunk=fixture(17.5,-88.2);
const job={chunks:[chunk],water:[],grids:{national:null,city:null},masks:new Map([[chunk.id,'0']])};
assert.equal((await bakeArchitecture(job,open)).writes,1);
assert.equal((await bakeArchitecture(job,open)).hits,1);
job.masks.set(chunk.id,'1');
assert.equal((await bakeArchitecture(job,open)).writes,1);
chunk.buildings[0].height+=1;
assert.equal((await bakeArchitecture(job,open)).writes,1);
assert.equal(store.size,3);

// A stale reply from a superseded or reversed movement must not become active.
const originalWorker=Reflect.get(globalThis,'Worker');
const workers:MockWorker[]=[];
const mockPacket=emptyArchitecturePacket();
class MockWorker{
 onmessage!:(e:unknown)=>void;
 terminated=false;
 constructor(){workers.push(this);}
 postMessage(){}
 terminate(){this.terminated=true;}
 respond(){this.onmessage({data:{result:{packets:new Map([[chunk.id,mockPacket]]),hits:0,writes:0,archives:0}}});}
}
Reflect.set(globalThis,'Worker',MockWorker);
try{
 const stream=new ArchitectureStream();
 const first=stream.prepare([chunk],1,17.5,-88.2);
 const second=stream.prepare([chunk],1,17.51,-88.2);
 assert.ok(workers[0].terminated);
 workers[0].respond();workers[1].respond();await Promise.all([first,second]);
 const current=stream.resolve([chunk],1,17.51,-88.2,true);
 assert.equal(current.masks.get(chunk.id),'0');
 // The new destination must actually admit the valid worker packet.
 assert.equal(current.packets.get(chunk.id),mockPacket);
 assert.notEqual(stream.resolve([chunk],2,17.51,-88.2,false),current);
 const near=stream.resolve([chunk],2,17.502,-88.2,true);
 assert.equal(near.masks.get(chunk.id),'1');
 assert.equal(stream.resolve([chunk],2,17.5031,-88.2,false),near);
 const pending=workers.at(-1)!;
 assert.equal(stream.resolve([chunk],2,17.502,-88.2,false),near);
 assert.ok(pending.terminated);
 pending.respond();await Promise.resolve();
 assert.equal(stream.resolve([chunk],2,17.502,-88.2,false),near);
 stream.clear();
}finally{Reflect.set(globalThis,'Worker',originalWorker);}

// Cancelling a request while detached construction is pending only releases
// its own lease, and never authorizes the old player or a second publication.
const gate=new SpawnPreparation();
let release=0,begin!:()=>void;
const started=new Promise<void>(resolve=>{begin=resolve;});
const request=gate.prepare({ids:['one'],reserve:()=>()=>{release++;},load:async()=>true,
 prepareAssets:()=>{begin();return new Promise<void>(()=>{});},
 construct:()=>assert.fail('cancelled actor published'),notify:()=>{}});
await started;gate.cancel();
assert.equal(await request,null);assert.equal(release,1);
console.log('ARCHITECTURE_STREAM_PASS three charts, seam, paired packet integrity, revision, movement and cancellation');

// Check durable archive admission independently of browser IndexedDB permission.
const {encodeArchive,decodeArchive}=await import('../src/planet/architectureArchive.ts');
for(const entry of store.values()){
 const encoded=encodeArchive(entry);
 const decoded=await decodeArchive(entry.key,entry.checksum,encoded);
 assert.equal(decoded.checksum,entry.checksum);
 await assert.rejects(decodeArchive(entry.key,entry.checksum,encoded.slice(0,-1)));
 await assert.rejects(decodeArchive('stale',entry.checksum,encoded));
}
console.log('ARCHITECTURE_ARCHIVE_PASS round trips, wrong keys and truncated frames');

// Run independent angular admission and worker lifecycle regressions.
await import('./architecture-stream-overlap.ts');

// Check worker deadline admission and destination-ticket ownership.
await import('./architecture-worker-lifecycle.ts');

// Verify complete requested-owner admission before changing a packet plan.
await import('./architecture-result-owners.ts');

// Test structural rejection before any shared plan publication.
await import('./architecture-packet-shape.ts');

// Validate persistent cache admission without changing valid legacy digests.
await import('./architecture-cache-admission.ts');

// Reject nonfinite numeric attributes before transfer or cache admission.
await import('./architecture-finite-admission.ts');

// Reject unusable physical records before worker or persisted packet admission.
await import('./architecture-collision-admission.ts');

// Reject malformed door, nameplate and inspection metadata at admission.
await import('./architecture-metadata-admission.ts');
