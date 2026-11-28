/** Fixed-step scheduling regression; no renderer or external packages required. */
import assert from 'node:assert/strict';
import {FixedStepClock} from '../src/character/fixedStepClock.ts';
for (const fps of [4, 15, 30, 60, 120]) {
  const clock = new FixedStepClock();
  let steps = 0;
  for (let i = 0; i < fps * 4; i++) steps += clock.advance(1 / fps);
  assert.equal(steps, 240, 'four seconds at ' + fps + ' FPS');
  assert.ok(Math.abs(clock.simulatedSeconds - 4) < 1e-9);
  assert.equal(clock.droppedSeconds, 0);
}
const overload = new FixedStepClock();
assert.equal(overload.advance(1), 15);
assert.equal(overload.droppedSeconds, 0.75);
assert.equal(overload.advance(Number.NaN), 0);
assert.equal(overload.advance(-1), 0);
console.log('Fixed-step scheduling regression passed');
