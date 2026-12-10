/**
 * File: tests/player-terrain-patch-review.ts — exact production micro-grid demand and candidate lifecycle.
 * L3 independent local fixture. Depends on three, nativeTerrainPatch.ts, playerTerrainPatchReview.ts,
 * terrainReviewSession.ts; registered by scripts/validateGeometry.mjs. SI metres/WGS84 degrees.
 * Independently computes WGS84 ECEF and tangent projection; uses actual 64/128 segment plane
 * layout. Checks coverage, bounded batches, mutation isolation, stale completion, supersession,
 * suspended/closed sessions, and explicit failure. No browser or live collision/visual claims.
 * R67/R70/R71 register and world-reconstruction.md. R71 reentrant lifecycle controls
 * are delegated to player-terrain-patch-lifecycle-reentry.ts. R70 tests transactional demand
 * admission, bounded indexed snapshots, invalid-input preservation and same-key retry.
 * Fail assertions propagate; no persistent mutation.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createMicroTerrainGrid} from '../src/planet/microTerrainGrid.ts';
import {buildNativeTerrainPatch} from '../src/planet/nativeTerrainPatch.ts';
import {PlayerTerrainPatchReview} from '../src/planet/playerTerrainPatchReview.ts';
import {runPlayerTerrainPatchReentryControls} from './player-terrain-patch-lifecycle-reentry.ts';
import {parseTerrainReviewConfig} from '../src/world/terrainReviewSession.ts';
const signal=new AbortController().signal;
function grid(segs:number){
 const g=segs===64||segs===128?createMicroTerrainGrid(segs===64):new THREE.PlaneGeometry(620,620,segs,segs);if(segs!==64&&segs!==128)g.rotateX(-Math.PI/2);
 const pos=g.getAttribute('position'),xz=new Float32Array(pos.count*2),legacy=new Float32Array(pos.count*3);
 for(let i=0;i<pos.count;i++){xz[i*2]=pos.getX(i);xz[i*2+1]=pos.getZ(i);legacy[i*3+1]=2;}
 if(segs===64||segs===128){
  assert.deepEqual(g.getAttribute('aMicroXZ').array,xz);
  // Exact parity against the former inline geometry constructor, including native topology.
  const old=new THREE.PlaneGeometry(620,620,segs,segs);old.rotateX(-Math.PI/2);
  assert.deepEqual(pos.array,old.getAttribute('position').array);assert.deepEqual(g.index!.array,old.index!.array);old.dispose();
 }
 g.dispose();return {xz,legacy};
}
// Independent ellipsoidal projection oracle (not engine LocalTerrainFrame or WGS84 helpers).
const rad=Math.PI/180,a=6378137,e2=6.6943799901413165e-3;
function ecef(lat:number,lon:number,h:number){const p=lat*rad,l=lon*rad,n=a/Math.sqrt(1-e2*Math.sin(p)**2);return [(n+h)*Math.cos(p)*Math.cos(l),(n+h)*Math.cos(p)*Math.sin(l),(n*(1-e2)+h)*Math.sin(p)];}
let vertices=0,maxError=0;
for(const [lat,lon,segs] of [[17.4956,-88.1864,128],[-60,179.999,64],[89,45,64],[0,0,64]]){
 const {xz,legacy}=grid(segs);const coordinates:[number,number][]=[],sizes:number[]=[];
 const h=(p:number,l:number)=>42+Math.sin(p*rad)+Math.cos(l*rad);
 const candidate=await buildNativeTerrainPatch({lat,lon,grid:xz,legacyPositions:legacy},async q=>{sizes.push(q.length);coordinates.push(...q.map(([a,b])=>[a,b] as [number,number]));return q.map(([p,l])=>h(p,l));},signal);
 assert.equal(candidate.valid,xz.length/2);assert.equal(candidate.missing,0);assert.ok(candidate.positions);assert.deepEqual(sizes,segs===128?[8192,8192,257]:[4225]);
 const origin=ecef(lat,lon,0),p=lat*rad,l=lon*rad;
 const E=[-Math.sin(l),Math.cos(l),0],U=[Math.cos(p)*Math.cos(l),Math.cos(p)*Math.sin(l),Math.sin(p)],S=[Math.sin(p)*Math.cos(l),Math.sin(p)*Math.sin(l),-Math.cos(p)];
 for(let i=0;i<coordinates.length;i++){
  const [la,lo]=coordinates[i],d=ecef(la,lo,h(la,lo)).map((v,j)=>v-origin[j]);
  [E,U,S].forEach((axis,j)=>{const expected=axis.reduce((sum,v,k)=>sum+v*d[k],0),error=Math.abs(expected-candidate.positions![i*3+j]);maxError=Math.max(maxError,error);assert.ok(error<1e-7);});vertices++;
 }
 assert.equal(legacy[1],2); // no mutation of live grid or positions
}
const {xz,legacy}=grid(2);const input={lat:17.4956,lon:-88.1864,grid:xz,legacyPositions:legacy};let negatives=0;
const reject=async(p:Promise<unknown>)=>{await assert.rejects(p);negatives++;};
assert.equal((await buildNativeTerrainPatch(input,async q=>q.map((_,i)=>i===1?null:2),signal)).positions,null);
await buildNativeTerrainPatch(input,async q=>{assert.ok(Object.isFrozen(q)&&q.every(Object.isFrozen));return q.map(()=>2);},signal);
await reject(buildNativeTerrainPatch(input,async()=>[1],signal));await reject(buildNativeTerrainPatch(input,async q=>q.map(()=>NaN),signal));
await reject(buildNativeTerrainPatch({...input,grid:Float32Array.of(NaN,0)},async()=>{throw Error('should not sample');},signal));
await reject(buildNativeTerrainPatch({...input,grid:new Float32Array(2*16642)},async()=>{throw Error('should not sample');},signal));
const stop=new AbortController();await reject(buildNativeTerrainPatch(input,async q=>{stop.abort();return q.map(()=>1);},stop.signal));
assert.equal(parseTerrainReviewConfig(undefined),null);assert.equal(parseTerrainReviewConfig(''),null);
for(const bad of ['{}','null','{"sha256":"x"}',JSON.stringify({sha256:'a'.repeat(64),bytes:0,terrainIds:['x'],geoidId:null}),JSON.stringify({sha256:'a'.repeat(64),bytes:20,terrainIds:['x','x'],geoidId:null})]){assert.throws(()=>parseTerrainReviewConfig(bad));negatives++;}
// Noncooperative synthetic sampler is deliberately held across newer demands.
let openCount=0,closes=0,calls=0,release:()=>void=()=>{};
const controller=new PlayerTerrainPatchReview(async()=>{openCount++;return {close(){closes++;},async sampleBatch(q){calls++;if(calls===1)await new Promise<void>(r=>{release=r;});return q.map(()=>calls===3?null:42);}};});
const tick=()=>new Promise<void>(r=>setTimeout(r,1));
async function until(test:()=>boolean){for(let i=0;i<100;i++){if(test())return;await tick();}throw Error('review never settled');}
controller.request('a',17,-88,xz,legacy);await until(()=>calls===1);controller.request('a',17,-88,xz,legacy);assert.equal(calls,1);
controller.request('b',17.1,-88,xz,legacy);controller.request('c',17.2,-88,xz,legacy);assert.equal(controller.status().state,'loading');assert.equal(controller.copyCandidatePositions(),null);release();
await until(()=>controller.status().state==='ready');assert.equal(calls,2);assert.equal(openCount,1);const copy=controller.copyCandidatePositions()!;copy[0]=Infinity;assert.ok(Number.isFinite(controller.copyCandidatePositions()![0]));
controller.request('d',17.3,-88,xz,legacy);await until(()=>controller.status().state==='incomplete');assert.equal(controller.copyCandidatePositions(),null);
controller.suspend();assert.equal(closes,1);assert.equal(controller.status().state,'suspended');controller.dispose();assert.equal(controller.status().state,'disposed');controller.request('after',17,-88,xz,legacy);assert.equal(openCount,1);
let finishOpen:(v:{close:()=>void;sampleBatch:(q:readonly (readonly [number,number])[])=>Promise<number[]>})=>void=()=>{};let lateClosed=0;
const late=new PlayerTerrainPatchReview(async()=>new Promise(r=>{finishOpen=r;}));late.request('pending',17,-88,xz,legacy);late.dispose();finishOpen({close(){lateClosed++;},async sampleBatch(q){return q.map(()=>3);}});await until(()=>lateClosed===1);assert.equal(late.status().state,'disposed');
const failed=new PlayerTerrainPatchReview(async()=>{throw Error('fixture admission failed');});failed.request('fail',0,0,xz,legacy);await until(()=>failed.status().state==='failed');assert.match(failed.status().detail,/fixture admission failed/);failed.dispose();
// An invalid replacement must not clear a ready candidate or poison a corrected retry.
let admissionCalls=0;
const admission=new PlayerTerrainPatchReview(async()=>({close(){},async sampleBatch(q){admissionCalls++;return q.map(()=>42);}}));
const single=Float32Array.of(0,0),singleLegacy=Float32Array.of(0,2,0);
admission.request('old',17,-88,single,singleLegacy);await until(()=>admission.status().state==='ready');
const prior=admission.copyCandidatePositions();assert.ok(prior);
const broken={length:2,get 0():number{throw Error('snapshot failure');},1:0};
assert.throws(()=>admission.request('new',18,-88,broken,singleLegacy),/snapshot failure/);negatives++;
// All malformed input fails synchronously, with no change to the ready candidate.
for(const [la,lo,badGrid,badLegacy] of [
 [91,0,single,singleLegacy],[0,181,single,singleLegacy],[NaN,0,single,singleLegacy],
 [0,0,[NaN,0],singleLegacy],[0,0,[1e40,0],singleLegacy],[0,0,[1001,0],singleLegacy],
 [0,0,[0],singleLegacy],[0,0,single,[0,Infinity,0]],[0,0,single,[0,2]],
] as const){
 assert.throws(()=>admission.request('new',la,lo,badGrid,badLegacy));negatives++;
 assert.equal(admission.status().state,'ready');assert.deepEqual(admission.copyCandidatePositions(),prior);
}
assert.equal(admissionCalls,1);assert.deepEqual(admission.copyCandidatePositions(),prior);
// ArrayLike admission is bounded by its indexed extent, not an arbitrary iterator.
const indexed={length:2,0:0,1:0,*[Symbol.iterator](){throw Error('unexpected iterator');}};
admission.request('new',18,-88,indexed,singleLegacy);await until(()=>admissionCalls===2&&admission.status().state==='ready');
assert.equal(admission.copyCandidatePositions()?.length,3);admission.dispose();
const reentryControls=await runPlayerTerrainPatchReentryControls();
console.log('PLAYER_TERRAIN_PATCH_REVIEW_PASS',JSON.stringify({vertices,maxError,negatives,reentryControls,superseded:2,opens:openCount,closes,lateClosed,completeOnly:true}));
