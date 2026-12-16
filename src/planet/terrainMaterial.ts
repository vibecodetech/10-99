/**
 * R242 retains terrain visibility from either side; local patch handoff remains unchanged. See r242-terrain-integrity-audit.md.
 * File: src/planet/terrainMaterial.ts — planetary terrain presentation.
 * Purpose: construct the shared terrain material and its live render uniforms.
 * Responsibilities: shader installation, physical mesh vertex color, water handoff and local cutout.
 * Non-responsibilities: tile selection, physical terrain, asset residency.
 * Layer: L3 rendering; caller owns material and uniform lifecycle.
 * Depends on: three.
 * Consumers: terrainQuadtree.ts. Public surface: createTerrainMaterial,
 * TerrainShaderUniforms. Units: ECEF metres, metres, unit directions.
 * Invariants: no source mutation, no external calls, no tile ownership.
 * Determinism: fixed shader for supplied textures and uniforms.
 * Failure/limits: GLSL compilation requires browser validation; coarse
 * geometry and water surface interpolation are not surveyed geometry. R90
 * aSeaLift encodes supplied local-stage displacement from terrainTile.ts;
 * the legacy attribute name is retained for compatibility. R94 separates absolute
 * water handoff altitude (uCamAlt) from ground-relative texture detail (uCamAgl).
 * R96 cutout uses the patch geodetic up vector and same-hemisphere tangent distance,
 * no absolute 2000 m altitude limit. tests/local-terrain-surface.ts; CPU shader wiring only.
 * tests/ground-relative-detail.ts checks shader wiring without a GPU.
 * Tests: browser smoke, terrain coverage integration; knowledge:
 * 10-99/knowledge/project_engineering_reference/artifacts/planetary-continuity.md.
 * R178 removes orbital albedo/normal/specular/night baking and procedural orbital skin.
 * All altitudes render the same sampled mesh, with only local grain for close detail.
 * Status: implemented; GPU and owner validation pending. KB r178-orbit-audit.md.
 */
import * as THREE from 'three';

export interface TerrainShaderUniforms {
  uCamAlt: {value: number};
  uCamAgl: {value: number};
  uUrbanWaterHandoff:{value:number};
  uLodHeat: {value: number};
  uLocalCutoutCenter: {value: THREE.Vector3};
  uLocalCutoutRadius: {value: number};
  uLocalCutoutUp: {value: THREE.Vector3};
}

export function createTerrainMaterial():{material:THREE.MeshStandardMaterial;uniforms:TerrainShaderUniforms}{
  // One shared material prevents per-tile shader compilation.
    const uniforms: TerrainShaderUniforms = {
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
      // Match local terrain inspection visibility without changing tile ownership.
      side: THREE.DoubleSide,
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
          uniform float uCamAgl;
          uniform float uLodHeat;
          uniform vec3 uLocalCutoutCenter;
          uniform float uLocalCutoutRadius;
          uniform vec3 uLocalCutoutUp;
          varying vec3 vTerrainLocalPos;
          varying vec3 vTerrainWorldPos;
          varying vec3 vUnitDir;
          varying float vTerrainViewDist;`,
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
          `,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          // Close-range surface micro-grain for ground & aerial altitudes
          float detailFade = (1.0 - smoothstep(260.0, 32000.0, max(uCamAgl, vTerrainViewDist * 0.45)));
          vec3 p1 = vTerrainLocalPos * 0.045;
          vec3 p2 = vTerrainLocalPos * 0.17;
          float g1 = sin(p1.x + cos(p1.z * 1.13)) * cos(p1.y * 0.87 - sin(p1.x * 0.71));
          float g2 = sin(p2.x * 1.31 - p2.z * 0.93) * cos(p2.z * 1.19 + p2.y * 0.77);
          float grain = (g1 * 0.62 + g2 * 0.38) * 0.095 * detailFade;
          // Keep source vertex colors and physical mesh normals at every altitude.
          if (uLodHeat < 0.5) diffuseColor.rgb *= 1.0 + grain;`,
        );
    };

  return {material,uniforms};
}
