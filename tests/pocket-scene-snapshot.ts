/**
 * File: tests/pocket-scene-snapshot.ts — independent scene JSON round-trip.
 * Depends on three, pocketSceneSnapshot.ts, pocketObjectScene.ts, pocketModel.ts.
 * Consumer package.json test:unit. CPU geometry/instance/material comparisons, no WebGL.
 * Real default forest plus primitive, local metres, deterministic assertions.
 * Knowledge: artifacts/r254-export-fidelity.md. Status: R254 candidate.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {newWorkspace,newForestObject,newObject,validateWorkspace} from '../src/pocket/pocketModel.ts';
import {createObjectScene} from '../src/pocket/pocketObjectScene.ts';
import {createSceneSnapshot} from '../src/pocket/pocketSceneSnapshot.ts';
import {disposeSceneResources} from '../src/pocket/pocketSceneResources.ts';
const forest=newForestObject(),box=newObject('box');
const workspace=validateWorkspace({...newWorkspace('Roundtrip','environment'),objects:[forest,box]});
const content=new THREE.Group();content.name='Authored objects';
for(const o of workspace.objects)content.add(createObjectScene(o,true));
const camera=new THREE.PerspectiveCamera(50,1.5,.05,14000);camera.position.set(8,6,10);camera.lookAt(0,0,0);
const view={camera,background:new THREE.Color(0xcce0ff),lights:[new THREE.HemisphereLight(0xffffff,0x53616b,2),new THREE.DirectionalLight(0xffffff,2.2)],target:new THREE.Vector3(),
  renderer:{toneMapping:THREE.NoToneMapping,toneMappingExposure:1,outputColorSpace:THREE.SRGBColorSpace,logarithmicDepthBuffer:true}};
const data=JSON.parse(createSceneSnapshot(content,workspace,view));
assert.equal(data.object.userData.pocketScene.format,'10-99.three-scene');
assert.deepEqual(data.object.userData.pocketScene.workspace,workspace);
const restored=new THREE.ObjectLoader().parse(data);
assert.ok(restored instanceof THREE.Scene);
assert.equal((restored.background as THREE.Color).getHex(),view.background.getHex());
const savedCamera=restored.getObjectByProperty('uuid',data.object.userData.pocketScene.cameraUuid);
assert.ok(savedCamera instanceof THREE.PerspectiveCamera);assert.deepEqual(savedCamera.position.toArray(),camera.position.toArray());
assert.equal(savedCamera.fov,camera.fov);
const loaded=restored.getObjectByName(content.name);assert.ok(loaded);
content.updateMatrixWorld(true);loaded.updateMatrixWorld(true);
const original:THREE.Mesh[]=[],actual:THREE.Mesh[]=[];
content.traverse(n=>{if(n instanceof THREE.Mesh)original.push(n);});
loaded.traverse(n=>{if(n instanceof THREE.Mesh)actual.push(n);});
assert.equal(actual.length,original.length);
let instances=0,attributes=0;
for(const [i,a] of original.entries()){
  const b=actual[i];assert.equal(a.name,b.name);
  assert.deepEqual(a.matrixWorld.elements,b.matrixWorld.elements);
  // Compare actual geometry buffers, not only counts or bounding boxes.
  for(const key of Object.keys(a.geometry.attributes)){
    const x=a.geometry.getAttribute(key),y=b.geometry.getAttribute(key);
    assert.equal(x.itemSize,y.itemSize);assert.deepEqual(Array.from(x.array),Array.from(y.array));attributes++;
  }
  assert.deepEqual(a.geometry.index?Array.from(a.geometry.index.array):null,b.geometry.index?Array.from(b.geometry.index.array):null);
  const ma=a.material as THREE.MeshStandardMaterial,mb=b.material as THREE.MeshStandardMaterial;
  assert.equal(ma.color.getHex(),mb.color.getHex());assert.equal(ma.roughness,mb.roughness);assert.equal(ma.metalness,mb.metalness);
  assert.equal(ma.opacity,mb.opacity);assert.equal(ma.side,mb.side);assert.equal(ma.vertexColors,mb.vertexColors);
  assert.equal(ma.wireframe,true);assert.equal(mb.wireframe,false);
  if(a instanceof THREE.InstancedMesh){
    assert.ok(b instanceof THREE.InstancedMesh);assert.equal(a.count,b.count);
    assert.deepEqual(Array.from(a.instanceMatrix.array),Array.from(b.instanceMatrix.array));
    assert.deepEqual(a.instanceColor?Array.from(a.instanceColor.array):null,b.instanceColor?Array.from(b.instanceColor.array):null);
    instances+=a.count;
  }
}
assert.ok(instances>26000);
assert.throws(()=>createSceneSnapshot(new THREE.Group(),workspace,view),/identities/);
disposeSceneResources(content);disposeSceneResources(restored);
console.log('Pocket scene snapshot PASS:',actual.length,'meshes,',attributes,'attributes,',instances,'instances; exact buffers, materials, transforms, camera, no source wireframe mutation');
