/**
 * File: tests/pocket-pointer.ts — selection gesture state regression.
 * Owns synthetic pointer sequences; no DOM/GPU or Earth state.
 * Depends on node:assert/strict and src/pocket/pocketPointer.ts; consumer package.json test:unit.
 * Deterministic CSS pixel coordinates; failures throw. No external side effects.
 * Knowledge: artifacts/r252-pocket-release.md. Status: R252 candidate.
 */
import assert from 'node:assert/strict';
import {PocketPointer,type PointerSample} from '../src/pocket/pocketPointer.ts';
const p=new PocketPointer();
const event=(x=0,y=0,id=1,primary=true,button=0):PointerSample=>({pointerId:id,isPrimary:primary,button,clientX:x,clientY:y});
// A normal click and small jitter are admitted; the exact threshold is inclusive.
p.down(event());assert.equal(p.up(event(4,0)),true);
p.down(event());p.move(event(2,1));assert.equal(p.up(event(1,2)),true);
// A drag that returns to its starting pixel is still a drag.
p.down(event());p.move(event(20));p.move(event());assert.equal(p.up(event()),false);
p.down(event());assert.equal(p.up(event(5)),false);
// Pinch gestures cannot become a click when either finger lifts first.
for(const first of [1,2]){
  p.down(event());p.down(event(10,0,2,false));
  assert.equal(p.up(event(0,0,first,first===1)),false);
  const other=3-first;assert.equal(p.up(event(0,0,other,other===1)),false);
}
p.down(event(0,0,1,true,2));assert.equal(p.up(event(0,0,1,true,2)),false);
p.down(event(0,0,2,false));assert.equal(p.up(event(0,0,2,false)),false);
p.down(event());p.cancel(1);assert.equal(p.up(event()),false);
p.down(event());p.reset();assert.equal(p.up(event()),false);
assert.equal(p.up(event()),false);
p.down(event());assert.equal(p.up(event()),true);
console.log('Pocket pointer PASS: click/jitter, returned drag, endpoint drag, both pinch lift orders, secondary/nonprimary, cancellation, reset, orphan release, recovery');
