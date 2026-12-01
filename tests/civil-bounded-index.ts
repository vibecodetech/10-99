/**
 * File: tests/civil-bounded-index.ts — finite civil broad-phase parity.
 * Node assert, finiteBoundsIndex.ts; consumer validateGeometry.mjs.
 * Local metres; deterministic synthetic exact inclusive AABB controls.
 * No profiling or browser acceptance. Changelog v0.1.100.
 */
import assert from 'node:assert/strict';
import {FiniteBoundsIndex,type FiniteBounds} from '../src/planet/finiteBoundsIndex.ts';
const entries=Array.from({length:180},(_,i)=>({id:i,minX:(i%15)*13-80,maxX:(i%15)*13-74,minZ:Math.floor(i/15)*19-100,maxZ:Math.floor(i/15)*19-90}));
entries.push({id:180,minX:-1e6,maxX:1e6,minZ:-1e6,maxZ:1e6});
const index=new FiniteBoundsIndex(entries);
const overlaps=(a:FiniteBounds,b:FiniteBounds)=>a.minX<=b.maxX&&a.maxX>=b.minX&&a.minZ<=b.maxZ&&a.maxZ>=b.minZ;
const queries:FiniteBounds[]=[...entries,{minX:-2e6,maxX:2e6,minZ:-2e6,maxZ:2e6},{minX:-80,maxX:-80,minZ:-100,maxZ:-100}];
for(const q of queries)assert.deepEqual(index.query(q),entries.filter(v=>overlaps(v,q)));
assert.throws(()=>index.query({minX:NaN,maxX:1,minZ:0,maxZ:1}),RangeError);
assert.throws(()=>new FiniteBoundsIndex([{minX:2,maxX:1,minZ:0,maxZ:1}]),RangeError);
console.log('Civil bounds: '+queries.length+' indexed versus exact scan queries PASS');
