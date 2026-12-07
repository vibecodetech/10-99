/**
 * File: src/planet/terrainMaterial.ts — planetary terrain presentation.
 * Purpose: construct the shared terrain material and its live render uniforms.
 * Responsibilities: shader installation, texture bindings and visual blending.
 * Non-responsibilities: tile selection, physical terrain, asset residency.
 * Layer: L3 rendering; caller owns material and uniform lifecycle.
 * Depends on: three, earthTextureBaker.ts type contract.
 * Consumers: terrainQuadtree.ts. Public surface: createTerrainMaterial,
 * TerrainShaderUniforms. Units: ECEF metres, seconds, texture UVs.
 * Invariants: no source mutation, no external calls, no tile ownership.
 * Determinism: fixed shader for supplied textures and uniforms.
 * Failure/limits: GLSL compilation requires browser validation; coarse
 * imagery and water surface interpolation are not surveyed geometry. R90
 * aSeaLift encodes supplied local-stage displacement from terrainTile.ts;
 * the legacy attribute name is retained for compatibility. R94 separates absolute
 * water handoff altitude (uCamAlt) from ground-relative texture detail (uCamAgl).
 * R96 cutout uses the patch geodetic up vector and same-hemisphere tangent distance,
 * no absolute 2000 m altitude limit. tests/local-terrain-surface.ts; CPU shader wiring only.
 * tests/ground-relative-detail.ts checks shader wiring without a GPU.
 * Tests: browser smoke, terrain coverage integration; knowledge:
 * .aistudio/knowledge/project_engineering_reference/artifacts/planetary-continuity.md.
 * Status: extracted from existing implementation; exact build verification pending.
 */
import * as THREE from 'three';
import type {BakedEarthTextures} from './earthTextureBaker.ts';

export interface TerrainShaderUniforms {
  uSatAlbedo: {value: THREE.Texture};
  uSatNormal: {value: THREE.Texture};
  uSatSpec: {value: THREE.Texture};
  uSatNight: {value: THREE.Texture};
  uSunDir: {value: THREE.Vector3};
  uTime: {value: number};
  uCamAlt: {value: number};
  uCamAgl: {value: number};
  uUrbanWaterHandoff:{value:number};
  uLodHeat: {value: number};
  uLocalCutoutCenter: {value: THREE.Vector3};
  uLocalCutoutRadius: {value: number};
  uLocalCutoutUp: {value: THREE.Vector3};
}

export function createTerrainMaterial(earthTextures:BakedEarthTextures):{material:THREE.MeshStandardMaterial;uniforms:TerrainShaderUniforms}{
  // One shared material prevents per-tile shader compilation.
    const uniforms: TerrainShaderUniforms = {
      uSatAlbedo: {value: earthTextures.albedoMap},
      uSatNormal: {value: earthTextures.normalMap},
      uSatSpec: {value: earthTextures.specularMaskMap},
      uSatNight: {value: earthTextures.nightLightsMap},
      uSunDir: {value: new THREE.Vector3(0.6, -0.6, 0.4).normalize()},
      uTime: {value: 0},
      uCamAlt: {value: 1000},
      uCamAgl: {value: 1000},
      uUrbanWaterHandoff:{value:0},
      uLodHeat: {value: 0},
      uLocalCutoutCenter: {value: new THREE.Vector3(0, -1e9, 0)},
      uLocalCutoutRadius: {value: 0},
      uLocalCutoutUp: {value: new THREE.Vector3(0,0,1)},
    };

    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.04,
      side: THREE.FrontSide,
    });

    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute vec3 aUnitDir;
          attribute vec3 aSeaLift;
          uniform float uCamAlt;
          uniform float uUrbanWaterHandoff;
          varying vec3 vTerrainLocalPos;
          varying vec3 vTerrainWorldPos;
          varying vec3 vUnitDir;
          varying float vTerrainViewDist;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          // Lift only classified wet vertices to their supplied local water stage.
          // Physical bathymetry stays unchanged; local ocean owns near water.
          // Outside the clipped urban micro-patch, tiles own the water representation.
          transformed += aSeaLift * max(uUrbanWaterHandoff,smoothstep(700.0, 1400.0, uCamAlt));
          vTerrainLocalPos = position;
          vUnitDir = aUnitDir;`,
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vec4 terrainWp = modelMatrix * vec4(transformed, 1.0);
          vTerrainWorldPos = terrainWp.xyz;
          vTerrainViewDist = length(mvPosition.xyz);`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform sampler2D uSatAlbedo;
          uniform sampler2D uSatNormal;
          uniform sampler2D uSatSpec;
          uniform sampler2D uSatNight;
          uniform vec3 uSunDir;
          uniform float uTime;
          uniform float uCamAgl;
          uniform float uLodHeat;
          uniform vec3 uLocalCutoutCenter;
          uniform float uLocalCutoutRadius;
          uniform vec3 uLocalCutoutUp;
          varying vec3 vTerrainLocalPos;
          varying vec3 vTerrainWorldPos;
          varying vec3 vUnitDir;
          varying float vTerrainViewDist;

          float satHash(vec3 p) {
            p = fract(p * 0.3183099 + 0.1);
            p *= 17.0;
            return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
          }
          float satNoise(vec3 x) {
            vec3 i = floor(x);
            vec3 f = fract(x);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(mix(satHash(i + vec3(0,0,0)), satHash(i + vec3(1,0,0)), f.x),
                  mix(satHash(i + vec3(0,1,0)), satHash(i + vec3(1,1,0)), f.x), f.y),
              mix(mix(satHash(i + vec3(0,0,1)), satHash(i + vec3(1,0,1)), f.x),
                  mix(satHash(i + vec3(0,1,1)), satHash(i + vec3(1,1,1)), f.x), f.y),
              f.z
            );
          }
          float satFbm(vec3 p) {
            float v = 0.0;
            float a = 0.52;
            for (int i = 0; i < 3; i++) {
              v += a * satNoise(p);
              p = p * 2.07 + vec3(1.7, 9.2, 4.3);
              a *= 0.5;
            }
            return v;
          }
          float satRidged(vec3 p) {
            float v = 0.0;
            float a = 0.54;
            for (int i = 0; i < 3; i++) {
              float n = 1.0 - abs(satNoise(p) * 2.0 - 1.0);
              v += a * (n * n);
              p = p * 2.13 + vec3(5.3, 2.1, 8.7);
              a *= 0.5;
            }
            return v;
          }`,
        )
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
          vec3 earthUnit = normalize(vUnitDir);
          // Project into the actual patch's ellipsoid tangent frame. A
          // hemisphere gate excludes the antipode without a sea-level height cap.
          if (uLocalCutoutRadius > 1.0 && dot(earthUnit, uLocalCutoutUp) > 0.0) {
            vec3 dCut = vTerrainWorldPos - uLocalCutoutCenter;
            vec3 tangentD = dCut - uLocalCutoutUp * dot(dCut, uLocalCutoutUp);
            if (dot(tangentD, tangentD) < uLocalCutoutRadius * uLocalCutoutRadius) {
              discard;
            }
          }
          // Seamless spherical equirectangular coordinates (zero antimeridian UV tear)
          float eqLon = atan(earthUnit.y, earthUnit.x);
          float eqLat = asin(clamp(earthUnit.z, -1.0, 1.0));
          vec2 eqUv = vec2(eqLon * 0.15915494309 + 0.5, eqLat * 0.31830988618 + 0.5);
          vec2 duvDx = dFdx(eqUv);
          vec2 duvDy = dFdy(eqUv);
          duvDx.x = fract(duvDx.x + 0.5) - 0.5;
          duvDy.x = fract(duvDy.x + 0.5) - 0.5;

          float orbitalBlend = smoothstep(4500.0, 42000.0, max(uCamAgl, vTerrainViewDist * 0.45));
          vec4 satAlbedoSample = textureGrad(uSatAlbedo, eqUv, duvDx, duvDy);
          vec4 satSpecSample = textureGrad(uSatSpec, eqUv, duvDx, duvDy);
          vec4 satNormalSample = textureGrad(uSatNormal, eqUv, duvDx, duvDy);
          vec4 satNightSample = textureGrad(uSatNight, eqUv, duvDx, duvDy);

          // Infinite-resolution GPU fractal shoreline refinement (eliminates blocky texels at 350-1,200 km)
          // Preserve the baked land mask; noise must not invent geographical shorelines.
           float coastNoise = 0.0;
          float sharpLand = smoothstep(0.47, 0.53, satSpecSample.a + coastNoise);
          float sharpOcean = 1.0 - sharpLand;
          float satRidgeDetail = satRidged(earthUnit * 165.0);`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          // Close-range surface micro-grain for ground & aerial altitudes
          float detailFade = (1.0 - smoothstep(260.0, 32000.0, vTerrainViewDist));
          vec3 p1 = vTerrainLocalPos * 0.045;
          vec3 p2 = vTerrainLocalPos * 0.17;
          float g1 = sin(p1.x + cos(p1.z * 1.13)) * cos(p1.y * 0.87 - sin(p1.x * 0.71));
          float g2 = sin(p2.x * 1.31 - p2.z * 0.93) * cos(p2.z * 1.19 + p2.y * 0.77);
          float grain = (g1 * 0.62 + g2 * 0.38) * 0.095 * detailFade;
          vec3 groundCol = diffuseColor.rgb * (1.0 + grain);

          // Multi-octave GPU geological micro-detail so mid-orbit & space look razor-sharp
          float satMicroLow = satFbm(earthUnit * 95.0);
          float satMicroHigh = satNoise(earthUnit * 340.0);
          float landDetail = (satMicroLow - 0.5) * 0.24 + (satMicroHigh - 0.5) * 0.12 + (satRidgeDetail - 0.45) * 0.16;
          vec3 landSatCol = satAlbedoSample.rgb * (1.0 + landDetail);

          // Crisp shallow coastal reef & deep pelagic ocean coloration along sharpened shoreline
          float coastBand = (1.0 - smoothstep(0.34, 0.50, satSpecSample.a + coastNoise));
          vec3 shallowTint = vec3(0.032, 0.24, 0.38) * (0.75 + satSpecSample.b * 0.85);
          vec3 oceanSatCol = mix(shallowTint, satAlbedoSample.rgb, coastBand);
          oceanSatCol *= 1.0 + (satMicroLow - 0.5) * 0.09;

          vec3 satCol = mix(oceanSatCol, landSatCol, sharpLand);
          // Subtle sandy coastal rim right at shoreline transition
          float shoreRim = exp(-pow((satSpecSample.a + coastNoise - 0.5) * 28.0, 2.0)) * (0.4 + satSpecSample.b * 0.6);
          satCol = mix(satCol, vec3(0.62, 0.58, 0.46), shoreRim * 0.24 * orbitalBlend);

          // Synced swirling cloud shadows cast onto sunlit Earth
          float cloudShadow = 1.0;
          if (orbitalBlend > 0.02) {
            float drift = uTime * 0.00018;
            float cd = cos(drift);
            float sd = sin(drift);
            vec3 sp = normalize(earthUnit - uSunDir * 0.0042);
            vec3 cp = vec3(sp.x * cd - sp.y * sd, sp.x * sd + sp.y * cd, sp.z);
            vec3 sw = vec3(
              satFbm(cp * 3.4 + vec3(4.1, 1.3, 2.7)) - 0.5,
              satFbm(cp * 3.4 + vec3(11.7, 6.2, 8.4)) - 0.5,
              satFbm(cp * 3.4 + vec3(19.3, 14.8, 3.1)) - 0.5
            );
            vec3 cq = normalize(cp + sw * 0.24);
            float absZ = abs(cp.z);
            float latBand =
              0.86 +
              0.24 * exp(-pow(cp.z * 5.0, 2.0)) +
              0.22 * exp(-pow((absZ - 0.70) * 5.0, 2.0)) -
              0.14 * exp(-pow((absZ - 0.36) * 6.0, 2.0));
            float cn = satFbm(cq * 5.6) * 0.62 + satFbm(cq * 14.5 + sw * 1.15) * 0.38;
            float cMask = smoothstep(0.50, 0.78, cn * latBand);
            cloudShadow = 1.0 - cMask * 0.28 * orbitalBlend;
          }

          if (uLodHeat < 0.5) {
            diffuseColor.rgb = mix(groundCol, satCol * cloudShadow, orbitalBlend);
          } else {
            diffuseColor.rgb = groundCol;
          }`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          float satRough = mix(0.86, 0.16, sharpOcean);
          roughnessFactor = mix(roughnessFactor, satRough, orbitalBlend);`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          // Perturb view-space normal with baked Sobel 3D relief + GPU ridged mountain micro-slopes
          if (orbitalBlend > 0.02) {
            vec3 mapN = satNormalSample.xyz * 2.0 - 1.0;
            vec3 eastW = vec3(-earthUnit.y, earthUnit.x, 0.0);
            float eastLen = length(eastW);
            eastW = eastLen > 0.001 ? eastW / eastLen : vec3(1.0, 0.0, 0.0);
            vec3 northW = normalize(cross(earthUnit, eastW));

            // Analytical GPU micro-relief gradient on land for crisp 3D ridges at mid-orbit
            float eps = 0.0018;
            float rE = satRidged((earthUnit + eastW * eps) * 165.0) - satRidgeDetail;
            float rN = satRidged((earthUnit + northW * eps) * 165.0) - satRidgeDetail;
            float reliefStr = 2.15 * orbitalBlend * sharpLand;
            vec3 reliefWorldN = normalize(
              earthUnit +
              (eastW * (mapN.x + rE * 1.35) + northW * (mapN.y + rN * 1.35)) * reliefStr
            );
            vec3 reliefViewN = normalize((viewMatrix * vec4(reliefWorldN, 0.0)).xyz);
            normal = normalize(mix(normal, reliefViewN, orbitalBlend * 0.90));
          }`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          if (orbitalBlend > 0.02) {
            vec3 sunUnit = normalize(uSunDir);
            float sunDot = dot(earthUnit, sunUnit);
            // Night-side golden metropolitan lights across Americas & global cities
            float nightMask = (1.0 - smoothstep(-0.18, 0.08, sunDot));
            vec3 cityGlow = satNightSample.rgb * nightMask * orbitalBlend * sharpLand * 1.65;

            // Crisp atmospheric limb Fresnel strictly on Earth's curved horizon from orbit
            vec3 viewDirW = normalize(cameraPosition - vTerrainWorldPos);
            float ndotvOrb = clamp(dot(earthUnit, viewDirW), 0.0, 1.0);
            float limbFresnel = pow(1.0 - ndotvOrb, 4.4);
            float dayLit = smoothstep(-0.12, 0.24, sunDot);
            vec3 atmosLimb = vec3(0.14, 0.42, 0.88) * limbFresnel * dayLit * orbitalBlend * 0.20;

            // Controlled dual-lobe solar glint over oceans without saturating coastal turquoise
            float waveSpark = (satNoise(earthUnit * 420.0 + vec3(uTime * 0.015, 0.0, 0.0)) - 0.5) * 0.04;
            vec3 oceanN = normalize(earthUnit + vec3(waveSpark, -waveSpark, waveSpark * 0.5));
            vec3 halfVec = normalize(sunUnit + viewDirW);
            float ndoth = max(dot(oceanN, halfVec), 0.0);
            float glintCore = pow(ndoth, 150.0) * 0.50;
            float glintSheen = pow(ndoth, 28.0) * 0.065;
            vec3 glintColor = vec3(1.0, 0.94, 0.84) * (glintCore + glintSheen) * sharpOcean * dayLit * orbitalBlend;

            totalEmissiveRadiance += cityGlow + atmosLimb + glintColor;
          }`,
        );
    };

  return {material,uniforms};
}
