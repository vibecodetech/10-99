/**
 * File: src/pocket/pocketObjectScene.ts — scene adapter for primitives and reviewed generators.
 * Owns one selectable root per authored object; consumers pocketViewport.ts and geometry tests.
 * Depends on three, pocketModel.ts, generated/registry.ts, pocketSceneResources.ts.
 * Primitive dimensions in metres; generated size is a dimensionless creative scale.
 * Rebuild only a changed recipe, not every transform. No renderer, network or Earth placement.
 * Export uses identical authored scene assembly; disposal is caller-owned.
 * Knowledge: artifacts/r253-forest.md. Status: R253 candidate.
 */
import * as THREE from 'three';
import type {PocketObject} from './pocketModel.ts';
import {buildGenerated} from './generated/registry.ts';
import {disposeSceneResources} from './pocketSceneResources.ts';
function primitive(o:PocketObject):THREE.Mesh{
  let g:THREE.BufferGeometry;
  switch(o.shape){
    case 'sphere':g=new THREE.SphereGeometry(.5,32,16);break;
    case 'cylinder':g=new THREE.CylinderGeometry(.5,.5,1,32);break;
    case 'cone':g=new THREE.ConeGeometry(.5,1,32);break;
    case 'box':case 'plane':g=new THREE.BoxGeometry(1,1,1);break;
    default:throw Error('Expected primitive');
  }
  return new THREE.Mesh(g,new THREE.MeshStandardMaterial());
}
export function applyObjectScene(root:THREE.Group,o:PocketObject,wireframe:boolean):void{
  const signature=o.shape==='generated'?JSON.stringify(o.recipe):o.shape;
  if(root.userData.signature!==signature){
    // Build the new owned content before disposing the previous successful representation.
    const child=o.shape==='generated'?buildGenerated(o.recipe!):primitive(o);
    disposeSceneResources(root);root.add(child);root.userData.signature=signature;
  }
  root.name=o.name;root.userData.pocketId=o.id;
  root.position.set(...o.position);root.scale.set(...o.size);
  root.rotation.set(...o.rotation.map(THREE.MathUtils.degToRad) as [number,number,number],'XYZ');
  root.traverse(node=>{
    if(!(node instanceof THREE.Mesh))return;
    for(const m of Array.isArray(node.material)?node.material:[node.material]){
      if(!(m instanceof THREE.MeshStandardMaterial))continue;
      if(o.shape!=='generated'){m.color.set(o.color);m.roughness=o.roughness;m.metalness=o.metalness;}
      if(m.wireframe!==wireframe){m.wireframe=wireframe;m.needsUpdate=true;}
    }
  });
}
export function createObjectScene(o:PocketObject,wireframe=false):THREE.Group{
  const root=new THREE.Group();
  try{applyObjectScene(root,o,wireframe);return root;}
  catch(error){disposeSceneResources(root);throw error;}
}
