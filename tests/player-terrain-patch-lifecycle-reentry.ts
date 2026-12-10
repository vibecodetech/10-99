/**
 * File: tests/player-terrain-patch-lifecycle-reentry.ts — synchronous lifecycle reentry controls.
 * L3 regression, owns isolated synthetic sessions and single-point WGS84 test demand.
 * Depends on node:assert/strict and src/planet/playerTerrainPatchReview.ts;
 * consumed by tests/player-terrain-patch-review.ts (existing registered suite).
 * Public runPlayerTerrainPatchReentryControls. Degrees and local metres; exact
 * callback order, sample identity, terminal state and resource retirement checks.
 * No network, renderer, persistence, real-world survey, physical mesh or gameplay acceptance.
 * Timed polling detects unsettled promises as failures; deterministic callback witnesses.
 * R71 Master Repair Register, R67–R70 review lifecycle. Candidate regression.
 */
import assert from 'node:assert/strict';
import {PlayerTerrainPatchReview} from '../src/planet/playerTerrainPatchReview.ts';

const grid=Float32Array.of(0,0),legacy=Float32Array.of(0,2,0);
/** Bounded polling is only a test synchronization mechanism, never engine retry. */
async function until(test:()=>boolean):Promise<void>{
 for(let i=0;i<150;i++){
  if(test())return;
  await new Promise<void>(resolve=>setTimeout(resolve,2));
 }
 throw Error('Reentrant player terrain review did not settle');
}
/** A single zero-offset grid point projects along the local ellipsoid normal. */
function expectHeight(controller:PlayerTerrainPatchReview,height:number):void{
 const positions=controller.copyCandidatePositions();assert.ok(positions);
 assert.ok(Math.abs(positions[1]-height)<1e-7,'published candidate must be the newest requested height');
}
/** Exercise real controller lifecycle via session callbacks, not direct private-field mutation. */
export async function runPlayerTerrainPatchReentryControls():Promise<number>{
 let checks=0;
 // Accessor callbacks can supersede the input snapshot before it is published.
 for(const action of ['dispose','suspend'] as const){
  let samples=0;
  const controller=new PlayerTerrainPatchReview(async()=>({close(){},async sampleBatch(q){samples++;return q.map(()=>42);}}));
  controller.request('old',0,0,grid,legacy);await until(()=>controller.status().state==='ready');
  controller.request('outer',0,0,{length:2,get 0(){controller[action]();return 0;},1:0},legacy);
  assert.equal(controller.status().state,action==='dispose'?'disposed':'suspended');
  assert.equal(controller.copyCandidatePositions(),null);assert.equal(samples,1);controller.dispose();checks++;
 }
 // Newest admitted request wins, even if it arrives within an older accessor.
 {
  const seen:number[]=[];
  const controller=new PlayerTerrainPatchReview(async()=>({close(){},async sampleBatch(q){seen.push(q[0][0]);return q.map(([lat])=>lat);}}));
  controller.request('old',1,0,grid,legacy);await until(()=>controller.status().state==='ready');
  controller.request('outer',2,0,{length:2,get 0(){controller.request('inner',3,0,grid,legacy);return 0;},1:0},legacy);
  await until(()=>controller.status().state==='ready');assert.deepEqual(seen,[1,3]);expectHeight(controller,3);controller.dispose();checks++;
 }
 // Abort events run synchronously and can admit a newer demand inside cancellation.
 {
  const seen:number[]=[];
  const controller=new PlayerTerrainPatchReview(async()=>({close(){},async sampleBatch(q,signal){
   const lat=q[0][0];seen.push(lat);
   if(lat===1)await new Promise<void>(resolve=>signal.addEventListener('abort',()=>{controller.request('inner',3,0,grid,legacy);resolve();},{once:true}));
   return q.map(([v])=>v);
  }}));
  controller.request('old',1,0,grid,legacy);await until(()=>seen.length===1);
  controller.request('outer',2,0,grid,legacy);await until(()=>controller.status().state==='ready');
  assert.deepEqual(seen,[1,3]);expectHeight(controller,3);controller.dispose();checks++;
 }
 // Terminal disposal must be visible before a closing session can request work.
 {
  let closes=0,samples=0;
  const controller=new PlayerTerrainPatchReview(async()=>({close(){closes++;controller.request('resurrect',1,0,grid,legacy);},async sampleBatch(q){samples++;return q.map(()=>42);}}));
  controller.request('old',0,0,grid,legacy);await until(()=>controller.status().state==='ready');controller.dispose();
  await new Promise<void>(resolve=>setTimeout(resolve,10));
  assert.equal(controller.status().state,'disposed');assert.equal(samples,1);assert.equal(closes,1);checks++;
 }
 // During suspension a deliberate newer request may run only after old session retirement.
 {
  let opens=0,closes=0;
  const controller=new PlayerTerrainPatchReview(async()=>{opens++;return {close(){closes++;if(closes===1)controller.request('new',3,0,grid,legacy);},async sampleBatch(q){return q.map(([v])=>v);}};});
  controller.request('old',1,0,grid,legacy);await until(()=>controller.status().state==='ready');controller.suspend();
  await until(()=>controller.status().state==='ready');assert.equal(opens,2);expectHeight(controller,3);controller.dispose();assert.equal(closes,2);checks++;
 }
 // Nested suspension must not retire the same session twice.
 {
  let closes=0;
  const controller=new PlayerTerrainPatchReview(async()=>({close(){closes++;if(closes===1)controller.suspend();},async sampleBatch(q){return q.map(()=>42);}}));
  controller.request('old',0,0,grid,legacy);await until(()=>controller.status().state==='ready');controller.suspend();
  assert.equal(closes,1);assert.equal(controller.status().state,'suspended');controller.dispose();checks++;
 }
 // A failing sampler plus a failing close must report both, not leak an unhandled worker rejection.
 {
  const controller=new PlayerTerrainPatchReview(async()=>({close(){throw Error('close witness');},async sampleBatch(){throw Error('sample witness');}}));
  controller.request('failure',0,0,grid,legacy);await until(()=>controller.status().state==='failed');
  assert.match(controller.status().detail,/sample witness.*close witness/);controller.dispose();checks++;
 }
 return checks;
}
