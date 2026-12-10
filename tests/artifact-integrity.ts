/** Verify content hashing, not just manifest metadata. */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {verifyBytes,verifyJsonPayload} from '../src/world/artifactIntegrity.ts';
const item = {id:'chunk',roads:[1,2,3]};
const expected = createHash('sha256').update(JSON.stringify(item)).digest('hex');
assert.equal(await verifyJsonPayload(item,expected),true);
assert.equal(await verifyJsonPayload({...item,roads:[1,2]},expected),false);
assert.equal(await verifyJsonPayload(item,''),false);
assert.equal(await verifyJsonPayload(null,expected),false);
assert.equal(await verifyBytes(new TextEncoder().encode('wrong').buffer,expected),false);
console.log('Artifact integrity positive and negative controls passed');
