/**
 * File: tests/pocket-scene-snapshot.ts — independent scene JSON round-trip.
 * Depends on three, pocketSceneSnapshot.ts, pocketSnapshotNumbers.ts, pocketObjectScene.ts, pocketModel.ts,
 * src/pocket/pocketSceneResources.ts and node:assert/strict. Owns and disposes CPU fixtures.
 * Consumer package.json test:unit. CPU geometry/instance/material comparisons, no WebGL.
 * Real default forest plus primitive, local metres, deterministic assertions.
 * Knowledge: artifacts/r254-export-fidelity.md, artifacts/r255-export-recovery.md. Status: R255 implemented.
 * Audit, ADR and tests: 10-99/knowledge/project_engineering_reference/artifacts/r255-release.md
 * Release history: CHANGELOG.md. Synchronous per-call checks throw on contract violation.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {newWorkspace,newForestObject,newObject,validateWorkspace} from '../src/pocket/pocketModel.ts';
import {createObjectScene} from '../src/pocket/pocketObjectScene.ts';
import {createSceneSnapshot} from '../src/pocket/pocketSceneSnapshot.ts';
import {assertExactJsonNumbers} from '../src/pocket/pocketSnapshotNumbers.ts';
import {disposeSceneResources} from '../src/pocket/pocketSceneResources.ts';
// Nonuniform scale and rotation expose lossy matrix decomposition on reload.
const forest=newForestObject(),box=newObject('box');
box.rotation=[17,33,42];
box.size=[2,3,4];
const workspace=validateWorkspace({...newWorkspace('Roundtrip','environment'),objects:[forest,box]});
const content=new THREE.Group();content.name='Authored objects';
for(const o of workspace.objects)content.add(createObjectScene(o,true));
const camera=new THREE.PerspectiveCamera(50,1.5,.05,14000);camera.position.set(8,6,10);camera.lookAt(0,0,0);
const view={camera,background:new THREE.Color(0xcce0ff),lights:[new THREE.HemisphereLight(0xffffff,0x53616b,2),new THREE.DirectionalLight(0xffffff,2.2)],target:new THREE.Vector3(),
  renderer:{toneMapping:THREE.NoToneMapping,toneMappingExposure:1,outputColorSpace:THREE.SRGBColorSpace,logarithmicDepthBuffer:true}};
const data=JSON.parse(createSceneSnapshot(content,workspace,view));
assert.equal(data.object.userData.pocketScene.format,'10-99.three-scene');
assert.equal(data.object.userData.pocketScene.numericContract,'finite-json-numbers; signed-zero-equivalent');
assert.deepEqual(data.object.userData.pocketScene.workspace,workspace);
// Exercise actual ObjectLoader semantics, including a subsequent world update.
const restored=new THREE.ObjectLoader().parse(data);
assert.ok(restored instanceof THREE.Scene);
assert.equal((restored.background as THREE.Color).getHex(),view.background.getHex());
const savedCamera=restored.getObjectByProperty('uuid',data.object.userData.pocketScene.cameraUuid);
assert.ok(savedCamera instanceof THREE.PerspectiveCamera);assertExactJsonNumbers(savedCamera.position.toArray(),camera.position.toArray(),'camera position');
assert.equal(savedCamera.fov,camera.fov);
const loaded=restored.getObjectByName(content.name);assert.ok(loaded);
content.updateMatrixWorld(true);loaded.updateMatrixWorld(true);
const original:THREE.Mesh[]=[],actual:THREE.Mesh[]=[];
content.traverse(n=>{if(n instanceof THREE.Mesh)original.push(n);});
loaded.traverse(n=>{if(n instanceof THREE.Mesh)actual.push(n);});
assert.equal(actual.length,original.length);
let instances=0,attributes=0;
// Static copies preserve the original matrix even when decomposing it would lose one ULP.
assert.equal(loaded.matrixAutoUpdate,false);
assert.equal(content.matrixAutoUpdate,true);
for(const [i,a] of original.entries()){
  const b=actual[i];assert.equal(a.name,b.name);
  assertExactJsonNumbers(a.matrixWorld.elements,b.matrixWorld.elements,a.name+' world matrix');
  assert.deepEqual(Object.keys(a.geometry.attributes).sort(),Object.keys(b.geometry.attributes).sort());
  // Compare actual geometry buffers, not only counts or bounding boxes.
  for(const key of Object.keys(a.geometry.attributes)){
    const x=a.geometry.getAttribute(key),y=b.geometry.getAttribute(key);
    assert.equal(x.itemSize,y.itemSize);assert.equal(x.normalized,y.normalized);assert.equal(x.array.constructor,y.array.constructor);
    assertExactJsonNumbers(x.array,y.array,a.name+' '+key);attributes++;
  }
  assert.equal(Boolean(a.geometry.index),Boolean(b.geometry.index));
  if(a.geometry.index&&b.geometry.index){assert.equal(a.geometry.index.array.constructor,b.geometry.index.array.constructor);assertExactJsonNumbers(a.geometry.index.array,b.geometry.index.array,a.name+' index');}
  // Solid export must leave the live editing overlay intact.
  const ma=a.material as THREE.MeshStandardMaterial,mb=b.material as THREE.MeshStandardMaterial;
  assert.equal(ma.color.getHex(),mb.color.getHex());assert.equal(ma.roughness,mb.roughness);assert.equal(ma.metalness,mb.metalness);
  assert.equal(ma.opacity,mb.opacity);assert.equal(ma.side,mb.side);assert.equal(ma.vertexColors,mb.vertexColors);
  assert.equal(ma.wireframe,true);assert.equal(mb.wireframe,false);
  // Each instance payload must survive independently of the base geometry.
  if(a instanceof THREE.InstancedMesh){
    assert.ok(b instanceof THREE.InstancedMesh);assert.equal(a.count,b.count);
    assertExactJsonNumbers(a.instanceMatrix.array,b.instanceMatrix.array,a.name+' instance matrices');
    assert.equal(Boolean(a.instanceColor),Boolean(b.instanceColor));
    if(a.instanceColor&&b.instanceColor)assertExactJsonNumbers(a.instanceColor.array,b.instanceColor.array,a.name+' instance colors');
    instances+=a.count;
  }
}
assert.ok(instances>26000);
assert.throws(()=>createSceneSnapshot(new THREE.Group(),workspace,view),/identities/);
// Nonfinite geometry must fail before JSON can turn it into null or a loader can turn null into zero.
const position=original[0].geometry.getAttribute('position'),previous=position.getX(0);
position.setX(0,NaN);
try{assert.throws(()=>createSceneSnapshot(content,workspace,view),/nonfinite component/);}finally{position.setX(0,previous);}
assert.equal(position.getX(0),previous);
// A nonfinite camera field outside the explicit projection list must also reject.
camera.zoom=Infinity;
try{assert.throws(()=>createSceneSnapshot(content,workspace,view),/Nonfinite snapshot field zoom/);}finally{camera.zoom=1;}
disposeSceneResources(content);disposeSceneResources(restored);
console.log('Pocket scene snapshot PASS:',actual.length,'meshes,',attributes,'attributes,',instances,'instances; exact finite numeric buffers (signed-zero equivalent), materials, transforms, camera, nonfinite rejection, no source wireframe mutation');
