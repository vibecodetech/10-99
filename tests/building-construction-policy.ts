/**
 * File: tests/building-construction-policy.ts — shared building decisions.
 * Engineering layer; deterministic synthetic local-metre fixtures; no IO.
 * Depends on node:assert/strict, buildingConstructionPolicy.ts, buildingInteriorShell.ts,
 * buildingEnvelope.ts, chunkBuildingBuilder.ts, geospatialPipeline.ts,
 * worldRegistryTypes.ts. Consumer scripts/validateGeometry.mjs.
 * Invariants: same policy for ordinary semantic classes, explicit reasons,
 * complete connected stack or partial state, no envelope inflation.
 * No survey, owner acceptance, compound access or full interior design claim.
 * Knowledge unified-construction.md; CHANGELOG v0.1.30-alpha. CI pending.
 */
import assert from 'node:assert/strict';
import {planBuildingConstruction,unresolvedBuildingConstruction} from '../src/planet/buildingConstructionPolicy.ts';
import {createInteriorShell} from '../src/planet/buildingInteriorShell.ts';
import {fitBuildingEnvelope} from '../src/planet/buildingEnvelope.ts';
import {buildChunkBuildingsGeometry} from '../src/planet/chunkBuildingBuilder.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import type {NarcoBuilding,NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const lat=17.5,lon=-88.2,my=111132,mx=111320*Math.cos(lat*Math.PI/180);
const ring=[{e:-12,s:-10},{e:-12,s:10},{e:12,s:10},{e:12,s:-10}];
const shell=createInteriorShell(ring,0,1.62,4.82,lat,lon,my,mx,'Fixture',1.06,2.15);assert.ok(shell);
const input={id:'fixture',ring,candidate:shell,wallTopY:8.02,levels:2,reportedLevels:2,semantic:'residential' as const,
 gradeClear:true,compoundUnresolved:false,footprintConflict:()=>false,clear:()=>true};
for(const semantic of ['residential','retail','hotel','school','civic'] as const){
 const p=planBuildingConstruction({...input,semantic});assert.equal(p.outcome.constructedLevels,2,semantic);
 assert.equal(p.outcome.reason,'levels-constructed');assert.ok(p.stack);
}
for(const [patch,reason] of [
 [{candidate:null},'entry-unresolved'],[{compoundUnresolved:true},'compound-unresolved'],
 [{gradeClear:false},'grade-unresolved'],[{reportedLevels:3},'level-evidence-conflict'],
 [{footprintConflict:()=>true},'footprint-conflict'],[{clear:()=>false},'stairs-unresolved']
] as const){
 const p=planBuildingConstruction({...input,...patch});assert.equal(p.outcome.reason,reason);
 assert.equal(p.stack,null);assert.ok(p.outcome.constructedLevels<2);
}
// A failed grade assessment must not emit even a provisional ground shell.
const unsafe=planBuildingConstruction({...input,gradeClear:false});
assert.equal(unsafe.interior,null);assert.equal(unsafe.outcome.constructedLevels,0);assert.equal(unsafe.outcome.status,'unresolved');
const unsafeCompound=planBuildingConstruction({...input,gradeClear:false,compoundUnresolved:true});
assert.equal(unsafeCompound.interior,null);assert.equal(unsafeCompound.outcome.reason,'grade-unresolved');
assert.equal(unresolvedBuildingConstruction(6).constructedLevels,0);
// Preserve a plausible occupied wall zone inside the existing short envelope,
// not by scaling the world or silently raising the roof.
const e=fitBuildingEnvelope(3.4,3.4,.5,1.3,2.65);
assert.ok(e.wallM>=2.65-1e-9);assert.ok(Math.abs(e.plinthM+e.wallM+e.roofM-3.4)<1e-9);
const geo=(p:{e:number;s:number}):[number,number]=>[lat-p.s/my,lon+p.e/mx];
const bounds={minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01};
const source:NarcoBuilding={id:'fixture',name:'Fixture',kind:'residential',height:3.4,roofShape:'gabled',center:[lat,lon],footprint:ring.map(geo)};
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds,roads:[],buildings:[source],waterways:[],naturalAreas:[],pois:[]};
const pipe=new GeospatialPipeline();pipe.sampleElevation=()=>1.5;
const mesh=buildChunkBuildingsGeometry(chunk,lat,lon,my,mx,pipe);
const rec=mesh.inspectRecords[0];assert.ok(rec.construction);
assert.equal(rec.construction.constructedLevels,rec.constructedLevels);
assert.ok(rec.floorHeightM>=2.65-1e-8);assert.ok(Math.abs(rec.heightM-3.4)<1e-8);
console.log('Shared construction policy, explicit incomplete outcomes and height allocation PASS',JSON.stringify(rec.construction));
