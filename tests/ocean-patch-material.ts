/**
 * File: tests/ocean-patch-material.ts — production material hook CPU checks.
 * Dependencies: three, node:assert/strict, oceanPatchMaterial.ts, oceanPatchShader.ts, terrainTileColor.ts, oceanSystem.ts, floatingOrigin.ts.
 * Consumer package.json test:unit. No actual GL context or external IO; owns temporary scene objects.
 * Tests shared linear palette, uniform identity and shader injection; GPU and
 * coastline continuity are separate acceptance gates. KB r224-video-audit.md.
 * Status: R227 CPU integration with pinned Three.js 0.186.1 PASS; GPU open.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createOceanPatchMaterial} from '../src/planet/oceanPatchMaterial.ts';
import {OCEAN_PATCH_CLIP_GLSL} from '../src/planet/oceanPatchShader.ts';
import {OceanSystem} from '../src/planet/oceanSystem.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {MARINE_SURFACE} from '../src/planet/terrainTileColor.ts';
const uniforms={uRadiusScale:{value:1},uUrbanClipUp:{value:new THREE.Vector3(0,1,0)}};
const mat=createOceanPatchMaterial(uniforms);
try{
  // Validate actual shared material settings, not an independently copied palette.
  assert.deepEqual(mat.color.toArray(),[...MARINE_SURFACE]);
  assert.equal(mat.roughness,.88);assert.equal(mat.metalness,.04);
  assert.equal(mat.transparent,false);assert.equal(mat.depthWrite,true);
  // Exercise the pinned renderer's actual stock shader strings, not fabricated hooks.
  const stock=THREE.ShaderLib.standard;
  const shader={uniforms:THREE.UniformsUtils.clone(stock.uniforms),vertexShader:stock.vertexShader,fragmentShader:stock.fragmentShader};
  mat.onBeforeCompile(shader as Parameters<typeof mat.onBeforeCompile>[0],{} as THREE.WebGLRenderer);
  assert.equal(shader.uniforms.uUrbanClipUp,uniforms.uUrbanClipUp);
  assert.ok(shader.fragmentShader.includes(OCEAN_PATCH_CLIP_GLSL));
  assert.match(shader.vertexShader,/transformed\.y=-0\.03-drop/);
  assert.match(shader.fragmentShader,/dot\(tangentPatch, tangentPatch\) >= uUrbanClipRadius \* uUrbanClipRadius/);
  assert.match(shader.fragmentShader,/texture2D\(uChannelMask,channelUv\)/);
  const broken={uniforms:{},vertexShader:'#include <common>',fragmentShader:shader.fragmentShader};
  assert.throws(()=>mat.onBeforeCompile(broken as Parameters<typeof mat.onBeforeCompile>[0],{} as THREE.WebGLRenderer),/Invalid mapped ocean shader anchor/);
  console.log('Ocean patch standard material CPU contract PASS');
}finally{mat.dispose();}

// Real Three object lifecycle: switching camera medium may change shading,
// never the finite water mesh's anchor, orientation, radius or phase.
const ocean=new OceanSystem(),origin=new FloatingOrigin(),sun=new THREE.Vector3(0,1,0);
const texture=new THREE.Texture();
const mesh=ocean.children[0] as THREE.Mesh<THREE.BufferGeometry,THREE.Material>;
const patch={center:new THREE.Vector3(10,20,30),up:new THREE.Vector3(0,0,1),radius:289.2,
 channelMask:{texture,east:new THREE.Vector3(1,0,0),south:new THREE.Vector3(0,-1,0),spanM:620}};
try{
 ocean.update(0,{latDeg:17,lonDeg:-88,altMeters:5},origin,sun,5,false,undefined,undefined,undefined,patch);
 const standard=mesh.material;
 const pos=mesh.position.clone(),rot=mesh.quaternion.clone();
 // Different camera coordinates represent a detached view of the same patch.
 ocean.update(1,{latDeg:18,lonDeg:-89,altMeters:-1},origin,sun,-1,true,undefined,undefined,undefined,patch);
 const procedural=mesh.material as THREE.ShaderMaterial;
 assert.notEqual(standard,procedural);
 assert.deepEqual(mesh.position.toArray(),pos.toArray());
 assert.deepEqual(mesh.quaternion.toArray(),rot.toArray());
 assert.ok(Math.abs(procedural.uniforms.uRadiusScale.value-(patch.radius+1)/Math.cos(Math.PI/104)/58000)<1e-12);
 assert.deepEqual(procedural.uniforms.uAnchorOffset.value.toArray(),[0,0]);
 assert.equal(procedural.uniforms.uChannelMask.value,texture);
 assert.equal(procedural.uniforms.uIsUnderwater.value,1);
 // A hidden patch must release the borrowed texture in either medium.
 ocean.update(2,{latDeg:18,lonDeg:-89,altMeters:-1},origin,sun,-1,true,undefined,undefined,undefined,{center:null,radius:0});
 assert.equal(mesh.visible,false);
 assert.equal(procedural.uniforms.uChannelMask.value,null);
 console.log('Ocean mapped medium and retirement integration PASS');
}finally{ocean.dispose();texture.dispose();}
