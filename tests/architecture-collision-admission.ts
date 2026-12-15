/**
 * File: tests/architecture-collision-admission.ts — R218 packet collision admission.
 * Owns synthetic fixtures and regression assertions; no real site or GPU evidence.
 * Depends on architectureResultOwners.ts, architectureStore.ts,
 * collisionIndexAdmission.ts, architecture-packet-fixture.ts, node:assert/strict.
 * Consumer tests/architecture-stream.ts; deterministic, no IO except diagnostics.
 * WGS84 degrees and signed ASL/SI metres; checks shared numeric contract and
 * unchanged legacy checksum bytes, not render/collision parity or site accuracy.
 * Knowledge: artifacts/r218-collision-record-audit.md; status: candidate.
 */
import assert from 'node:assert/strict';
import {matchesArchitectureOwners} from '../src/planet/architectureResultOwners.ts';
import {digest,packetChecksum,checkedPacket} from '../src/planet/architectureStore.ts';
import {validateCollisionBundle} from '../src/planet/collisionIndexAdmission.ts';
import {emptyArchitecturePacket} from './architecture-packet-fixture.ts';
import type {ArchitecturePacket} from '../src/planet/architectureAsset.ts';

// Use legitimate signed elevations and optional faces without needing meshes.
function fixture():ArchitecturePacket{
 const p=emptyArchitecturePacket();
 p.records.interiorStrips.push({lat1:17,lon1:-88,lat2:17.001,lon2:-88.001,halfWidthM:1,roadWidthM:2,startElevM:-1,endElevM:0,kind:'building_floor',roadName:'floor',solidThicknessM:.2,triangles:[[[17,-88,-1],[17.001,-88,0],[17,-88.001,-1]]]});
 p.records.interiorBarriers.push({lat1:17,lon1:-88,lat2:17.001,lon2:-88.001,thicknessM:.1,baseElevM:-1,topElevM:2,endBaseElevM:0,endTopElevM:3,kind:'building_wall'});
 p.records.colliders.push({id:'fixture',name:'fixture',ring:[[17,-88],[17.001,-88],[17,-88.001]],minLat:17,maxLat:17.001,minLon:-88.001,maxLon:-88,baseElevM:-1,roofElevM:3,roofTriangles:[[[17,-88,3],[17.001,-88,3],[17,-88.001,3]]],interiorCeilingM:2.8});
 return p;
}
// Mirror the pre-R218 checksum formula for an all-null mesh packet.
function legacy(p:ArchitecturePacket){return digest(['collision-test',Object.entries(p.meshes).map(([name])=>[name,null]),p.records,[]]);}
function batch(p:ArchitecturePacket){return matchesArchitectureOwners(new Set(['valid','candidate']),new Map([['valid',fixture()],['candidate',p]]));}
function index(p:ArchitecturePacket){return validateCollisionBundle({chunkId:'fixture',minLat:16,maxLat:18,minLon:-89,maxLon:-87,culvertCount:0,strips:p.records.interiorStrips,disks:[],barriers:p.records.interiorBarriers,buildings:p.records.colliders});}
let checks=0;
// Test both consumers separately so a matching digest cannot mask corrupt fields.
const good=fixture();index(good);checks++;
assert.equal(batch(good),true);checks++;
const checksum=await legacy(good);
assert.equal(await packetChecksum('collision-test',good),checksum);checks++;
assert.equal(await checkedPacket('collision-test',{key:'collision-test',packet:good,checksum}),good);checks++;
const invalid:Array<[string,(p:ArchitecturePacket)=>void]>=[
 ['strip lat NaN',p=>{p.records.interiorStrips[0].lat1=NaN;}],
 ['strip lon outside chart',p=>{p.records.interiorStrips[0].lon2=181;}],
 ['negative strip width',p=>{p.records.interiorStrips[0].halfWidthM=-1;}],
 ['strip elevation infinity',p=>{p.records.interiorStrips[0].endElevM=Infinity;}],
 ['slab thickness negative',p=>{p.records.interiorStrips[0].solidThicknessM=-.1;}],
 ['strip triangle invalid altitude',p=>{p.records.interiorStrips[0].triangles=[[[17,-88,0],[17.001,-88,0],[17,-88.001,NaN]]];}],
 ['negative barrier thickness',p=>{p.records.interiorBarriers[0].thicknessM=-1;}],
 ['inverted barrier height',p=>{p.records.interiorBarriers[0].topElevM=-2;}],
 ['inverted end height',p=>{p.records.interiorBarriers[0].endTopElevM=-2;}],
 ['bad building bounds',p=>{p.records.colliders[0].maxLat=16;}],
 ['ring outside envelope',p=>{p.records.colliders[0].ring=[[17,-88],[17.002,-88],[17,-88.001]];}],
 ['short ring',p=>{p.records.colliders[0].ring=[[17,-88]];}],
 ['invalid ceiling',p=>{p.records.colliders[0].interiorCeilingM=NaN;}],
 ['invalid roof vertex',p=>{p.records.colliders[0].roofTriangles=[[[17,-88,3],[17.001,-88,3],[17,-181,3]]];}],
 ['missing building record',p=>{Reflect.deleteProperty(p.records.colliders[0],'ring');}],
 ['null barrier record',p=>{Reflect.set(p.records.interiorBarriers,0,null);}],
 ['primitive strip record',p=>{Reflect.set(p.records.interiorStrips,0,42);}],
 ['sparse building record',p=>{Reflect.deleteProperty(p.records.colliders,0);}],
];
// Verify baseline defects independently when requested; normal run is strict.
if(process.env.R218_BASELINE==='1'){
 const p=fixture();invalid[0][1](p);assert.throws(()=>index(p));
 const ownerAccepted=batch(p);const badChecksum=await legacy(p);
 const cacheAccepted=await checkedPacket('collision-test',{key:'collision-test',packet:p,checksum:badChecksum})===p;
 console.log('R218_BASELINE_DEFECTS',JSON.stringify({ownerAccepted,cacheAccepted,registryRejected:true}));
 assert.equal(ownerAccepted,true);assert.equal(cacheAccepted,true);
}else{
 for(const [label,mutate] of invalid){
  const p=fixture();mutate(p);
  assert.throws(()=>index(p),label);checks++;
  assert.equal(batch(p),false,label);checks++;
  await assert.rejects(packetChecksum('collision-test',p),/Invalid architecture collision records/,label);checks++;
  await assert.rejects(checkedPacket('collision-test',{key:'collision-test',packet:p,checksum:await legacy(p)}),/Invalid architecture collision records/,label);checks++;
 }
 assert.equal(batch(emptyArchitecturePacket()),true);checks++;
 console.log('ARCHITECTURE_COLLISION_ADMISSION_PASS',JSON.stringify({checks,invalid:invalid.length}));
}
