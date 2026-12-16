/**
 * File: tests/pocket-dimension.ts — creative schema, persistence and publication regressions.
 * Owns synthetic local catalogue fixtures; no production data or browser/GPU assertions.
 * Depends on node:assert/strict, src/pocket/pocketModel.ts, pocketStore.ts.
 * Consumer package.json test:unit. Metres; random IDs compared for inequality only.
 * Throws on any failed assertion; no network, filesystem or world mutation.
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/r249-pocket-dimension.md.
 * Status: R249 registered candidate; CHANGELOG.md.
 */
import assert from 'node:assert/strict';
import {newWorkspace,newObject,copyWorkspace,validateWorkspace,MAX_OBJECTS} from '../src/pocket/pocketModel.ts';
import {PocketStore} from '../src/pocket/pocketStore.ts';

const bytes=new Map<string,string>();
const storage={getItem:(k:string)=>bytes.get(k)??null,setItem:(k:string,v:string)=>{bytes.set(k,v);}};
const store=new PocketStore(storage);
const a=store.save(newWorkspace('Bridge','asset'));
const b=store.save(newWorkspace('Town','environment'));
assert.notEqual(a.id,b.id);
assert.equal(store.read().workspaces.length,2);
const object=newObject('box');
const modified=store.save({...a,objects:[object]});
assert.equal(modified.revision,2);
assert.deepEqual(new PocketStore(storage).read().workspaces.find(w=>w.id===a.id),modified);
assert.throws(()=>store.save(a),/Newer saved revision/);
assert.throws(()=>store.publish(a),/Save current revision/);
assert.throws(()=>store.publish(b),/empty/);
const published=store.publish(modified);
const newer=store.save({...modified,objects:[{...object,size:[10,4,6]}]});
const published2=store.publish(newer);
assert.equal(published2.version,2);
assert.deepEqual(store.read().assets[0],published);
assert.deepEqual(published.workspace.objects[0].size,[1,1,1]);
const copied=copyWorkspace(published.workspace,'Copy');
assert.notEqual(copied.id,a.id);assert.notEqual(copied.objects[0].id,object.id);
assert.equal(copied.revision,0);
assert.throws(()=>validateWorkspace({...a,objects:[object,object]}),/Duplicate/);
assert.throws(()=>validateWorkspace({...a,objects:[{...object,size:[1,0,1]}]}),/range/);
assert.throws(()=>validateWorkspace({...a,objects:[{...object,position:[NaN,0,0]}]}),/range/);
assert.throws(()=>validateWorkspace({...a,objects:[{...object,color:'url(https://invalid.example)'}]}),/color/);
assert.throws(()=>validateWorkspace({...a,objects:Array(MAX_OBJECTS+1).fill(object)}),/limit/);
assert.throws(()=>validateWorkspace({...a,schema:2}),/schema/);
assert.throws(()=>new PocketStore({getItem:()=>'{',setItem:()=>{throw Error('unexpected write');}}).read());
const failure=new PocketStore({getItem:storage.getItem,setItem:()=>{throw Error('quota');}});
assert.throws(()=>failure.save(newer),/quota/);
assert.deepEqual(store.read().workspaces.find(w=>w.id===a.id),newer);
store.remove(newer.id,newer.revision);
assert.equal(store.read().workspaces.length,1);
assert.equal(store.read().assets.length,2);
assert.throws(()=>store.save(newer),/no longer exists/);
console.log('Pocket Dimension schema, isolation, save conflict, immutable publication and failure controls PASS');
