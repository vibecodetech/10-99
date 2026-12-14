/**
 * File: tests/construction-coordinate-lru.ts — exact coordinate residency oracle.
 * Engineering CPU test; owns deterministic input pairs and an independent
 * decimal-string LRU reference, not physical source, runtime or GPU data.
 * Depends on node:assert/strict, constructionCoordinateLru.ts,
 * constructionElevationMemo.ts; consumer scripts/validateGeometry.mjs.
 * Units WGS84 degrees and metres, exact IEEE-754 values. No IO or timing gate.
 * Invariants: retain exact key semantics, LRU order, count and row/link ownership;
 * invalid inputs fail explicitly. Reference tests include signed zero, extreme
 * finite values, adjacent doubles, replacement, clear, eviction and revision.
 * R202 verifies singleton/promoted rows and owner eviction without changing
 * the independent string-key oracle. KB r191-release-audit.md, r202-release-audit.md.
 * CHANGELOG v0.1.149-alpha; scoped CPU regression.
 */
import assert from 'node:assert/strict';
import {ConstructionCoordinateLru} from '../src/planet/constructionCoordinateLru.ts';
import {RevisionElevationMemo} from '../src/planet/constructionElevationMemo.ts';
let checks=0,seed=0x12345678;
const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
const coordinates=[0,-0,Number.MIN_VALUE,-Number.MIN_VALUE,17.5,17.500000000000004,-88.2,-88.20000000000002,90,-90,180,-180,Number.MAX_VALUE,-Number.MAX_VALUE];
// Independent string-key reference preserves R190 semantics. Probe a mix of
// repeated latitudes, adjacent floats, and churn across distinct rows.
for(const capacity of [1,2,7,32,128]){
 const cache=new ConstructionCoordinateLru(capacity),reference=new Map<string,number>();
 for(let i=0;i<10000;i++){
  const lat=coordinates[next()%coordinates.length],lon=coordinates[(next()>>>8)%coordinates.length];
  const key=lat+':'+lon,action=(next()>>>16)%13;
  if(action===0){cache.clear();reference.clear();}
  else if(action<6){
   const expected=reference.get(key);assert.ok(Object.is(cache.get(lat,lon),expected));checks++;
   if(expected!==undefined){reference.delete(key);reference.set(key,expected);}
  }else{
   const value=i%17===0?-0:i/17;
   cache.set(lat,lon,value);
   if(reference.has(key))reference.delete(key);else if(reference.size===capacity)reference.delete(reference.keys().next().value!);
   reference.set(key,value);
  }
  // Independently inspect storage membership: every linked entry is also in
  // exactly one row, no empty rows or orphaned links survive eviction/clear.
  type Entry={lat:number;lon:number;value:number;older:Entry|null;newer:Entry|null};
  const internals=cache as unknown as {rows:Map<number,Entry|Map<number,Entry>>;oldest:Entry|null;newest:Entry|null};
  const order:string[]=[];let prior:Entry|null=null;
  for(let e=internals.oldest;e;e=e.newer){assert.equal(e.older,prior);const row=internals.rows.get(e.lat);assert.equal(row instanceof Map?row.get(e.lon):row,e);order.push(e.lat+':'+e.lon);assert.ok(order.length<=capacity);prior=e;}
  assert.equal(internals.newest,prior);assert.deepEqual(order,[...reference.keys()]);
  assert.equal(cache.size,reference.size);assert.ok(cache.size<=capacity);
  assert.equal([...internals.rows.values()].reduce((n,row)=>{if(row instanceof Map){assert.ok(row.size>0);return n+row.size;}return n+1;},0),cache.size);checks++;
 }
}
// Explicit representation and eviction witnesses complement the independent oracle.
const adaptive=new ConstructionCoordinateLru(2);
const rows=Reflect.get(adaptive,'rows') as Map<number,unknown>;
adaptive.set(-0,1,11);assert.ok(!(rows.get(0) instanceof Map));
adaptive.set(0,2,22);assert.ok(rows.get(0) instanceof Map);
assert.equal(adaptive.get(0,1),11);adaptive.set(1,3,33);
assert.equal(adaptive.get(0,2),undefined);assert.equal(adaptive.get(-0,1),11);
adaptive.set(0,4,44);assert.equal(adaptive.get(1,3),undefined);assert.equal(adaptive.get(0,4),44);
const single=new ConstructionCoordinateLru(1);single.set(2,1,1);single.set(2,2,2);
assert.equal(single.get(2,1),undefined);assert.equal(single.get(2,2),2);
assert.ok(!(Reflect.get(single,'rows').get(2) instanceof Map));
// Invalid input and capacity controls must fail rather than silently drop data.
for(const n of [0,-1,.5,Infinity,NaN,Number.MAX_SAFE_INTEGER+1])assert.throws(()=>new ConstructionCoordinateLru(n));
const cache=new ConstructionCoordinateLru(1);assert.throws(()=>cache.get(NaN,0));assert.throws(()=>cache.set(0,Infinity,1));assert.throws(()=>cache.set(0,0,NaN));assert.equal(cache.size,0);
// Actual revision-scoped consumer must discard old numeric keys and never
// cache a failed nonfinite source result. Signed-zero value remains observable.
let revision=0,calls=0,invalid=false;
const memo=new RevisionElevationMemo({getElevationRevision:()=>revision,sampleElevation:()=>{calls++;return invalid?NaN:revision===0?-0:revision;}},2);
assert.ok(Object.is(memo.sampleElevation(0,-0),-0));assert.ok(Object.is(memo.sampleElevation(-0,0),-0));assert.equal(calls,1);
revision++;invalid=true;assert.throws(()=>memo.sampleElevation(0,0));assert.equal(memo.size,0);
invalid=false;assert.equal(memo.sampleElevation(0,0),1);assert.equal(calls,3);assert.equal(memo.size,1);
console.log(JSON.stringify({status:'PASS',operationControls:checks,capacities:5,adaptiveControls:10,invalidControls:9,revisionControls:7}));
