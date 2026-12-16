/**
 * File: tests/pocket-forest-geometry.ts — actual Three.js generated geometry regression.
 * Depends on three, generated/registry.ts, forestLayout.ts, recipe.ts, pocketObjectScene.ts,
 * pocketSceneResources.ts and pocketModel.ts. Consumer package.json test:unit.
 * No WebGL/browser/GLB assumptions. Local metric geometry, deterministic; failures throw.
 * Knowledge: artifacts/r253-forest.md. Status: R253 candidate; hosted execution required.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildGenerated} from '../src/pocket/generated/registry.ts';
import {defaultForest} from '../src/pocket/generated/recipe.ts';
import {forestLayout,ACRE_SIDE,surfaceHeight} from '../src/pocket/generated/forestLayout.ts';
import {newForestObject} from '../src/pocket/pocketModel.ts';
import {createObjectScene,applyObjectScene} from '../src/pocket/pocketObjectScene.ts';
import {disposeSceneResources} from '../src/pocket/pocketSceneResources.ts';
const recipe=defaultForest(),layout=forestLayout(recipe),root=buildGenerated(recipe);
root.updateMatrixWorld(true);
const terrain=root.getObjectByName('Terrain and winding trail');
assert.ok(terrain instanceof THREE.Mesh);
const ray=new THREE.Raycaster();let probes=0;
for(let x=-30;x<=30;x+=5)for(let z=-30;z<=30;z+=5){
  ray.set(new THREE.Vector3(x,20,z),new THREE.Vector3(0,-1,0));
  const hit=ray.intersectObject(terrain,false)[0];assert.ok(hit,'Missing terrain ray');
  assert.ok(Math.abs(hit.point.y-surfaceHeight(x,z))<.001,'Terrain/support mismatch');probes++;
}
const bounds=new THREE.Box3().setFromObject(terrain);
assert.ok(Math.abs(bounds.max.x-bounds.min.x-ACRE_SIDE)<.001);
assert.ok(Math.abs(bounds.max.z-bounds.min.z-ACRE_SIDE)<.001);
for(const [name,count] of [['Instanced grass',layout.grass.length],['Instanced rocks',layout.rocks.length]] as const){
  const m=root.getObjectByName(name);assert.ok(m instanceof THREE.InstancedMesh);assert.equal(m.count,count);
}
assert.ok(root.getObjectByName('Instanced botanical leaves'));
assert.ok(root.getObjectByName('oak woody geometry'));assert.ok(root.getObjectByName('birch woody geometry'));
assert.ok(root.getObjectByName('bamboo woody geometry'));assert.ok(root.getObjectByName('heartwood woody geometry'));
assert.ok(root.children.some(x=>x.name.startsWith('Trail puddle')));
let meshes=0;
root.traverse(o=>{
  if(o instanceof THREE.Mesh){
    meshes++;const p=o.geometry.getAttribute('position');
    assert.ok(p.count>0);for(let i=0;i<p.count;i++)assert.ok(Number.isFinite(p.getX(i))&&Number.isFinite(p.getY(i))&&Number.isFinite(p.getZ(i)));
    if(o instanceof THREE.InstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite));
  }
});
disposeSceneResources(root);assert.equal(root.children.length,0);
const object={...newForestObject(),recipe:{...recipe,trees:0,bamboo:0,stumps:0,rocks:0,grass:0,puddles:0}};
const scene=createObjectScene(object),original=scene.children[0];
applyObjectScene(scene,{...object,position:[10,2,3]},true);assert.equal(scene.children[0],original);
applyObjectScene(scene,{...object,recipe:{...object.recipe,seed:1}},false);assert.notEqual(scene.children[0],original);
disposeSceneResources(scene);assert.equal(scene.children.length,0);
console.log('Pocket forest geometry PASS:',probes,'terrain rays,',meshes,'mesh batches, instancing, finite geometry, transform reuse and recipe replacement');
