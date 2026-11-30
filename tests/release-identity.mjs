/**
 * Purpose: regression fixtures for release checkout/Cloudflare SHA parity.
 * No network, filesystem mutation or deployment; executed by test:unit.
 */
import assert from 'node:assert/strict';
import {validateBuildCommit} from '../scripts/validateBuildCommit.mjs';
const sha='a'.repeat(40);
assert.equal(validateBuildCommit(sha,[sha.toUpperCase(),undefined]),sha);
assert.equal(validateBuildCommit(sha,[]),sha);
for(const metadata of [['b'.repeat(40)],[''],['bad'],[sha,'b'.repeat(40)]])
  assert.throws(()=>validateBuildCommit(sha,metadata));
assert.throws(()=>validateBuildCommit('bad',[]));
console.log('Release identity regression PASS');
