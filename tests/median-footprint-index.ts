/**
 * File: tests/median-footprint-index.ts — exact bounded obstacle query parity.
 * Node assert; consumer scripts/validateGeometry.mjs. Depends on
 * medianFootprintIndex.ts and medianRoadFootprint.ts (types).
 * Local east/south metres; deterministic synthetic bounds and brute-force
 * reference. Oversized footprints/queries, duplicates, negative coordinates,
 * inclusive boundary contact and invalid input. No browser timing claim.
 * Knowledge core-dependencies.md; CHANGELOG v0.1.99.
 */
import assert from 'node:assert/strict';
import {MedianFootprintIndex,type FootprintBounds} from '../src/planet/medianFootprintIndex.ts';
import type {RoadTopFootprint} from '../src/planet/medianRoadFootprint.ts';
function footprint(b:FootprintBounds,i:number):RoadTopFootprint{
 return {...b,roadId:String(i),ux:1,uz:0,tri:[{x:b.minX,z:b.minZ,y:0},{x:b.maxX,z:b.minZ,y:0},{x:b.maxX,z:b.maxZ,y:0}]};
}
const all=Array.from({length:1500},(_,i)=>footprint({minX:i*7-5000,maxX:i*7-4976,minZ:Math.sin(i*.3)*50,maxZ:Math.sin(i*.3)*50+24},i));
all.push(footprint({minX:-1e6,maxX:1e6,minZ:-1e6,maxZ:1e6},all.length));
all.push(footprint({minX:-24,maxX:0,minZ:-24,maxZ:0},all.length));
const index=new MedianFootprintIndex(all);
let count=0;
for(const q of [{minX:0,maxX:24,minZ:0,maxZ:24},{minX:-1e6,maxX:1e6,minZ:-1e6,maxZ:1e6},{minX:999900,maxX:1000000,minZ:999900,maxZ:1000000},...Array.from({length:100},(_,i)=>({minX:i*100-5000,maxX:i*100-4960,minZ:-15,maxZ:15}))]){
 const expected=all.filter(b=>b.minX<=q.maxX&&b.maxX>=q.minX&&b.minZ<=q.maxZ&&b.maxZ>=q.minZ);
 assert.deepEqual(index.query(q),expected);count++;
}
assert.throws(()=>index.query({minX:NaN,maxX:1,minZ:0,maxZ:1}),RangeError);
assert.throws(()=>index.query({minX:5,maxX:1,minZ:0,maxZ:1}),RangeError);
assert.throws(()=>new MedianFootprintIndex([footprint({minX:0,maxX:Infinity,minZ:0,maxZ:1},0)]),RangeError);
console.log('Bounded median footprint index: '+count+' exact ordered brute-force parity queries, oversized and invalid bounds controls PASS');
