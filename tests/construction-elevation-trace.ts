/**
 * File: tests/construction-elevation-trace.ts — frozen-reference dependency trace regression.
 * Owns synthetic finite coordinates, source counters and comparison snapshots; no real terrain,
 * renderer, permanent data or deployment. Depends on node:assert/strict and
 * ../src/planet/constructionElevationTrace.ts; consumer scripts/validateGeometry.mjs.
 * Reference reproduces R193 string-key admission (blob 4e45ea9ab03523bdbbf0ee9334381e0c7e55c098).
 * WGS84 degree pairs, metres ASL; deterministic seed, first-seen order, Object.is elevations.
 * Rejects lost/reordered dependencies, incorrect overflow, signed-zero drift and post-seal mutation.
 * Knowledge r194-elevation-trace-audit.md; CHANGELOG pending R196; staged CPU regression only.
 */
import assert from 'node:assert/strict';
import {createConstructionElevationTrace,elevationTraceChanged} from '../src/planet/constructionElevationTrace.ts';
type Sample=readonly[number,number,number];
/** Independent frozen string-key reference; no revised lookup calls. */
function reference(capacity:number){
 const values=new Map<string,Sample>();let overflow=false;
 return {record(a:number,b:number,h:number){
  if(!Number.isFinite(a)||!Number.isFinite(b))throw Error('Nonfinite construction sample coordinate');
  const key=a+':'+b;
  if(!Number.isFinite(h))throw Error('Nonfinite traced elevation at '+key);
  const old=values.get(key);
  if(old){if(!Object.is(old[2],h))throw Error('Elevation changed during synchronous construction: '+key);return;}
  if(values.size>=capacity){overflow=true;return;}values.set(key,[a,b,h]);
 },finish(){return {samples:[...values.values()],overflow};}};
}
let seed=0x4f8a19ce;
function next(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;}
function capture(fn:()=>void){try{fn();return null;}catch(e){return (e as Error).message;}}
let controls=0;
// Exercise both singleton and promoted rows, duplicate pairs, saturation and exact ordering.
for(const cap of [1,2,17,257,50000]){
 const source={sampleElevation:(a:number,b:number)=>a+b};
 const actual=createConstructionElevationTrace(source,cap),expected=reference(cap);
 for(let i=0;i<25000;i++){
  const a=(next()%251-125)/1000,b=(next()%83-41)/1000;
  const h=(i%19===0)?a+b+1:a+b;
  assert.equal(capture(()=>actual.record(a,b,h)),capture(()=>expected.record(a,b,h)));controls++;
 }
 // Distinct first-seen latitudes, then late promotion: row order must not group the snapshot.
 for(let i=0;i<30000;i++){
  const a=i/10000,b=i%2===0?1:2;
  assert.equal(capture(()=>actual.record(a,b,a+b)),capture(()=>expected.record(a,b,a+b)));controls++;
 }
 const result=actual.finish();assert.deepEqual(result,expected.finish());
 assert.throws(()=>actual.finish(),/already sealed/);
 actual.record(NaN,NaN,NaN);assert.deepEqual(result,expected.finish());
}
// Negative and positive zero coordinates are the same key, but first sample bits and heights survive.
const zero=createConstructionElevationTrace({sampleElevation:()=>-0},3);
zero.record(-0,0,-0);zero.record(0,-0,-0);
assert.throws(()=>zero.record(0,0,0),/Elevation changed/);
zero.record(1,2,3);zero.record(0,4,5);
assert.throws(()=>zero.record(1,2,4),/Elevation changed/);
zero.record(9,9,9);const snapshot=zero.finish();
assert.deepEqual(snapshot,{samples:[[-0,0,-0],[1,2,3],[0,4,5]],overflow:true});
let calls=0;assert.equal(elevationTraceChanged(snapshot,{sampleElevation:()=>{calls++;return 0;}}),true);assert.equal(calls,0);
// Exact invalidation, source evaluation after sealing, and no hidden source call on direct record.
const source={sampleElevation:(a:number,b:number)=>{calls++;return a+b;}};
const trace=createConstructionElevationTrace(source);trace.record(1,2,3);assert.equal(calls,0);
assert.equal(trace.sampleElevation(2,3),5);assert.equal(calls,1);const sealed=trace.finish();
assert.equal(trace.sampleElevation(9,8),17);assert.equal(calls,2);
assert.deepEqual(sealed.samples,[[1,2,3],[2,3,5]]);
assert.equal(elevationTraceChanged(sealed,source),false);assert.equal(calls,4);
assert.equal(elevationTraceChanged(sealed,{sampleElevation:(a,b)=>a+b+Number.EPSILON*4}),true);
// Invalid inputs are rejected before admission, even at capacity; failed source calls propagate.
const invalid=createConstructionElevationTrace({sampleElevation:()=>{throw Error('source failure');}},1);
invalid.record(0,0,0);
for(const [a,b,h] of [[NaN,0,0],[0,Infinity,0],[0,0,NaN],[9,9,Infinity]])assert.throws(()=>invalid.record(a,b,h));
assert.throws(()=>invalid.sampleElevation(1,1),/source failure/);
assert.deepEqual(invalid.finish(),{samples:[[0,0,0]],overflow:false});
for(const cap of [0,-1,1.5,NaN,Infinity])assert.throws(()=>createConstructionElevationTrace(source,cap));
console.log(JSON.stringify({status:'PASS',referenceOperations:controls,capacities:5,orderedSnapshots:5,exactInvalidation:true,sealed:true}));
