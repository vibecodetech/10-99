/**
 * File: src/planet/terrainQuadtree.ts — planetary terrain orchestration.
 * Purpose: select and render persistent WGS84 terrain representations.
 * Responsibilities: tile cache, culling, mesh lifecycle and material state.
 * Non-responsibilities: physical player coordinates, source acquisition.
 * Layer/state: L3; owns tile cache, frontier and render material.
 * Depends on: terrainTile.ts, terrainCoverage.ts, earthTextureBaker.ts,
 * geodesy/wgs84.ts, geodesy/floatingOrigin.ts, geospatial/geospatialPipeline.ts, three.
 * Consumers: earthSceneScript.ts; tests/terrain-coverage.ts exercises selection helper.
 * Public surface: TerrainQuadtree, updateStreaming, syncRenderState, getStats,
 * prewarmAround, clearTileCache, setWireframe, setLodHeatMode, dispose.
 * Units: ECEF metres, geodetic altitude metres, milliseconds, tile levels.
 * Invariants: ready roots pinned, full sibling readiness before refinement;
 * no permanent data deletion, no external runtime requests.
 * Lifecycle: bounded synchronous tile work; individual tile may exceed budget.
 * Failures/limits: coarse fallback not survey quality; worker/GPU timing unverified.
 * Knowledge: .aistudio/knowledge/project_engineering_reference/artifacts/planetary-continuity.md.
 * Status: implemented, full flight acceptance not verified.
 */
import * as THREE from 'three';
import {selectTerrainFrontier,shouldRefineTerrain,buildWithinBudget} from './terrainCoverage.ts';

import {WGS84_A, WGS84_B} from '../constants.ts';
import {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import {
  cubeFaceUvToUnitDir,
  ecefToGeodetic,
  geodeticToEcef,
  unitDirToLatLon,
} from '../geodesy/wgs84.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import {EcefVec3} from '../types.ts';
import {BakedEarthTextures, bakeOfflineEarthTextures} from './earthTextureBaker.ts';
import {
  buildTerrainTile,
  BuiltTerrainTile,
  makeTileId,
  TerrainTileKey,
} from './terrainTile.ts';

interface QuadNode {
  key: TerrainTileKey;
  id: string;
  centerEcef: EcefVec3;
  centerNormal: EcefVec3;
  approxSpanMeters: number;
  children: QuadNode[] | null;
}

const MAX_LOD_LEVEL = 13;
const MAX_CACHED_TILES = 760;
const BUILDS_PER_FRAME = 10;

interface TerrainShaderUniforms {
  uSatAlbedo: {value: THREE.Texture};
  uSatNormal: {value: THREE.Texture};
  uSatSpec: {value: THREE.Texture};
  uSatNight: {value: THREE.Texture};
  uSunDir: {value: THREE.Vector3};
  uTime: {value: number};
  uCamAlt: {value: number};
  uLodHeat: {value: number};
  uLocalCutoutCenter: {value: THREE.Vector3};
  uLocalCutoutRadius: {value: number};
}

/**
 * Hierarchical Cube-Sphere Quadtree Planetary Streaming Manager.
 *
 * Dynamically subdivides Earth's 6 WGS84 cube-sphere faces from orbital scale
 * (level 0, ~10,000 km) down to street-adjacent patches (level 13, ~1.2 km).
 *
 * Orbital & Ground Visual Upgrades:
 * - Seam-free spherical projection of offline baked satellite albedo, 3D Sobel
 *   topographic relief normals, ocean specular glint mask, night-side city lights,
 *   and drifting cloud shadows from space.
 * - FrontSide culling with outward-wound skirts (zero backface bleed-through).
 * - Analytical circular local-patch cutout (`uLocalCutoutCenter/Radius`) so
 *   quadtree tiles never overlap or z-fight with LocalEnvironment's micro-terrain.
 */
export class TerrainQuadtree extends THREE.Group {
  private readonly roots: QuadNode[] = [];
  private readonly tileCache = new Map<string, BuiltTerrainTile>();
  private readonly activeMeshes = new Map<string, THREE.Mesh>();
  private readonly buildQueue: TerrainTileKey[] = [];
  private readonly queuedIds = new Set<string>();
  private readonly earthTextures: BakedEarthTextures;
  private readonly material: THREE.MeshStandardMaterial;
  private readonly shaderUniforms: TerrainShaderUniforms;

  private readonly splitHistory=new Set<string>();
  private frameCounter = 0;
  private lodHeatEnabled = false;
  private lastActiveCount = 0;
  private lastMaxLod = 0;
  private lastTriangles = 0;

  private readonly frustum = new THREE.Frustum();
  private readonly projScreenMatrix = new THREE.Matrix4();
  private readonly tempSphere = new THREE.Sphere();
  private readonly tempLocalPos = new THREE.Vector3();

  private readonly maxLodLevel: number;
  private readonly defaultBuildsPerFrame: number;

  constructor(
    private readonly pipeline: GeospatialPipeline,
    isSoftwareGl = false,
  ) {
    super();
    this.name = 'WGS84TerrainQuadtree';
    this.maxLodLevel = isSoftwareGl ? 9 : MAX_LOD_LEVEL;
    this.defaultBuildsPerFrame = isSoftwareGl ? 3 : BUILDS_PER_FRAME;
    this.earthTextures = bakeOfflineEarthTextures(pipeline, isSoftwareGl);

    this.shaderUniforms = {
      uSatAlbedo: {value: this.earthTextures.albedoMap},
      uSatNormal: {value: this.earthTextures.normalMap},
      uSatSpec: {value: this.earthTextures.specularMaskMap},
      uSatNight: {value: this.earthTextures.nightLightsMap},
      uSunDir: {value: new THREE.Vector3(0.6, -0.6, 0.4).normalize()},
      uTime: {value: 0},
      uCamAlt: {value: 1000},
      uLodHeat: {value: 0},
      uLocalCutoutCenter: {value: new THREE.Vector3(0, -1e9, 0)},
      uLocalCutoutRadius: {value: 0},
    };

    this.material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.04,
      side: THREE.FrontSide,
    });

    this.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.shaderUniforms);

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute vec3 aUnitDir;
          attribute vec3 aSeaLift;
          uniform float uCamAlt;
          varying vec3 vTerrainLocalPos;
          varying vec3 vTerrainWorldPos;
          varying vec3 vUnitDir;
          varying float vTerrainViewDist;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          // Lift only submerged vertices into the distant water representation.
          // Physical bathymetry stays unchanged; local ocean owns near water.
          transformed += aSeaLift * smoothstep(700.0, 1400.0, uCamAlt);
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
          uniform float uCamAlt;
          uniform float uLodHeat;
          uniform vec3 uLocalCutoutCenter;
          uniform float uLocalCutoutRadius;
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
          if (uLocalCutoutRadius > 1.0) {
            vec3 dCut = vTerrainWorldPos - uLocalCutoutCenter;
            vec3 tangentD = dCut - earthUnit * dot(dCut, earthUnit);
            if (dot(tangentD, tangentD) < uLocalCutoutRadius * uLocalCutoutRadius && abs(dot(dCut, earthUnit)) < 2000.0) {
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

          float orbitalBlend = smoothstep(4500.0, 42000.0, max(uCamAlt, vTerrainViewDist * 0.45));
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

    for (let face = 0; face < 6; face++) {
      this.roots.push(this.createNode({face, level: 0, x: 0, y: 0}));
    }
    this.ensureRootCoverage();
  }

  /** Pinned coarse faces are always available before a frame is published. */
  private ensureRootCoverage():void {
    for(const node of this.roots)if(!this.tileCache.has(node.id)){
      this.tileCache.set(node.id,buildTerrainTile(node.key,this.pipeline,this.lodHeatEnabled));
    }
  }

  private createNode(key: TerrainTileKey): QuadNode {
    const span = 2.0 / (1 << key.level);
    const uMid = -1.0 + (key.x + 0.5) * span;
    const vMid = -1.0 + (key.y + 0.5) * span;
    const dir = cubeFaceUvToUnitDir(key.face, uMid, vMid);
    const {latDeg, lonDeg} = unitDirToLatLon(dir.x, dir.y, dir.z);
    const centerEcef = geodeticToEcef(latDeg, lonDeg, 0);
    return {
      key,
      id: makeTileId(key),
      centerEcef,
      centerNormal: dir,
      approxSpanMeters: (Math.PI * 0.5 * WGS84_A) / (1 << key.level),
      children: null,
    };
  }

  setWireframe(enabled: boolean): void {
    this.material.wireframe = enabled;
  }

  setLodHeatMode(enabled: boolean): void {
    if (this.lodHeatEnabled === enabled) return;
    this.lodHeatEnabled = enabled;
    this.shaderUniforms.uLodHeat.value = enabled ? 1.0 : 0.0;
    this.clearTileCache();
    this.ensureRootCoverage();
  }

  /**
   * Synchronizes orbital lighting, time, camera altitude, and the LocalEnvironment
   * circular cutout window so quadtree tiles never z-fight with the micro-terrain patch.
   */
  syncRenderState(
    sunDir: THREE.Vector3,
    elapsedSec: number,
    cameraAltMeters: number,
    localCutoutCenter: THREE.Vector3 | null,
    localCutoutRadius: number,
  ): void {
    this.shaderUniforms.uSunDir.value.copy(sunDir);
    this.shaderUniforms.uTime.value = elapsedSec;
    this.shaderUniforms.uCamAlt.value = cameraAltMeters;
    if (localCutoutCenter && localCutoutRadius > 1) {
      this.shaderUniforms.uLocalCutoutCenter.value.copy(localCutoutCenter);
      this.shaderUniforms.uLocalCutoutRadius.value = localCutoutRadius;
    } else {
      this.shaderUniforms.uLocalCutoutRadius.value = 0;
    }
  }

  getEarthTextureDimensions(): {width: number; height: number} {
    return {width: this.earthTextures.width, height: this.earthTextures.height};
  }

  clearTileCache(): void {
    for (const mesh of this.activeMeshes.values()) {
      this.remove(mesh);
    }
    this.activeMeshes.clear();
    for (const tile of this.tileCache.values()) {
      tile.geometry.dispose();
    }
    this.tileCache.clear();
    this.buildQueue.length = 0;
    this.queuedIds.clear();
    this.splitHistory.clear();
  }

  /**
   * Synchronously pre-warms root & target-area tiles (used on initial Belize spawn
   * and developer teleportation so the world appears solid immediately).
   */
  prewarmAround(cameraEcef: EcefVec3, camera: THREE.Camera, origin: FloatingOrigin): void {
    for (let pass = 0; pass < 10; pass++) {
      this.updateStreaming(cameraEcef, camera, origin, 24);
      if (this.buildQueue.length === 0) break;
    }
  }

  updateStreaming(
    cameraEcef: EcefVec3,
    camera: THREE.Camera,
    origin: FloatingOrigin,
    maxBuildsThisFrame = this.defaultBuildsPerFrame,
  ): void {
    this.frameCounter += 1;
    this.ensureRootCoverage();

    camera.updateMatrixWorld(true);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    this.projScreenMatrix.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    this.frustum.setFromProjectionMatrix(this.projScreenMatrix);

    const camRadius = Math.hypot(cameraEcef.x, cameraEcef.y, cameraEcef.z);
    // Use ellipsoidal geodetic altitude, not radius minus polar radius.
    const camAltitude = Math.max(1.0,ecefToGeodetic(cameraEcef.x,cameraEcef.y,cameraEcef.z).altMeters);
    const effectiveHorizonR = WGS84_B - 18_000;
    const horizonCos = Math.min(
      0.985,
      effectiveHorizonR / Math.max(effectiveHorizonR + 1, camRadius),
    );

    const desiredIds = new Set<string>();
    this.buildQueue.length = 0;
    this.queuedIds.clear();

    let maxLod = 0;

    for (let i = 0; i < this.roots.length; i++) {
      this.traverseNode(
        this.roots[i],
        cameraEcef,
        camRadius,
        camAltitude,
        horizonCos,
        origin,
        desiredIds,
        (lvl) => {
          if (lvl > maxLod) maxLod = lvl;
        },
      );
    }

    this.buildQueue.sort((a, b) => a.level - b.level);
    // Limit main-thread work by elapsed time as well as tile count. Root
    // coverage remains visible while delayed detail builds complete.
    buildWithinBudget(this.buildQueue,maxBuildsThisFrame,maxBuildsThisFrame===24?18:5,()=>performance.now(),key=>{
      const id = makeTileId(key);
      if (!this.tileCache.has(id)) {
        const built = buildTerrainTile(key, this.pipeline, this.lodHeatEnabled);
        built.lastUsedFrame = this.frameCounter;
        this.tileCache.set(id, built);
      }
    });

    for (const [id, mesh] of this.activeMeshes.entries()) {
      if (!desiredIds.has(id)) {
        this.remove(mesh);
        this.activeMeshes.delete(id);
      }
    }

    let totalTriangles = 0;
    for (const id of desiredIds) {
      const tile = this.tileCache.get(id);
      if (!tile) continue;
      tile.lastUsedFrame = this.frameCounter;
      let mesh = this.activeMeshes.get(id);
      if (!mesh) {
        mesh = new THREE.Mesh(tile.geometry, this.material);
        mesh.receiveShadow = true;
        mesh.castShadow = false;
        mesh.frustumCulled = false;
        this.add(mesh);
        this.activeMeshes.set(id, mesh);
      }
      origin.ecefToLocal(tile.centerEcef, mesh.position);
      totalTriangles += tile.triangleCount;
    }

    this.evictCacheIfOversized();
    this.lastActiveCount = this.activeMeshes.size;
    this.lastMaxLod = maxLod;
    this.lastTriangles = totalTriangles;
  }

  private traverseNode(
    node: QuadNode,
    cameraEcef: EcefVec3,
    camRadius: number,
    camAltitude: number,
    horizonCos: number,
    origin: FloatingOrigin,
    desiredIds: Set<string>,
    onLod: (level: number) => void,
  ): void {
    // Select an atomic coverage frontier; never expose only cached siblings.
    // Culling applies to ready nodes only, not to the existence of the world.
    selectTerrainFrontier(node,n=>this.tileCache.has(n.id),n=>{
      const dot=(n.centerNormal.x*cameraEcef.x+n.centerNormal.y*cameraEcef.y+n.centerNormal.z*cameraEcef.z)/camRadius;
      const margin=Math.min(1.25,(n.approxSpanMeters/WGS84_B)*1.65+.04);
      if(n.key.level>=2&&dot<horizonCos-margin)return false;
      if(n.key.level>=1){
        origin.ecefToLocal(n.centerEcef,this.tempLocalPos);
        this.tempSphere.set(this.tempLocalPos,n.approxSpanMeters*.95+14000);
        if(!this.frustum.intersectsSphere(this.tempSphere))return false;
      }
      return true;
    },n=>{
      const dist=Math.hypot(n.centerEcef.x-cameraEcef.x,n.centerEcef.y-cameraEcef.y,n.centerEcef.z-cameraEcef.z);
      const split=n.key.level<this.maxLodLevel&&shouldRefineTerrain(dist,n.approxSpanMeters*(1-.10*THREE.MathUtils.smoothstep(camAltitude,100000,140000)),this.splitHistory.has(n.id));
      if(!split){this.splitHistory.delete(n.id);return null;}
      this.splitHistory.add(n.id);
      if(!n.children){
        const level=n.key.level+1,x=n.key.x*2,y=n.key.y*2,face=n.key.face;
        n.children=[this.createNode({face,level,x,y}),this.createNode({face,level,x:x+1,y}),
          this.createNode({face,level,x,y:y+1}),this.createNode({face,level,x:x+1,y:y+1})];
      }
      return n.children;
    },n=>this.enqueueBuild(n.key,n.id),desiredIds);
    // Selected levels describe the actual rendered frontier, not requested work.
    for(const id of desiredIds){const tile=this.tileCache.get(id);if(tile)onLod(tile.key.level);}
  }

  private enqueueBuild(key: TerrainTileKey, id: string): void {
    if (this.queuedIds.has(id)) return;
    this.queuedIds.add(id);
    this.buildQueue.push(key);
  }

  private evictCacheIfOversized(): void {
    if (this.tileCache.size <= MAX_CACHED_TILES) return;
    const entries = Array.from(this.tileCache.values())
      .filter((t) => t.key.level > 3 && !this.activeMeshes.has(t.id))
      .sort((a, b) => a.lastUsedFrame - b.lastUsedFrame);

    const toRemove = this.tileCache.size - MAX_CACHED_TILES;
    for (let i = 0; i < Math.min(toRemove, entries.length); i++) {
      const tile = entries[i];
      tile.geometry.dispose();
      this.tileCache.delete(tile.id);
      this.splitHistory.delete(tile.id);
    }
  }

  getStats(): {
    activeTiles: number;
    cachedTiles: number;
    queuedBuilds: number;
    maxLodLevel: number;
    visibleTriangles: number;
  } {
    return {
      activeTiles: this.lastActiveCount,
      cachedTiles: this.tileCache.size,
      queuedBuilds: this.buildQueue.length,
      maxLodLevel: this.lastMaxLod,
      visibleTriangles: this.lastTriangles,
    };
  }

  dispose(): void {
    this.clearTileCache();
    this.earthTextures.dispose();
    this.material.dispose();
  }
}
