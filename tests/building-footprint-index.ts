/**
 * File: tests/building-footprint-index.ts — exact broad-phase parity regression.
 * Engineering layer; synthetic WGS84 footprints, no IO or world mutation.
 * Depends on node:assert/strict, buildingFootprintConflictIndex.ts,
 * buildingStairPlan.ts, worldRegistryTypes.ts. Consumer scripts/validateGeometry.mjs.
 * Units local metres and WGS84 degrees. Deterministic, no survey or performance claim.
 * Invariants: indexed predicate equals exhaustive oracle, including touching,
 * contained, concave, negative-cell, duplicate own ID and oversized candidates.
 * Issue #1; CHANGELOG.md v0.1.27-alpha. Status CI pending.
 */
import assert from 'node:assert/strict';
import {buildFootprintConflictIndex} from '../src/planet/buildingFootprintConflictIndex.ts';
import {hasStoreyFootprintConflict} from '../src/planet/buildingStairPlan.ts';
import type {NarcoBuilding} from '../src/world/worldRegistryTypes.ts';
const lat=0,lon=0,my=100000,mx=100000;
const rect=(e:number,s:number,w:number,h:number)=>[
 {e,s},{e,s:s+h},{e:e+w,s:s+h},{e:e+w,s}];
const building=(id:string,ring:ReturnType<typeof rect>):NarcoBuilding=>({
 id,name:id,kind:'yes',height:6,roofShape:'',center:[lat,lon],
 footprint:ring.map(p=>[-p.s/my,p.e/mx])});
const records=[building('a',rect(0,0,20,20)),building('b',rect(40,-10,15,15)),
 building('c',rect(-80,-80,15,15)),building('large',rect(1000,1000,3000,3000)),
 building('concave',[{e:80,s:0},{e:80,s:20},{e:90,s:20},{e:90,s:10},{e:100,s:10},{e:100,s:0}])];
const index=buildFootprintConflictIndex(records,lat,lon,my,mx);
const oracle=(ring:ReturnType<typeof rect>,own:string)=>hasStoreyFootprintConflict(ring,records.filter(r=>r.id!==own)
 .map(r=>r.footprint.map(([a,o])=>({e:(o-lon)*mx,s:-(a-lat)*my}))));
for(const [ring,own] of [[rect(0,0,20,20),'a'],[rect(4,4,2,2),'none'],[rect(20,3,3,3),'none'],
 [rect(39,-1,2,2),'none'],[rect(-81,-81,2,2),'none'],[rect(91,12,2,2),'none'],
 [rect(2000,2000,5,5),'none'],[rect(-10,-10,5000,5000),'none']] as const)
 assert.equal(index(ring,own),oracle(ring,own));
for(let e=-100;e<=130;e+=7)for(let s=-100;s<=40;s+=9){
 const ring=rect(e,s,7,9);assert.equal(index(ring,'none'),oracle(ring,'none'));
}
assert.equal(index(rect(0,0,20,20),'a'),false);
assert.equal(index(rect(4,4,2,2),'none'),true);
assert.equal(index(rect(20,3,3,3),'none'),true);
assert.equal(index(rect(2000,2000,5,5),'none'),true);
assert.equal(index(rect(91,12,2,2),'none'),false);
console.log('Indexed building overlap predicate parity PASS');
