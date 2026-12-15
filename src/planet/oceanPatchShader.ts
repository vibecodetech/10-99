/**
 * File: src/planet/oceanPatchShader.ts — pure mapped water shader composition.
 * L3 presentation; owns finite clip source and stock shader augmentation, not
 * Three material lifecycle, uniforms, water stages, geography, GPU execution or IO.
 * Dependencies: none; consumers oceanPatchMaterial.ts, oceanSystem.ts.
 * Exports OCEAN_PATCH_CLIP_GLSL, OCEAN_SURFACE_DROP_GLSL, buildOceanPatchShaders; metres and unit up.
 * Deterministic for input strings. All expected anchors must appear exactly once;
 * no partial modification if an anchor is missing or duplicated.
 * Tests tests/ocean-patch-shader.ts; KB artifacts/r225-ocean-audit.md.
 * Status: R226 CPU string composition and common mapped curvature; actual GLSL compiler validation pending.
 * See artifacts/r226-release-audit.md; no physical datum change.
 */
/** Common rationalized spherical render sag; not a surveyed ellipsoid surface. */
export const OCEAN_SURFACE_DROP_GLSL=/* glsl */`
float oceanSurfaceDrop(float radialM, float earthRadiusM) {
  float r=min(radialM,earthRadiusM*0.35);
  return r*r/(earthRadiusM+sqrt(max(1.0,earthRadiusM*earthRadiusM-r*r)));
}
`;

/** Match terrainMaterial.ts tangent-distance cutout; equality belongs to tiles. */
export const OCEAN_PATCH_CLIP_GLSL=/* glsl */`
  vec3 dPatch = vWorldPos - uUrbanClipCenter;
  vec3 tangentPatch = dPatch - uUrbanClipUp * dot(dPatch, uUrbanClipUp);
  if (uUrbanClip > 0.5 && dot(tangentPatch, tangentPatch) >= uUrbanClipRadius * uUrbanClipRadius) discard;
  if (uChannelMaskActive > 0.5) {
    vec2 channelUv = vec2(dot(dPatch,uChannelEast),dot(dPatch,uChannelSouth))/uChannelSpanM+vec2(0.5);
    if (all(greaterThanEqual(channelUv,vec2(0.0))) && all(lessThanEqual(channelUv,vec2(1.0))) && texture2D(uChannelMask,channelUv).r > 0.5) discard;
  }
`;

/** Validate all anchors before modifying either shader. */
function requireShaderAnchors(source:string,names:readonly string[]):void {
  for(const name of names){
    const token=`#include <${name}>`;
    if(source.split(token).length!==2)throw new Error(`Invalid mapped ocean shader anchor: ${name}`);
  }
}

/** Construct both shader strings only after validating all required stock hooks. */
export function buildOceanPatchShaders(vertexShader:string,fragmentShader:string):{vertexShader:string;fragmentShader:string} {
  requireShaderAnchors(vertexShader,['common','beginnormal_vertex','begin_vertex','project_vertex']);
  requireShaderAnchors(fragmentShader,['common','clipping_planes_fragment']);
  const vertex=vertexShader
      .replace('#include <common>',`#include <common>
        uniform float uRadiusScale;
        uniform float uEarthRadius;
        varying vec3 vWorldPos;
        ${OCEAN_SURFACE_DROP_GLSL}`)
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        objectNormal=normalize(vec3(position.x*uRadiusScale/uEarthRadius,1.0,position.z*uRadiusScale/uEarthRadius));`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        transformed.xz *= uRadiusScale;
        float drop=oceanSurfaceDrop(length(transformed.xz),uEarthRadius);
        transformed.y=-0.03-drop;`)
      .replace('#include <project_vertex>',`#include <project_vertex>
        vWorldPos=(modelMatrix*vec4(transformed,1.0)).xyz;`);
  const fragment=fragmentShader
      .replace('#include <common>',`#include <common>
        varying vec3 vWorldPos;
        uniform float uUrbanClip;
        uniform vec3 uUrbanClipCenter;
        uniform vec3 uUrbanClipUp;
        uniform float uUrbanClipRadius;
        uniform sampler2D uChannelMask;
        uniform float uChannelMaskActive;
        uniform vec3 uChannelEast;
        uniform vec3 uChannelSouth;
        uniform float uChannelSpanM;`)
      .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>\n${OCEAN_PATCH_CLIP_GLSL}`);
  return {vertexShader:vertex,fragmentShader:fragment};
}
