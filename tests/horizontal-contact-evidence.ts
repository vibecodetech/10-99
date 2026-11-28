/**
 * File: tests/horizontal-contact-evidence.ts — bounded snapshot regression.
 * Engineering test; depends on node:assert/strict and horizontalContactEvidence.ts.
 * No IO or gameplay mutation; positive record and negative alias/clear controls.
 * Consumer validateGeometry.mjs; unreleased diagnostics, CI pending.
 */
import assert from 'node:assert/strict';
import {ContactEvidenceStore} from '../src/planet/horizontalContactEvidence.ts';
const store=new ContactEvidenceStore();
assert.equal(store.snapshot(),null);
const c={chunkId:'a',kind:'building',source:'fixture',lat:17,lon:-88,altM:1.6,baseM:1.4,topM:4};
store.record(c);c.source='changed';
assert.equal(store.snapshot()?.source,'fixture');
const copy=store.snapshot()!;copy.source='changed again';
assert.equal(store.snapshot()?.source,'fixture');
store.record({...c,chunkId:'b'});assert.equal(store.snapshot()?.chunkId,'b');
store.clear();assert.equal(store.snapshot(),null);
console.log('Horizontal contact evidence PASS');
