/**
 * File: src/pocket/pocketSceneResources.ts — owned scene graph disposal.
 * Depends on three; consumers pocketObjectScene.ts, pocketViewport.ts, generated/registry.ts.
 * Owns release of unique geometry/material/instance allocations under one owned root only.
 * No shared external textures, world cache, renderer, or persistent data. Idempotent after clear.
 * Knowledge: artifacts/r253-forest.md. Status: R253 candidate.
 */
import * as THREE from 'three';
export function disposeSceneResources(root:THREE.Object3D):void{
  const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
  root.traverse(node=>{
    if(node instanceof THREE.Mesh){
      geometries.add(node.geometry);for(const m of Array.isArray(node.material)?node.material:[node.material])materials.add(m);
      if(node instanceof THREE.InstancedMesh)node.dispose();
    }
  });
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());root.clear();
}
