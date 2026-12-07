/**
 * File: tests/atlas-travel-gate.ts — real atlas request lifecycle regression.
 * Depends on src/ui/atlasTravelGate.ts; scripts/validateGeometry.mjs consumer.
 * UI callback instrumentation only, not physical spawn. No coordinates altered.
 * Tests pending exclusivity, false result, rejection, success and retry; errors fail test.
 * Knowledge gameplay.md, validation.md; R101 candidate.
 */
import assert from 'node:assert/strict';
import {AtlasTravelGate} from '../src/ui/atlasTravelGate.ts';
const events:string[]=[];
let finish:(result:boolean)=>void=()=>{throw Error('Missing pending request');};
const gate=new AtlasTravelGate(busy=>events.push(`busy:${busy}`),()=>events.push('close'),error=>events.push(String(error)));
const action=()=>{events.push('action');return new Promise<boolean>(resolve=>{finish=resolve;});};
// A second click must not dispatch while the first request owns the modal.
const first=gate.run(action);assert.ok(gate.isPending());await gate.run(action);assert.deepEqual(events,['busy:true','action']);
finish(false);await first;assert.equal(gate.isPending(),false);assert.deepEqual(events.splice(0),['busy:true','action','busy:false']);
// A rejected callback cannot strand the busy modal or claim successful travel.
await gate.run(async()=>{throw Error('injected');});assert.deepEqual(events.splice(0),['busy:true','Error: injected','busy:false']);assert.ok(!gate.isPending());
// Only success releases the modal, and only after busy state has cleared.
const retry=gate.run(action);finish(true);await retry;assert.deepEqual(events,['busy:true','action','busy:false','close']);assert.ok(!gate.isPending());
// Disposal is not cancellation of IO; it prevents obsolete UI callbacks.
for(const fail of [false,true]){
 const lateEvents:string[]=[];let settle!:()=>void;
 const retiring=new AtlasTravelGate(busy=>lateEvents.push(`busy:${busy}`),()=>lateEvents.push('close'),()=>lateEvents.push('error'));
 const late=retiring.run(()=>new Promise<boolean>((resolve,reject)=>{settle=()=>fail?reject(Error('late')):resolve(true);}));
 retiring.dispose();retiring.dispose();settle();await late;
 await retiring.run(async()=>{lateEvents.push('unexpected');return true;});
 assert.deepEqual(lateEvents,['busy:true','busy:false']);assert.ok(!retiring.isPending());
}
console.log('Atlas travel gate PASS: pending exclusivity, failed preparation, exception recovery and successful close');
