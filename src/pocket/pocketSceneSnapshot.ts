/**
 * File: src/pocket/pocketSceneSnapshot.ts — self-contained authored scene serialization.
 * Owns Three ObjectLoader-compatible JSON, view metadata and explicit export admission.
 * Depends on three, pocketModel.ts and ../releaseVersion.ts; consumers pocketViewport.ts,
 * tests/pocket-scene-snapshot.ts. Local metres, Y-up; Three linear material colors.
 * Serializes resident geometry/instances, not procedural instructions; no renderer,
 * external textures, arbitrary script execution, storage or Earth mutation.
 * Snapshot records solid authored materials and current camera, not editor overlays.
 * Unknown mesh features fail explicitly; not an arbitrary external scene importer.
 * Knowledge: artifacts/r254-export-fidelity.md. Status: R254 candidate.
 */
import * as THREE from 'three';
import {validateWorkspace,type PocketWorkspace} from './pocketModel.ts';
import {GAME_VERSION} from '../releaseVersion.ts';
export interface SnapshotView {
  camera:THREE.PerspectiveCamera;
  background:THREE.Color;
  lights:readonly (THREE.HemisphereLight|THREE.DirectionalLight)[];
  target:THREE.Vector3;
  renderer:{toneMapping:number;toneMappingExposure:number;outputColorSpace:string;logarithmicDepthBuffer:boolean};
}
function assertPortable(root:THREE.Object3D):void{
  root.traverse(node=>{
    if(!(node instanceof THREE.Mesh))return;
    if(node instanceof THREE.SkinnedMesh||node.geometry.morphAttributes.position?.length)throw Error('Unsupported animated mesh in static scene snapshot');
    if(Array.isArray(node.material)||!(node.material instanceof THREE.MeshStandardMaterial))throw Error('Unsupported snapshot material');
    for(const value of Object.values(node.material)){
      if(value instanceof THREE.Texture)throw Error('Snapshot texture embedding is not implemented');
    }
    if(!node.geometry.getAttribute('position'))throw Error('Missing snapshot geometry position');
  });
}
export function createSceneSnapshot(content:THREE.Group,workspace:PocketWorkspace,view:SnapshotView):string{
  const recipe=validateWorkspace(workspace);
  if(!recipe.objects.length)throw Error('No objects to export');
  if(content.children.length!==recipe.objects.length||
    recipe.objects.some(o=>!content.children.some(n=>n.userData.pocketId===o.id)))throw Error('Resident scene does not match workspace identities');
  assertPortable(content);
  const scene=new THREE.Scene();scene.name=recipe.name;scene.background=view.background.clone();
  // Clone hierarchy but share read-only geometry. Clone material objects before normalizing
  // wireframe so the export cannot mutate the visible editor or its GPU ownership.
  const authored=content.clone(true),materials=new Map<THREE.Material,THREE.Material>();
  const geometries=new Map<THREE.BufferGeometry,THREE.BufferGeometry>();
  try{
    authored.traverse(node=>{
      if(!(node instanceof THREE.Mesh))return;
      // Parametric PlaneGeometry/PolyhedronGeometry.toJSON can omit modified vertex buffers.
      // Copy to generic BufferGeometry so every displaced vertex/color/index is serialized.
      const source=node.geometry;let geometry=geometries.get(source);
      if(!geometry){geometry=new THREE.BufferGeometry().copy(source);geometries.set(source,geometry);}
      node.geometry=geometry;
      const original=node.material as THREE.MeshStandardMaterial;
      let material=materials.get(original);
      if(!material){const copy=original.clone();copy.wireframe=false;material=copy;materials.set(original,copy);}
      node.material=material;
    });
    scene.add(authored);
    const camera=view.camera.clone();camera.name='10-99 inspection camera';scene.add(camera);
    for(const light of view.lights)scene.add(light.clone());
    scene.userData={
      pocketScene:{schema:1,format:'10-99.three-scene',release:GAME_VERSION,threeRevision:THREE.REVISION,
        units:'metres',up:'Y',workspace:recipe,cameraUuid:camera.uuid,orbitTarget:view.target.toArray(),
        renderer:view.renderer,geometryMode:'resident-static-solid',
        instructions:'Load this entire JSON using THREE.ObjectLoader.parse; do not regenerate the procedural recipe.'}
    };
    scene.updateMatrixWorld(true);
    return JSON.stringify(scene.toJSON())+'\n';
  }finally{
    // Dispose only snapshot-owned copies; the resident buffers and materials remain intact.
    for(const geometry of geometries.values())geometry.dispose();
    authored.traverse(node=>{if(node instanceof THREE.InstancedMesh)node.dispose();});
    for(const material of materials.values())material.dispose();
    scene.clear();
  }
}
