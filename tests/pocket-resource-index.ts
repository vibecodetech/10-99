/**
 * File: tests/pocket-resource-index.ts — resource ownership regression.
 * Depends on src/pocket/pocketResourceIndex.ts, pocketModel.ts and node:assert/strict.
 * Consumer package.json test:unit; synthetic adapter counters, no GPU performance claim.
 * Deterministic expectations; IDs fixed, local metres, no filesystem/network effects.
 * Knowledge: artifacts/r251-pocket-audit.md. Status: R251 uncommitted.
 */
import assert from 'node:assert/strict';
import {PocketResourceIndex} from '../src/pocket/pocketResourceIndex.ts';
import {newObject} from '../src/pocket/pocketModel.ts';
let created=0,updated=0,removed=0;
const index=new PocketResourceIndex({create:()=>({serial:++created}),update:()=>{updated++;},remove:()=>{removed++;}});
const objects=Array.from({length:500},(_,i)=>({...newObject('box'),id:'object-'+i}));
index.sync(objects,false);assert.equal(created,500);assert.equal(updated,0);
const first=index.get('object-0'),second=index.get('object-1');
index.sync(objects,false);assert.equal(updated,0);assert.equal(created,500);
const changed=objects.map((o,i)=>i===0?{...o,position:[2,3,4] as [number,number,number]}:o);
index.sync(changed,false);assert.equal(updated,1);assert.equal(created,500);assert.equal(removed,0);assert.equal(index.get('object-0'),first);
index.sync(changed,true);assert.equal(updated,501);assert.equal(created,500);
const replacement=changed.map((o,i)=>i===0?{...o,shape:'sphere' as const}:o);
index.sync(replacement,true);assert.equal(created,501);assert.equal(removed,1);assert.notEqual(index.get('object-0'),first);assert.equal(index.get('object-1'),second);
assert.throws(()=>index.sync([replacement[0],replacement[0]],false),/Duplicate/);
assert.throws(()=>index.sync([{...replacement[0],size:[0,1,1]}],false),/range/);
assert.equal(created,501);assert.equal(removed,1);assert.equal(updated,501);
index.sync(replacement.slice(0,499),true);assert.equal(removed,2);assert.equal(index.get('object-499'),undefined);
index.clear();assert.equal(removed,501);index.clear();assert.equal(removed,501);
console.log('Pocket resource index PASS: 500 objects, one update, no-op, wireframe, replacement, deletion, invalid admission, idempotent cleanup');
