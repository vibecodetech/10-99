/**
 * File: tests/building-native-entry.ts — pure mapped entrance + threshold regression.
 * Engineering fixture; depends on buildingAperture.ts, mappedBuildingEntrance.ts,
 * buildingEntryPolicy.ts, BuildingEntranceEvidence and node:assert/strict.
 * Consumer scripts/validateGeometry.mjs. Local metres, synthetic WGS84 chart.
 * No renderer, real building survey or access enforcement. Assert exact offset,
 * preserved corners, source restrictions and actual terrain-probe positions.
 * Knowledge consolidated-repair-working.md; uncommitted, fixture-only.
 */
import assert from 'node:assert/strict';
import {createInteriorShell,doorInterval} from '../src/planet/buildingAperture.ts';
import {normalizeMappedWallRing,selectMappedBuildingEntrance} from '../src/planet/mappedBuildingEntrance.ts';
import {resolveGroundInterior} from '../src/planet/buildingEntryPolicy.ts';
import type {BuildingEntranceEvidence} from '../src/world/buildingEntranceEvidence.ts';
const raw=[{e:0,s:0},{e:0,s:3},{e:0,s:12},{e:9,s:12},{e:9,s:0},{e:0,s:0}];
const ring=normalizeMappedWallRing(raw);
assert.equal(raw.length,6);assert.equal(ring.length,4);
assert.deepEqual(ring,[raw[0],raw[2],raw[3],raw[4]]);
// A genuine short corner cannot be simplified into a straight wall.
const corner=normalizeMappedWallRing([{e:0,s:0},{e:.002,s:3},...raw.slice(2)]);
assert.equal(corner.length,5);
const record:BuildingEntranceEvidence={sourceNodeId:'7',coordinate:[3,0],tags:{entrance:'main',door:'hinged',width:'1.2',height:'2.2',level:'0'},widthM:1.2,heightM:2.2};
const project=([s,e]:readonly [number,number])=>({e,s});
const select=(records:BuildingEntranceEvidence[]|undefined)=>selectMappedBuildingEntrance(records,ring,project,1.06,2.15);
const plan=select([record]);assert.equal(plan.status,'mapped');if(plan.status!=='mapped')throw Error('Expected mapped entry');
assert.equal(plan.edge,0);assert.equal(plan.centerM,3);assert.equal(plan.widthM,1.2);assert.equal(plan.heightM,2.2);
assert.deepEqual(doorInterval(12,plan.widthM,plan.centerM),{start:2.4,end:3.6,center:3});
const lat=17.5,lon=-88.2,my=111132,mx=106000;
const shell=createInteriorShell(ring,0,1.15,4.35,lat,lon,my,mx,'Fixture',1.2,2.2,3);
assert.ok(shell);assert.equal(shell.doorCenterM,3);
assert.equal(createInteriorShell(ring,0,1.15,4.35,lat,lon,my,mx,'Fixture',1.2,2.2,.8),null);
assert.equal(select(undefined).status,'absent');
assert.equal(select([{...record,tags:{...record.tags,entrance:'no'}}]).status,'unresolved');
assert.equal(select([{...record,tags:{...record.tags,access:'private'}}]).status,'unresolved');
assert.equal(select([{...record,tags:{...record.tags,door:'sliding'}}]).status,'unresolved');
assert.equal(select([{...record,tags:{...record.tags,level:'1'}}]).status,'unresolved');
assert.equal(select([{...record,coordinate:[0,0]}]).status,'unresolved');
assert.equal(select([{...record,coordinate:[3,.01]}]).status,'unresolved');
assert.equal(select([{...record,widthM:null}]).status,'unresolved');
assert.equal(select([record,{...record,sourceNodeId:'8',coordinate:[7,0]}]).status,'unresolved');
assert.equal(select([record,{...record,sourceNodeId:'8',tags:{entrance:'yes'},coordinate:[7,0]}]).status,'mapped');
// Missing dimensions retain the labelled existing estimates, never source claims.
const estimated=select([{...record,tags:{entrance:'main'},widthM:null,heightM:null}]);
assert.equal(estimated.status,'mapped');assert.match(estimated.note,/estimated/);
// Deliberately wet at the old midpoint, dry only at the actual source entrance.
const samples:number[]=[];
const input={ring,edge:0,floorY:1.15,ceilingY:4.35,lat,lon,my,mx,name:'Fixture',doorWidth:1.2,doorHeight:2.2,
 sampleElevation:(la:number,lo:number)=>{const s=(lat-la)*my,e=(lo-lon)*mx;samples.push(s);assert.ok(Math.abs(e+.35)<1e-6);return Math.abs(s-3)<.5?1:-1;}};
assert.ok(resolveGroundInterior({...input,doorCenterM:3}).shell);assert.equal(samples.length,3);
assert.ok(samples.every(v=>Math.abs(v-3)<.5));
assert.equal(resolveGroundInterior(input).shell,null);
assert.equal(resolveGroundInterior({...input,doorCenterM:3,sampleElevation:()=>-1}).shell,null);
console.log('Mapped entry source offset, native wall normalization, dimension/restriction controls and exact dry threshold samples PASS');
