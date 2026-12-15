/**
 * File: src/planet/oceanPatchMaterial.ts — local mapped ocean presentation.
 * L3 shader adapter; owns standard sea appearance and tangent-space cutout.
 * Non-responsibilities: geometry residency, water stage, inland channel meshes,
 * geographic classification, collision, asset persistence and sky simulation.
 * Depends on three, terrainTileColor.ts, oceanPatchShader.ts; consumer
 * oceanSystem.ts owns disposal.
 * Public: createOceanPatchMaterial. Linear RGB, local
 * metres and unit geodetic up. Uniform objects are borrowed, never disposed.
 * Deterministic for current uniforms; no IO. Same marine reflectance and
 * PBR parameters as terrainMaterial.ts; coarse normals/grain can still differ.
 * Calm clipped above-water surface is provisional; open-ocean and submerged
 * rendering retain legacy procedural shader. No physical water stage or collision changes.
 * R225 opaque mapped sea writes depth; borrowed shader uniforms remain live.
 * R226 shares curved geometry with mapped submerged presentation; see r226-release-audit.md.
 * Tests tests/ocean-patch-material.ts, tests/ocean-patch-topology.ts; browser shader, fog and coast acceptance
 * remain pending. KB r224-video-audit.md, r225-ocean-audit.md; R225 candidate, no release bump.
 */
import * as THREE from 'three';
import {MARINE_SURFACE} from './terrainTileColor.ts';
import {buildOceanPatchShaders} from './oceanPatchShader.ts';

/** Borrow the same patch uniforms as the open ocean; use normal scene lighting. */
export function createOceanPatchMaterial(uniforms:Record<string,THREE.IUniform>):THREE.MeshStandardMaterial {
  const material=new THREE.MeshStandardMaterial({
    color:new THREE.Color().setRGB(...MARINE_SURFACE),roughness:0.88,metalness:0.04,
    side:THREE.DoubleSide,transparent:false,depthWrite:true,
  });
  material.onBeforeCompile=shader=>{
    // Compose and validate both shaders before mutating the renderer's object.
    const next=buildOceanPatchShaders(shader.vertexShader,shader.fragmentShader);
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader=next.vertexShader;
    shader.fragmentShader=next.fragmentShader;
  };
  // Avoid aliasing the stock standard material's program cache entry.
  material.customProgramCacheKey=()=> '10-99-mapped-ocean-patch-r226';
  return material;
}
