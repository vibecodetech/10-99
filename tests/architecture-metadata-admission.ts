/**
 * File: tests/architecture-metadata-admission.ts — architecture metadata admission regression.
 * Owns synthetic door, sign and inspection fixtures and negative controls.
 * Depends on architectureResultOwners.ts, architectureStore.ts, architectureAsset.ts
 * (type), architecture-packet-fixture.ts, node:assert/strict. Consumer: architecture-stream.ts.
 * Local metre and WGS84 degree fixtures, signed ASL; no actual location, mesh or GPU proof.
 * Deterministic; SHA-256 uses the existing Web Crypto path; no network or persistent writes.
 * Tests record contract, unchanged historical checksum, and atomic owner admission.
 * Knowledge: artifacts/r219-metadata-admission-audit.md; status R219 scoped candidate.
 */
import assert from 'node:assert/strict';
import {matchesArchitectureOwners} from '../src/planet/architectureResultOwners.ts';
import {checkedPacket,digest,packetChecksum} from '../src/planet/architectureStore.ts';
import type {ArchitecturePacket} from '../src/planet/architectureAsset.ts';
import {emptyArchitecturePacket} from './architecture-packet-fixture.ts';

// Independent producer-shaped records, including unnamed doors and unresolved
// upper volumes with zero constructed floors and no simulated door height.
function fixture():ArchitecturePacket{
 const p=emptyArchitecturePacket();
 p.records.entryDoors.push({id:'building:entry:0',name:'',hinge:{e:-2,s:3},ux:0.6,uz:0.8,width:1,height:2.1,floorY:-1,lat:17,lon:-88,my:110700,mx:106500});
 p.records.nameSigns.push({id:'building',name:'Library',x:-2,y:3,z:4,dx:0,dz:-1,width:2,height:.4});
 p.records.inspectRecords.push({id:'building',name:'Library',semanticKind:'civic',osmKind:'library',provenance:'Synthetic source fixture',lat:17,lon:-88,widthM:9,depthM:7,heightM:6,footprintAreaM2:63,levels:2,constructedLevels:0,construction:{status:'unresolved',reason:'detail-deferred',representedLevels:2,constructedLevels:0,partitionedLevels:0},floorHeightM:3,doorHeightM:0,baseElevM:-1,roofElevM:5});
 return p;
}
// The unchanged all-null-mesh checksum formula is an independent compatibility oracle.
function legacy(p:ArchitecturePacket){return digest(['metadata-test',Object.entries(p.meshes).map(([name])=>[name,null]),p.records,[]]);}
function batch(p:ArchitecturePacket){return matchesArchitectureOwners(new Set(['valid','candidate']),new Map([['valid',fixture()],['candidate',p]]));}
// Mutation helper intentionally bypasses static types to model untrusted wire data.
function set(p:ArchitecturePacket,channel:keyof ArchitecturePacket['records'],key:string,value:unknown){
 const item=p.records[channel][0] as unknown as Record<string,unknown>;item[key]=value;
}
const cases:Array<[string,(p:ArchitecturePacket)=>void]>=[
 ['null door',p=>{(p.records.entryDoors as unknown[])[0]=null;}],
 ['sparse door',p=>{delete p.records.entryDoors[0];}],
 ['door id missing',p=>set(p,'entryDoors','id',undefined)],
 ['door name nonstring',p=>set(p,'entryDoors','name',7)],
 ['door hinge absent',p=>set(p,'entryDoors','hinge',null)],
 ['door hinge nonfinite',p=>set(p,'entryDoors','hinge',{e:NaN,s:0})],
 ['door hinge malformed',p=>set(p,'entryDoors','hinge',{e:1})],
 ['door direction zero',p=>{set(p,'entryDoors','ux',0);set(p,'entryDoors','uz',0);}],
 ['door direction nonunit',p=>set(p,'entryDoors','ux',2)],
 ['door width zero',p=>set(p,'entryDoors','width',0)],
 ['door negative height',p=>set(p,'entryDoors','height',-1)],
 ['door floor nonfinite',p=>set(p,'entryDoors','floorY',Infinity)],
 ['door latitude range',p=>set(p,'entryDoors','lat',91)],
 ['door longitude range',p=>set(p,'entryDoors','lon',181)],
 ['door metric zero',p=>set(p,'entryDoors','mx',0)],
 ['door metric negative',p=>set(p,'entryDoors','my',-1)],
 ['door duplicate id',p=>p.records.entryDoors.push(p.records.entryDoors[0])],
 ['null sign',p=>{(p.records.nameSigns as unknown[])[0]=null;}],
 ['sparse sign',p=>{delete p.records.nameSigns[0];}],
 ['sign empty name',p=>set(p,'nameSigns','name','  ')],
 ['sign id nonstring',p=>set(p,'nameSigns','id',false)],
 ['sign coordinate NaN',p=>set(p,'nameSigns','z',NaN)],
 ['sign direction nonunit',p=>set(p,'nameSigns','dx',1)],
 ['sign width zero',p=>set(p,'nameSigns','width',0)],
 ['sign height negative',p=>set(p,'nameSigns','height',-1)],
 ['null inspection',p=>{(p.records.inspectRecords as unknown[])[0]=null;}],
 ['sparse inspection',p=>{delete p.records.inspectRecords[0];}],
 ['inspection semantic invalid',p=>set(p,'inspectRecords','semanticKind','imaginary')],
 ['inspection provenance nonstring',p=>set(p,'inspectRecords','provenance',{})],
 ['inspection lat out of range',p=>set(p,'inspectRecords','lat',-91)],
 ['inspection height infinity',p=>set(p,'inspectRecords','heightM',Infinity)],
 ['inspection width negative',p=>set(p,'inspectRecords','widthM',-1)],
 ['inspection area negative',p=>set(p,'inspectRecords','footprintAreaM2',-1)],
 ['inspection fractional levels',p=>set(p,'inspectRecords','levels',1.5)],
 ['inspection negative constructed count',p=>set(p,'inspectRecords','constructedLevels',-1)],
 ['inspection inverted vertical interval',p=>set(p,'inspectRecords','roofElevM',-2)],
 ['inspection invalid optional distance',p=>set(p,'inspectRecords','distanceM',-1)],
 ['inspection construction null',p=>set(p,'inspectRecords','construction',null)],
 ['inspection unknown construction state',p=>set(p,'inspectRecords','construction',{status:'complete',reason:'detail-deferred',representedLevels:2,constructedLevels:0,partitionedLevels:0})],
 ['inspection construction counts contradictory',p=>set(p,'inspectRecords','construction',{status:'partial',reason:'stairs-unresolved',representedLevels:2,constructedLevels:1,partitionedLevels:2})],
];
// Reproduce the legacy boundary defect before implementing the new gate.
if(process.env.R219_BASELINE==='1'){
 // Independent representative failure per channel, all with matching digests.
 for(const [label,mutate] of [
  ['door metric',(p:ArchitecturePacket)=>set(p,'entryDoors','mx',0)],
  ['sign text',(p:ArchitecturePacket)=>set(p,'nameSigns','name',42)],
  ['inspection elevation',(p:ArchitecturePacket)=>set(p,'inspectRecords','roofElevM',NaN)],
 ] as const){
  const corrupt=fixture();mutate(corrupt);
  const checksum=await legacy(corrupt),ownerAccepted=batch(corrupt);
  const cacheAccepted=await checkedPacket('metadata-test',{key:'metadata-test',packet:corrupt,checksum})===corrupt;
  assert.equal(ownerAccepted,true);assert.equal(cacheAccepted,true);
  console.log('R219_BASELINE_DEFECT',JSON.stringify({label,ownerAccepted,cacheAccepted}));
 }
}else{
 let checks=0;
 const good=fixture(),checksum=await legacy(good);
 assert.equal(batch(good),true);checks++;
 assert.equal(await packetChecksum('metadata-test',good),checksum);checks++;
 assert.equal(await checkedPacket('metadata-test',{key:'metadata-test',packet:good,checksum}),good);checks++;
 // Legacy records may omit all optional inspection fields; zero is valid for
 // an unresolved door height and signed elevations must not be clipped.
 const optional=fixture();for(const key of ['footprintAreaM2','constructedLevels','construction'])set(optional,'inspectRecords',key,undefined);
 assert.equal(batch(optional),true);checks++;
 assert.equal(await packetChecksum('metadata-test',optional),await legacy(optional));checks++;
 // Construction can be partial or fully represented; a finite measured distance
 // and null-prototype archive objects are also legitimate wire values.
 for(const [status,reason,constructed] of [['partial','stairs-unresolved',1],['levels-constructed','levels-constructed',2]] as const){
  const p=fixture();set(p,'inspectRecords','constructedLevels',constructed);
  set(p,'inspectRecords','construction',{status,reason,representedLevels:2,constructedLevels:constructed,partitionedLevels:1});
  set(p,'inspectRecords','distanceM',0);set(p,'inspectRecords','doorHeightM',2.1);
  assert.equal(batch(p),true);checks++;
  assert.equal(await packetChecksum('metadata-test',p),await legacy(p));checks++;
 }
 const archive=fixture();
 for(const channel of ['entryDoors','nameSigns','inspectRecords'] as const)Object.setPrototypeOf(archive.records[channel][0],null);
 assert.equal(batch(archive),true);checks++;
 assert.equal(await packetChecksum('metadata-test',archive),await legacy(archive));checks++;
 for(const [label,mutate] of cases){
  const p=fixture();mutate(p);const checksum=await legacy(p);
  assert.equal(batch(p),false,label+' worker');checks++;
  await assert.rejects(packetChecksum('metadata-test',p),/metadata/,label+' checksum');checks++;
  await assert.rejects(checkedPacket('metadata-test',{key:'metadata-test',packet:p,checksum}),/metadata/,label+' cache');checks++;
 }
 console.log('ARCHITECTURE_METADATA_ADMISSION_PASS',JSON.stringify({checks,invalid:cases.length}));
}
