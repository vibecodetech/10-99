/**
 * File: src/planet/unpavedRoadMaterial.ts — shared provisional earth/aggregate finish.
 * L3 rendering; caller worldMaterialLibrary.ts owns returned GPU resources.
 * Depends on three; no network, source mutation, geometry or physics ownership.
 * Public createUnpavedRoadMaterial; deterministic 64x64 RGBA colour tile;
 * existing road UVs are retained. Texture colour is sRGB, roughness unitless.
 * Limits: one approximate warm aggregate finish, not surveyed gravel/dirt type,
 * metre-calibrated grain scale, weather, collision or traction.
 * Failure: allocation errors propagate; caller disposes material and texture.
 * Tests road-surface-appearance.ts (geometry dispatch only); knowledge
 * world-reconstruction.md; CHANGELOG v0.1.42-alpha. Browser acceptance pending.
 */
import * as THREE from 'three';
export function createUnpavedRoadMaterial(){
 const size=64,pixels=new Uint8Array(size*size*4);
 // Stable local noise; never use random frame-dependent surface colours.
 for(let i=0;i<size*size;i++){
  const n=(Math.imul(i+1,2654435761)>>>24)%45;
  const j=i*4;
  pixels[j]=119+n;pixels[j+1]=95+n;pixels[j+2]=69+n;pixels[j+3]=255;
 }
 const texture=new THREE.DataTexture(pixels,size,size,THREE.RGBAFormat);
 texture.colorSpace=THREE.SRGBColorSpace;
 texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
 texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;
 texture.generateMipmaps=true;texture.needsUpdate=true;
 const material=new THREE.MeshStandardMaterial({map:texture,roughness:.97,metalness:0,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 return {material,texture};
}
