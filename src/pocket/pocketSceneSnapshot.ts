/**
 * File: src/pocket/pocketSceneSnapshot.ts — self-contained authored scene serialization.
 * Owns Three ObjectLoader-compatible JSON, view metadata and explicit export admission.
 * Depends on three, pocketModel.ts, pocketSnapshotNumbers.ts and ../releaseVersion.ts; consumers pocketViewport.ts,
 * tests/pocket-scene-snapshot.ts. Local metres, Y-up; Three linear material colors.
 * Serializes resident geometry/instances, not procedural instructions; no renderer,
 * external textures, arbitrary script execution, storage or Earth mutation.
 * Snapshot records solid authored materials and current camera, not editor overlays.
 * Unknown mesh features fail explicitly; not an arbitrary external scene importer.
 * Knowledge: artifacts/r254-export-fidelity.md, artifacts/r255-export-recovery.md. Status: R255 implemented.
 * Audit, ADR and tests: 10-99/knowledge/project_engineering_reference/artifacts/r255-release.md
 * Release history: CHANGELOG.md. Synchronous per-call checks throw on contract violation.
 */
import * as THREE from 'three';
import {validateWorkspace,type PocketWorkspace} from './pocketModel.ts';
import {GAME_VERSION} from '../releaseVersion.ts';
import {assertFiniteNumbers} from './pocketSnapshotNumbers.ts';
export interface SnapshotView {
  camera:THREE.PerspectiveCamera;
  background:THREE.Color;
  lights:readonly (THREE.HemisphereLight|THREE.DirectionalLight)[];
  target:THREE.Vector3;
  renderer:{toneMapping:number;toneMappingExposure:number;outputColorSpace:string;logarithmicDepthBuffer:boolean};
}
// Inspect resident data before Three can clone or coerce invalid components.
function assertPortable(root:THREE.Object3D):void{
  root.traverse(node=>{
    // Validate transforms even on groups; invalid values cannot silently become JSON null.
    assertFiniteNumbers(node.position.toArray(),node.name+' position');
    assertFiniteNumbers(node.quaternion.toArray(),node.name+' orientation');
    assertFiniteNumbers(node.scale.toArray(),node.name+' scale');
    assertFiniteNumbers(node.matrix.elements,node.name+' matrix');
    if(!(node instanceof THREE.Mesh))return;
    if(node instanceof THREE.SkinnedMesh||Object.values((node.geometry as THREE.BufferGeometry).morphAttributes).some(a=>a?.length))throw Error('Unsupported animated mesh in static scene snapshot');
    if(Array.isArray(node.material)||!(node.material instanceof THREE.MeshStandardMaterial))throw Error('Unsupported snapshot material');
    for(const value of Object.values(node.material)){
      if(value instanceof THREE.Texture)throw Error('Snapshot texture embedding is not implemented');
    }
    if(!node.geometry.getAttribute('position'))throw Error('Missing snapshot geometry position');
    // Every serialized attribute and index must be finite before encoding.
    for(const [name,attribute] of Object.entries(node.geometry.attributes)){
      if(!(attribute instanceof THREE.BufferAttribute))throw Error('Unsupported snapshot attribute '+name);
      assertFiniteNumbers(attribute.array,node.name+' '+name);
    }
    if(node.geometry.index)assertFiniteNumbers(node.geometry.index.array,node.name+' index');
    if(node instanceof THREE.InstancedMesh){
      assertFiniteNumbers(node.instanceMatrix.array,node.name+' instance matrices');
      if(node.instanceColor)assertFiniteNumbers(node.instanceColor.array,node.name+' instance colors');
    }
    assertFiniteNumbers([...node.material.color.toArray(),...node.material.emissive.toArray(),node.material.roughness,node.material.metalness,node.material.opacity],node.name+' material');
  });
}
// Admit a complete workspace only. The caller retains all live resources on failure.
export function createSceneSnapshot(content:THREE.Group,workspace:PocketWorkspace,view:SnapshotView):string{
  const recipe=validateWorkspace(workspace);
  if(!recipe.objects.length)throw Error('No objects to export');
  if(content.children.length!==recipe.objects.length||
    recipe.objects.some(o=>!content.children.some(n=>n.userData.pocketId===o.id)))throw Error('Resident scene does not match workspace identities');
  assertPortable(content);
  assertFiniteNumbers([...view.camera.position.toArray(),...view.camera.quaternion.toArray(),view.camera.fov,view.camera.aspect,view.camera.near,view.camera.far,...view.target.toArray(),...view.background.toArray(),view.renderer.toneMappingExposure], 'snapshot view');
  for(const light of view.lights)assertFiniteNumbers([...light.color.toArray(),...light.position.toArray(),light.intensity], 'snapshot light');
  const scene=new THREE.Scene();scene.name=recipe.name;scene.background=view.background.clone();
  // Clone hierarchy, then copy buffers and materials so export cannot mutate resident ownership.
  // JSON numbers canonically represent both signs of zero; other finite numbers are exact.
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
    // ObjectLoader decomposes automatic matrices and recomposes them with rounding.
    // Freeze only the static clone after composing pending editor changes, including groups.
    authored.traverse(node=>{
      if(node.matrixAutoUpdate)node.updateMatrix();
      assertFiniteNumbers(node.matrix.elements,node.name+' composed matrix');
      node.matrixAutoUpdate=false;
    });
    // Camera and lighting remain interactive inspection aids.
    const camera=view.camera.clone();camera.name='10-99 inspection camera';scene.add(camera);
    for(const light of view.lights)scene.add(light.clone());
    scene.userData={
      pocketScene:{schema:1,format:'10-99.three-scene',release:GAME_VERSION,threeRevision:THREE.REVISION,
        units:'metres',up:'Y',workspace:recipe,cameraUuid:camera.uuid,orbitTarget:view.target.toArray(),
        renderer:view.renderer,geometryMode:'resident-static-solid',numericContract:'finite-json-numbers; signed-zero-equivalent',
        instructions:'Load this entire JSON using THREE.ObjectLoader.parse; do not regenerate the procedural recipe.'}
    };
    scene.updateMatrixWorld(true);
    // Catch unlisted numeric metadata (e.g. camera zoom) before JSON replaces it with null.
    return JSON.stringify(scene.toJSON(),(key,value:unknown)=>{
      if(typeof value==='number'&&!Number.isFinite(value))throw Error('Nonfinite snapshot field '+key);
      return value;
    })+'\n';
  }finally{
    // Dispose only snapshot-owned copies; the resident buffers and materials remain intact.
    for(const geometry of geometries.values())geometry.dispose();
    authored.traverse(node=>{if(node instanceof THREE.InstancedMesh)node.dispose();});
    for(const material of materials.values())material.dispose();
    scene.clear();
  }
}
