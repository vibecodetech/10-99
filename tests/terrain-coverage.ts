/**
 * File: tests/terrain-coverage.ts
 * Purpose: regress atomic terrain coverage and bounded scheduling.
 * Responsibilities: cold, incomplete, ready, evicted and culled child fixtures.
 * Non-responsibilities: visual GPU acceptance or measured performance.
 * Layer: engineering test; no persistent state.
 * Depends on: src/planet/terrainCoverage.ts, terrainScreenDetail.ts,
 * terrain-screen-detail.ts, node:assert/strict. R180 retains coverage and budget tests.
 * Consumer: scripts/validateGeometry.mjs.
 * Units: metres and synthetic milliseconds. Deterministic, no external IO.
 * Invariants: positive and negative coverage cases; no tolerance weakening.
 * Failure: assertion fails CI. Knowledge: artifacts/planetary-continuity.md.
 * Status: implemented, execution pending.
 */
import assert from 'node:assert/strict';
import {selectTerrainFrontier,buildWithinBudget,type CoverageNode} from '../src/planet/terrainCoverage.ts';
import {shouldRefineTerrain} from '../src/planet/terrainScreenDetail.ts';
// Run the new production policy and palette controls through the existing CI entry.
import './terrain-screen-detail.ts';
const leaf=(id:string):CoverageNode=>({id,children:null});
const root:CoverageNode={id:'root',children:[{id:'a',children:[leaf('a0'),leaf('a1'),leaf('a2'),leaf('a3')]},leaf('b'),leaf('c'),leaf('d')]};
const ready=new Set(['root','a','b','c']);
const requested=new Set<string>();
const render=(hidden='')=>{const selected=new Set<string>();const covered=selectTerrainFrontier(root,n=>ready.has(n.id),n=>n.id!==hidden,n=>n.children,n=>requested.add(n.id),selected);return {covered,selected:[...selected].sort()};};
// Incomplete children must never replace the parent.
assert.deepEqual(render(),{covered:true,selected:['root']});assert.ok(requested.has('d'));
ready.add('d');
assert.deepEqual(render().selected,['a','b','c','d']);
ready.add('a0');ready.add('a1');ready.add('a2');
assert.deepEqual(render().selected,['a','b','c','d']);
ready.add('a3');
assert.deepEqual(render().selected,['a0','a1','a2','a3','b','c','d']);
ready.delete('a1');assert.deepEqual(render().selected,['a','b','c','d']);
ready.delete('d');assert.deepEqual(render().selected,['root']);
ready.delete('root');assert.equal(render().covered,false);
ready.add('root');ready.add('d');assert.deepEqual(render('b').selected,['a','c','d']);
// Hysteresis and time budget do not depend on wall-clock test timing.
assert.equal(shouldRefineTerrain(260,100,false,588,20),false);
assert.equal(shouldRefineTerrain(260,100,true,588,20),true);
let time=0;const built:number[]=[];
assert.equal(buildWithinBudget([1,2,3,4],4,5,()=>time,n=>{built.push(n);time+=3;}),2);
assert.deepEqual(built,[1,2]);
console.log('Terrain coverage: cold, partial, full, eviction, culling, hysteresis and budget verified');
