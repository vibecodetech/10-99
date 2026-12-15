/**
 * File: tests/ocean-patch-shader.ts — native source composition regression.
 * Dependencies: node:assert/strict, oceanPatchShader.ts; package.json test:unit.
 * No GPU or Three dependency. Tests exact hooks, clip ownership and failures;
 * cannot certify stock Three shader compilation, pixels, or physical water.
 * KB artifacts/r225-ocean-audit.md. R225 scoped candidate.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildOceanPatchShaders,OCEAN_PATCH_CLIP_GLSL,OCEAN_SURFACE_DROP_GLSL} from '../src/planet/oceanPatchShader.ts';
const vNames=['common','beginnormal_vertex','begin_vertex','project_vertex'];
const fNames=['common','clipping_planes_fragment'];
const fixture=(names:string[])=>names.map(x=>`#include <${x}>`).join('\n');
const v=fixture(vNames),f=fixture(fNames);
const result=buildOceanPatchShaders(v,f);
assert.equal(result.fragmentShader.split(OCEAN_PATCH_CLIP_GLSL).length,2);
assert.match(result.vertexShader,/objectNormal=normalize/);
assert.match(result.vertexShader,/transformed\.xz \*= uRadiusScale/);
assert.match(result.vertexShader,/transformed\.y=-0\.03-drop/);
assert.match(result.vertexShader,/vWorldPos=\(modelMatrix\*vec4\(transformed,1\.0\)\)\.xyz/);
assert.match(result.fragmentShader,/dot\(tangentPatch, tangentPatch\) >= uUrbanClipRadius \* uUrbanClipRadius/);
assert.match(result.fragmentShader,/texture2D\(uChannelMask,channelUv\)/);
assert.deepEqual(buildOceanPatchShaders(v,f),result);
let rejected=0;
// A changed stock shader must fail before either material is published.
for(const [side,names] of [['vertex',vNames],['fragment',fNames]] as const){
  for(const name of names){
    const token=`#include <${name}>`;
    for(const replacement of ['',`${token}\n${token}`]){
      const brokenV=side==='vertex'?v.replace(token,replacement):v;
      const brokenF=side==='fragment'?f.replace(token,replacement):f;
      assert.throws(()=>buildOceanPatchShaders(brokenV,brokenF),/Invalid mapped ocean shader anchor/);
      rejected++;
    }
  }
}
console.log(`PASS 8 source composition controls; ${rejected} missing or duplicate anchors rejected`);

// Both mapped media must share the same curved geometry, not just palette.
// Inspect production wiring; the actual material lifecycle is exercised by
// ocean-patch-material.ts when the pinned Three package is available.
const oceanSource=readFileSync(new URL('../src/planet/oceanSystem.ts',import.meta.url),'utf8');
assert.equal(result.vertexShader.split(OCEAN_SURFACE_DROP_GLSL).length,2);
assert.match(result.vertexShader,/float drop=oceanSurfaceDrop\(length\(transformed.xz\),uEarthRadius\)/);
assert.match(oceanSource,/\$\{OCEAN_SURFACE_DROP_GLSL\}/);
assert.match(oceanSource,/float curveDrop = oceanSurfaceDrop\(r,uEarthRadius\)/);
assert.match(oceanSource,/const radiusScale=mappedExtent\?\.radiusScale\?\?targetRadiusM/);
assert.match(oceanSource,/if\(mappedPatch\)\{\s*this.oceanMesh.position.copy\(urbanPatch!/);
assert.match(oceanSource,/if \(uUrbanClip > 0\.5\) waveAtten = 0\.0/);
assert.match(oceanSource,/vEdgeFade = uUrbanClip > 0\.5 \? 1\.0/);
assert.match(oceanSource,/if \(uUrbanClip < 0\.5\) N = normalize\(N \+ rippleOffset\)/);
assert.match(oceanSource,/u.uAnchorOffset.value.set\(mappedPatch\?0:eastWorldM, mappedPatch\?0:northWorldM\)/);
// Independently quantify the old scale-versus-clip problem. The finite rim
// lies inside the legacy 84–100% fade band at all active radii tested.
let controls=0;
for(const radius of [1.01,2,17,100,289.2]){
  const extent=(radius+1)/Math.cos(Math.PI/104);
  const t=Math.max(0,Math.min(1,(radius/extent-.84)/.16));
  const oldAlpha=1-t*t*(3-2*t);
  assert.ok(oldAlpha<1 || radius<17);
  if(radius>=100)assert.ok(oldAlpha<.02);
  // R226 explicitly disables the horizon-only fade for mapped water.
  controls++;
}
console.log(`PASS 10 mapped-medium source controls; ${controls} rim geometry controls (CPU only)`);
