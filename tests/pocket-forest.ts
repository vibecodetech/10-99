/**
 * File: tests/pocket-forest.ts — recipe, layout and persistence regression.
 * Depends on node:assert/strict, generated/recipe.ts, forestLayout.ts, pocketModel.ts, pocketStore.ts.
 * Consumer package.json test:unit. Synthetic local metres, no browser/GPU or Earth writes.
 * Knowledge: artifacts/r253-forest.md. Status: R253 candidate.
 */
import assert from 'node:assert/strict';
import {defaultForest,validateRecipe,forestLimits} from '../src/pocket/generated/recipe.ts';
import {ACRE_SIDE,TERRAIN_SEGMENTS,forestLayout,surfaceHeight,terrainHeight,trailFactor} from '../src/pocket/generated/forestLayout.ts';
import {newForestObject,newObject,newWorkspace,validateWorkspace,copyWorkspace} from '../src/pocket/pocketModel.ts';
import {PocketStore} from '../src/pocket/pocketStore.ts';
const recipe=defaultForest(),layout=forestLayout(recipe);
assert.ok(Math.abs(ACRE_SIDE**2-4046.8564224)<1e-9);
assert.deepEqual(layout,forestLayout(recipe));
assert.notDeepEqual(layout.trees,forestLayout({...recipe,seed:recipe.seed+1}).trees);
assert.deepEqual(layout.trees,forestLayout({...recipe,grass:0}).trees);
let sites=0;
for(const key of Object.keys(forestLimits) as (keyof typeof forestLimits)[]){
  assert.ok(layout[key].length<=forestLimits[key]);assert.ok(layout[key].length>0);
  for(const s of layout[key]){
    assert.ok(Math.abs(s.x)<=ACRE_SIDE/2&&Math.abs(s.z)<=ACRE_SIDE/2);
    assert.equal(s.y,surfaceHeight(s.x,s.z));assert.ok(Number.isFinite(s.y));
    if(key!=='puddles')assert.ok(trailFactor(s.x,s.z)>=(key==='grass'?.35:.75));sites++;
  }
}
const step=ACRE_SIDE/TERRAIN_SEGMENTS;
for(let i=0;i<=TERRAIN_SEGMENTS;i+=8)for(let j=0;j<=TERRAIN_SEGMENTS;j+=8){
  const x=-ACRE_SIDE/2+i*step,z=-ACRE_SIDE/2+j*step;
  assert.ok(Math.abs(surfaceHeight(x,z)-terrainHeight(x,z))<1e-10);
}
for(const bad of [{...recipe,id:'unknown'},{...recipe,seed:-1},{...recipe,trees:43},{...recipe,grass:28001},{...recipe,rocks:1.1},{...recipe,bamboo:NaN},null])assert.throws(()=>validateRecipe(bad));
assert.throws(()=>surfaceHeight(100,0));
const object=newForestObject(),w=validateWorkspace({...newWorkspace('Forest','environment'),objects:[object,newObject('box')]});
assert.throws(()=>validateWorkspace({...w,kind:'asset'}));
assert.throws(()=>validateWorkspace({...w,objects:[object,newForestObject()]}));
assert.throws(()=>validateWorkspace({...w,objects:[{...object,size:[5,1,1]}]}));
assert.throws(()=>validateWorkspace({...w,objects:[{...newObject('box'),recipe}]}));
const bytes=new Map<string,string>(),store=new PocketStore({getItem:k=>bytes.get(k)??null,setItem:(k,v)=>{bytes.set(k,v);}});
const saved=store.save(w),snapshot=store.publish(saved),copy=copyWorkspace(saved,'Copy');
assert.deepEqual(store.read().workspaces[0],saved);assert.deepEqual(snapshot.workspace.objects[0].recipe,recipe);
assert.deepEqual(copy.objects[0].recipe,recipe);assert.notEqual(copy.objects[0].id,object.id);
assert.equal(forestLayout({...recipe,trees:0,grass:0}).trees.length,0);
console.log('Pocket forest PASS:',JSON.stringify(Object.fromEntries(Object.entries(layout).map(([k,v])=>[k,v.length]))),sites,'grounded sites; deterministic recipe, bounds, persistence and rejection controls');
