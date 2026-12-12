/**
 * File: tests/resident-asset-signature.ts — exact split-signature equality regression.
 * Owns deterministic synthetic serialized inputs; no actual geography, GPU or L2 writes.
 * Depends on node:assert/strict, ../src/planet/residentAssetSignature.ts.
 * Consumer scripts/validateGeometry.mjs. Independent legacy nested JSON oracle;
 * checks component boundaries, escaping, distinct allocation, missing identity,
 * local/source/road changes, and context-insensitive road-only retention.
 * Units UTF-16 strings; deterministic, no network or side effects except log.
 * R196: execute actual production signature assembly and compare complete legacy
 * signatures with split equality, including sampler order, ownership and source changes.
 * Knowledge r195-resident-signature-audit.md, r196-release-audit.md; CHANGELOG v0.1.147-alpha; staged.
 */
import assert from 'node:assert/strict';
import {sameResidentAssetSignature,type ResidentAssetSignature} from '../src/planet/residentAssetSignature.ts';
import {chunkAssetSignature,residentChunkAssetSignature} from '../src/planet/chunkResidencyPlan.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
import type {ResolvedChunkCorridor} from '../src/planet/chunkCorridorTypes.ts';

/** Model the original JSON serialization boundary, including nested escaping. */
function legacy(local:string,buildings:string,roads:string):string{
 return JSON.stringify([local,JSON.stringify([buildings,roads])]);
}
const values=['','a','ab','b','["a", "b"]','\\','"','\n','\u0000','\uD800','😀','null','0','-0'];
let controls=0;
// Exhaustive component changes, ambiguous concatenation, and separately allocated equal tuples.
for(const local of values)for(const buildings of values)for(const roads of values){
 const a:ResidentAssetSignature=[local,buildings,roads];
 assert.equal(sameResidentAssetSignature(a,[...a]),true);controls++;
 for(const v of values)for(const b of [[v,buildings,roads],[local,v,roads],[local,buildings,v]] as ResidentAssetSignature[]){
  assert.equal(sameResidentAssetSignature(a,b),legacy(...a)===legacy(...b));controls++;
 }
}
// Missing identity is never a retain decision, even if both sides are absent.
assert.equal(sameResidentAssetSignature(undefined,undefined),false);
assert.equal(sameResidentAssetSignature(['','',''],undefined),false);
assert.equal(sameResidentAssetSignature(undefined,['','','']),false);
// Model manager-selected context: a road-only chunk uses its own roads, not remote access roads.
const sharedBuildings=JSON.stringify([{id:'b',footprint:[[17,-88],[18,-88]]}]);
const ownRoads=JSON.stringify([{id:'r',width:7}]);
const fullRoads=JSON.stringify([{id:'r',width:7},{id:'remote',width:5}]);
const changedRoads=JSON.stringify([{id:'r',width:7},{id:'remote',width:6}]);
assert.equal(sameResidentAssetSignature(['local',sharedBuildings,ownRoads],['local',sharedBuildings,ownRoads]),true);
assert.equal(sameResidentAssetSignature(['local',sharedBuildings,fullRoads],['local',sharedBuildings,changedRoads]),false);
assert.equal(sameResidentAssetSignature(['local',sharedBuildings,ownRoads],['local',sharedBuildings+' ',ownRoads]),false);
console.log(JSON.stringify({status:'PASS',legacyComparisons:controls,missingControls:3,contextControls:3}));

/** Minimal valid source/topology fixture; actual production functions own serialization. */
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds:{minLat:17,maxLat:18,minLon:-89,maxLon:-88},
 roads:[],buildings:[],waterways:[],naturalAreas:[],pois:[]};
const corridor:ResolvedChunkCorridor={roads:[],junctions:new Map(),roundabouts:[],waterwaySegments:[],medians:[],culverts:[],bridgeAbutments:new Map(),
 toLocalRaw:()=>({east:0,south:0,elev:0,rawElev:0,curveDrop:0})};
// Vary source names, physical elevation, owner-selected road context and shared
// building content independently. All source records remain immutable per case.
const fixtures:{before:string;after:ResidentAssetSignature}[]=[];
for(const name of ['A','B'])for(const elevation of [1,2])for(const buildingContext of ['[]','[{"id":"remote"}]'])for(const roadContext of ['[]','[{"id":"r"}]'])for(const owner of ['fixture','other']) {
 const data:NarcoChunkData={...chunk,roads:[{id:'r',name:'Road',ref:'',highway:'residential',width:7,bridge:false,surface:'concrete',coords:[[17.5,-88.5],[17.6,-88.5]]}],
  pois:[{id:'p',name:'Marker',kind:'landmark',lat:17.7,lon:-88.7}],
  naturalAreas:[{id:'n',name:'Park',kind:'park',coords:[[17.8,-88.8],[17.81,-88.8],[17.81,-88.81]]}],
  buildings:[{id:'b',name,kind:'retail',height:4.3,
  heightEvidence:{source:'osm_levels_estimate',value:'1'},roofShape:'flat',center:[17.5,-88.5],
  footprint:[[17.5,-88.5],[17.51,-88.5],[17.51,-88.51],[17.5,-88.51]]}]};
 const oldCalls:number[][]=[],newCalls:number[][]=[],owners=new Map<string,string>([['r',owner]]);
 const before=chunkAssetSignature(data,corridor,owners,owners,owners,{sampleElevation:(a,b)=>{oldCalls.push([a,b]);return elevation;}},[],JSON.stringify([buildingContext,roadContext]));
 const after=residentChunkAssetSignature(data,corridor,owners,owners,owners,{sampleElevation:(a,b)=>{newCalls.push([a,b]);return elevation;}},[],buildingContext,roadContext);
 assert.deepEqual(newCalls,oldCalls);assert.deepEqual(newCalls,[[17.5,-88.5],[17.7,-88.7],[17.8,-88.8],[17.81,-88.8],[17.81,-88.81]]);
 // Independently verify that only the context slot is factored out.
 const original=JSON.parse(before),local=JSON.parse(after[0]);
 assert.equal(original[3],JSON.stringify([buildingContext,roadContext]));
 assert.deepEqual(original[4],owner==='fixture'?['r']:[]);
 original[3]='';assert.deepEqual(local,original);
 fixtures.push({before,after});
}
let productionComparisons=0;
for(const a of fixtures)for(const b of fixtures){
 assert.equal(sameResidentAssetSignature(a.after,b.after),a.before===b.before);
 productionComparisons++;
}
console.log(JSON.stringify({status:'PASS',productionComparisons,samplerOrderControls:fixtures.length,localFieldControls:fixtures.length}));
