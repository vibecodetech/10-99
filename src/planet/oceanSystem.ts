/**
 * File: src/planet/oceanSystem.ts — local curved ocean rendering.
 * L3 rendering; owns polar ocean mesh, shader and uniforms, no physical terrain,
 * channel stages, collision, surveyed geography or external IO. Depends on
 * three, constants.ts, floatingOrigin.ts, wgs84.ts and types.ts; consumer
 * earthSceneScript.ts receives LocalEnvironment.getCutoutState(). Metres,
 * WGS84 coordinates, seconds; deterministic for camera/time/patch inputs.
 * v0.1.116 local visible canal raster excludes competing ocean fragments.
 * Texture is borrowed; localEnvironment owns disposal. R224 uses oceanPatchTopology.ts
 * and oceanPatchMaterial.ts, matching terrainTileColor.ts and terrainMaterial.ts
 * for mapped above-water presentation. Calm clipped surface is provisional;
 * open ocean/submerged keep legacy material. GPU/visual acceptance pending.
 * R226 mapped geometry is medium-independent: both sides use the same
 * resident footprint, curvature and sea stage. Procedural waves/rim fade
 * remain exclusive to the unbounded horizon. See r226-release-audit.md.
 * R229 shared production admission also preflights scene and warmup before
 * coarse cutout publication; artifacts/r229-admission-audit.md.
 * R225 oceanPatchFootprint.ts validates the tangent frame, bounds calm patch
 * tessellation and anchors it to the resident patch; oceanPatchShader.ts composes
 * both clip paths. Hidden masks are released.
 * Tests ocean-patch-topology.ts, ocean-patch-material.ts (medium integration),
 * ocean-patch-footprint.ts, ocean-patch-shader.ts;
 * KB r224-video-audit.md and r225-ocean-audit.md. Existing mapped eligibility retained.
 * R93 uses shared physical camera medium, not altitude sign; no ocean geometry change.
 * Tests urban-engine-continuity.ts and free-flight-stage.ts; knowledge recording-audit-register.md, planetary-continuity.md.
 */
import * as THREE from 'three';

import {WGS84_A} from '../constants.ts';
import {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import {geodeticToEcef} from '../geodesy/wgs84.ts';
// Renderer ENU orientation uses geodesy/enuQuaternion.ts; numerical WGS84 math stays in wgs84.ts.
import {setEnuQuaternion} from '../geodesy/enuQuaternion.ts';
import {GeodeticCoord} from '../types.ts';
import {buildOceanIndices} from './oceanPatchTopology.ts';
import {resolveProductionOceanPatchExtent,OCEAN_RADIAL_SEGMENTS as RADIAL_SEGMENTS,OCEAN_BASE_RADIUS_M as BASE_OCEAN_RADIUS_METERS} from './oceanPatchFootprint.ts';
import {createOceanPatchMaterial} from './oceanPatchMaterial.ts';
import {OCEAN_PATCH_CLIP_GLSL,OCEAN_SURFACE_DROP_GLSL} from './oceanPatchShader.ts';

const RADIAL_RINGS = 76;

/**
 * Builds a polar radial ocean disc whose inner rings have crisp metre-scale
 * tessellation for 3D Gerstner swells and whose outer rings expand exponentially
 * to the distant horizon with zero abrupt edge cutoff.
 *
 * Stores normalized radial coordinate `uRadius` in UV.x so the vertex shader can
 * scale smoothly with altitude while applying a spherical Earth curvature approximation.
 */
function createCurvedHorizonOceanGeometry(): THREE.BufferGeometry {
  const ringVerts = RADIAL_SEGMENTS + 1;
  const vertCount = (RADIAL_RINGS + 1) * ringVerts;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  // Inner dense wave zone (0..1800m) + smooth exponential stretch to normalized radius 1.0
  const maxR = BASE_OCEAN_RADIUS_METERS;
  for (let rIdx = 0; rIdx <= RADIAL_RINGS; rIdx++) {
    const t = rIdx / RADIAL_RINGS;
    // Cubic-exponential radial distribution: ultra-dense near player, smooth to horizon
    const normR =
      rIdx === 0
        ? 0.0
        : (Math.pow(t, 3.25) * 0.94 + t * 0.06);
    const radius = normR * maxR;

    for (let aIdx = 0; aIdx <= RADIAL_SEGMENTS; aIdx++) {
      const ang = (aIdx / RADIAL_SEGMENTS) * Math.PI * 2.0;
      const idx = rIdx * ringVerts + aIdx;
      const i3 = idx * 3;
      const i2 = idx * 2;
      positions[i3] = Math.cos(ang) * radius;
      positions[i3 + 1] = 0.0;
      positions[i3 + 2] = Math.sin(ang) * radius;
      uvs[i2] = normR;
      uvs[i2 + 1] = aIdx / RADIAL_SEGMENTS;
    }
  }

  // Upward winding and a nondegenerate center fan are shared with CPU tests.
  const indices=buildOceanIndices(RADIAL_RINGS,RADIAL_SEGMENTS);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  return geo;
}

const HORIZON_OCEAN_VERTEX = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>

  uniform float uTime;
  uniform float uRadiusScale;
  uniform float uEarthRadius;
  uniform vec2 uAnchorOffset;
  uniform float uUrbanClip;
  ${OCEAN_SURFACE_DROP_GLSL}

  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;
  varying vec2 vWaveCoord;
  varying float vWaveHeight;
  varying float vRadialMeters;
  varying float vEdgeFade;

  void main() {
    vec3 pos = vec3(position.x * uRadiusScale, 0.0, position.z * uRadiusScale);
    float r = length(pos.xz);
    vRadialMeters = r;

    // Continuous world-anchored wave coordinates prevent wave sliding when ocean follows camera
    vec2 wCoord = pos.xz + uAnchorOffset;
    vWaveCoord = wCoord;

    // Attenuate geometric wave displacement smoothly with distance and keep nearshore chop clean
    float waveAtten = (1.0 - smoothstep(260.0, 2400.0, r)) * (0.45 + 0.55 * smoothstep(20.0, 260.0, r));

    // Mapped water shares the calm surface above and below the stage.
    // Switching camera medium must not move the rendered interface.
    if (uUrbanClip > 0.5) waveAtten = 0.0;

    float w1 = sin(wCoord.x * 0.085 + wCoord.y * 0.042 + uTime * 1.25) * 0.11;
    float w2 = sin(wCoord.x * -0.052 + wCoord.y * 0.118 + uTime * 1.65) * 0.075;
    float w3 = cos(wCoord.x * 0.21 - wCoord.y * 0.175 + uTime * 2.25) * 0.036;
    float w4 = sin(wCoord.x * 0.46 + wCoord.y * 0.42 - uTime * 2.95) * 0.016;
    float h = (w1 + w2 + w3 + w4) * waveAtten;

    // Analytical wave slope
    float dx = (
      cos(wCoord.x * 0.085 + wCoord.y * 0.042 + uTime * 1.25) * 0.11 * 0.085 +
      cos(wCoord.x * -0.052 + wCoord.y * 0.118 + uTime * 1.65) * 0.075 * -0.052 -
      sin(wCoord.x * 0.21 - wCoord.y * 0.175 + uTime * 2.25) * 0.036 * 0.21
    ) * waveAtten;
    float dz = (
      cos(wCoord.x * 0.085 + wCoord.y * 0.042 + uTime * 1.25) * 0.11 * 0.042 +
      cos(wCoord.x * -0.052 + wCoord.y * 0.118 + uTime * 1.65) * 0.075 * 0.118 +
      sin(wCoord.x * 0.21 - wCoord.y * 0.175 + uTime * 2.25) * 0.036 * 0.175
    ) * waveAtten;

    // Shared spherical presentation sag (not a surveyed ellipsoid).
    // Rationalized expression avoids catastrophic float cancellation near shore.
    float curveDrop = oceanSurfaceDrop(r,uEarthRadius);
    pos.y = h - 0.03 - curveDrop;

    // Tilt local normal smoothly along curved planet surface
    vec2 radialSlope = pos.xz / max(1.0, uEarthRadius);
    vec3 nLocal = normalize(vec3(-dx + radialSlope.x, 1.0, -dz + radialSlope.y));
    vNormalWorld = normalize(mat3(modelMatrix) * nLocal);
    vWaveHeight = h;

    // Smooth feather only at the extreme outer rim (past the visible horizon)
    vEdgeFade = uUrbanClip > 0.5 ? 1.0 : 1.0 - smoothstep(0.84, 1.0, uv.x);

    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
    #include <logdepthbuf_vertex>
  }
`;

const HORIZON_OCEAN_FRAGMENT = /* glsl */ `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>

  uniform vec3 uSunDir;
  uniform vec3 uFogColor;
  uniform vec3 uSkyZenithColor;
  uniform float uFogDensity;
  uniform float uTime;
  uniform float uIsUnderwater;
  uniform float uOpacityScale;
  uniform float uUrbanClip;
  uniform vec3 uUrbanClipCenter;
  uniform vec3 uUrbanClipUp;
  uniform float uUrbanClipRadius;
  uniform sampler2D uChannelMask;
  uniform float uChannelMaskActive;
  uniform vec3 uChannelEast;
  uniform vec3 uChannelSouth;
  uniform float uChannelSpanM;

  varying vec3 vWorldPos;
  varying vec3 vNormalWorld;
  varying vec2 vWaveCoord;
  varying float vWaveHeight;
  varying float vRadialMeters;
  varying float vEdgeFade;

  void main() {
    #include <logdepthbuf_fragment>
    // Complement the coarse terrain tangent cutout and preserve channel ownership.
    ${OCEAN_PATCH_CLIP_GLSL}

    vec3 N = normalize(vNormalWorld);
    if (!gl_FrontFacing) N = -N;

    // Fine procedural capillary ripple normal perturbation for realistic sunlight sparkle
    float rippleAtten = 1.0 - smoothstep(150.0, 14000.0, vRadialMeters);
    float r1 = sin(vWaveCoord.x * 1.15 + vWaveCoord.y * 0.85 + uTime * 2.4);
    float r2 = cos(vWaveCoord.x * -0.78 + vWaveCoord.y * 1.42 - uTime * 1.9);
    float r3 = sin(vWaveCoord.x * 0.28 - vWaveCoord.y * 0.34 + uTime * 1.1);
    vec3 rippleOffset = vec3((r1 + r3 * 0.6) * 0.032, 0.0, (r2 - r3 * 0.6) * 0.032) * (0.25 + 0.75 * rippleAtten);
    // The finite mapped interface has no camera-anchored capillary phase.
    if (uUrbanClip < 0.5) N = normalize(N + rippleOffset);

    vec3 toCam = cameraPosition - vWorldPos;
    float viewDist = length(toCam);
    vec3 V = toCam / max(0.001, viewDist);
    vec3 L = normalize(uSunDir);

    float ndotl = max(dot(N, L), 0.0);
    float ndotv = max(dot(N, V), 0.0);
    float fresnel = pow(1.0 - ndotv, 4.2);

    // Nearshore Caribbean turquoise smoothly deepening to open pelagic azure with distance (linear RGB)
    float offshoreBlend = smoothstep(140.0, 2800.0, vRadialMeters);
    vec3 shallowTurquoise = vec3(0.018, 0.28, 0.34);
    vec3 midAzure = vec3(0.008, 0.11, 0.23);
    vec3 deepPelagic = vec3(0.004, 0.036, 0.115);

    vec3 waterBody = mix(
      mix(midAzure, shallowTurquoise, clamp(0.55 + vWaveHeight * 1.8, 0.0, 1.0)),
      deepPelagic,
      offshoreBlend
    );

    // Sky reflection synced dynamically to time of day (zenith overhead, warm/bright horizon at grazing angles)
    vec3 skyReflect = mix(uSkyZenithColor, uFogColor, smoothstep(0.05, 0.85, fresnel));

    // Dual-lobe solar specular glints (sharp sun sparkle + broad sheen)
    vec3 H = normalize(L + V);
    float ndoth = max(dot(N, H), 0.0);
    float specSharp = pow(ndoth, 240.0) * 3.5;
    float specBroad = pow(ndoth, 28.0) * 0.25;
    float foam = smoothstep(0.16, 0.27, vWaveHeight) * 0.22 * (1.0 - offshoreBlend);

    vec3 col =
      waterBody * (0.30 + ndotl * 0.90) +
      skyReflect * (0.14 + fresnel * 0.86) * (0.35 + ndotl * 0.65) +
      vec3(1.0, 0.97, 0.88) * ((specSharp + specBroad) * ndotl + foam);

    // Match Three.js FogExp2 exactly so the ocean dissolves seamlessly into the sky horizon
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * viewDist * viewDist);
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    // Shallow coastal water stays rich and clearly visible against seawalls & reefs;
    // becomes fully opaque across open sea & grazing horizon angles so seabed never bleeds through.
    float baseAlpha = mix(0.80, 0.98, max(fresnel, offshoreBlend * 0.88));
    float alpha = mix(baseAlpha, 1.0, clamp(fogFactor * 1.15, 0.0, 1.0)) * vEdgeFade * uOpacityScale;

    if (uIsUnderwater > 0.5) {
      // Snell's window bright surface shimmer when looking up from underwater
      col = mix(vec3(0.014, 0.19, 0.28), vec3(0.45, 0.82, 0.95), pow(max(dot(V, -N), 0.0), 2.2));
      col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));
      alpha = 0.64 * vEdgeFade * uOpacityScale;
    }

    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * Continuous Curved-Horizon 3D Ocean System (with full logarithmic depth buffer support):
 * - Polar exponential ocean disc using the equatorial-radius spherical approximation
 *   from 0 m at the player's feet all the way past the geometric horizon (58–180 km).
 * - Eliminates the old 2.4 km water cutoff and coarse-sphere chord-sag artifacts.
 * - Matches AtmosphereSystem's horizon fog & sky colors dynamically across the day/night cycle.
 */
export class OceanSystem extends THREE.Group {
  private readonly oceanMesh: THREE.Mesh;
  private readonly oceanMat: THREE.ShaderMaterial;
  private readonly patchMat: THREE.MeshStandardMaterial;

  private readonly tempEcef = {x: 0, y: 0, z: 0};
  private readonly tempQuat = new THREE.Quaternion();
  private readonly localUp=new THREE.Vector3(0,1,0);

  constructor() {
    super();
    this.name = 'GlobalOceanSystem';

    const geo = createCurvedHorizonOceanGeometry();
    this.oceanMat = new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: {value: new THREE.Vector3(0, 1, 0)},
        uFogColor: {value: new THREE.Color(0x8bbde0)},
        uSkyZenithColor: {value: new THREE.Color(0x2d6cb5)},
        uFogDensity: {value: 0.000135},
        uTime: {value: 0},
        uRadiusScale: {value: 1.0},
        uEarthRadius: {value: WGS84_A},
        uAnchorOffset: {value: new THREE.Vector2(0, 0)},
        uIsUnderwater: {value: 0},
        uOpacityScale: {value: 1.0},
        uUrbanClip:{value:0},uUrbanClipCenter:{value:new THREE.Vector3()},uUrbanClipUp:{value:new THREE.Vector3(0,1,0)},uUrbanClipRadius:{value:0},
        uChannelMask:{value:null as THREE.Texture|null},uChannelMaskActive:{value:0},
        uChannelEast:{value:new THREE.Vector3(1,0,0)},uChannelSouth:{value:new THREE.Vector3(0,0,1)},uChannelSpanM:{value:1},
      },
      vertexShader: HORIZON_OCEAN_VERTEX,
      fragmentShader: HORIZON_OCEAN_FRAGMENT,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    this.patchMat=createOceanPatchMaterial(this.oceanMat.uniforms);
    this.oceanMesh = new THREE.Mesh(geo, this.oceanMat);
    this.oceanMesh.frustumCulled = false;
    this.oceanMesh.renderOrder = 2;
    this.add(this.oceanMesh);
  }

  update(
    elapsedSec: number,
    focusGeo: GeodeticCoord,
    origin: FloatingOrigin,
    sunDir: THREE.Vector3,
    cameraAltMeters: number,
    isSubmerged: boolean,
    fogColor?: THREE.Color,
    skyZenithColor?: THREE.Color,
    fogDensity?: number,
    urbanPatch?:{center:THREE.Vector3|null;radius:number;up?:THREE.Vector3;channelMask?:{texture:THREE.Texture;east:THREE.Vector3;south:THREE.Vector3;spanM:number}},
  ): void {
    // Hand off to the tile water surface before the local terrain cutout
    // retires. The unmasked ocean disc otherwise covers low coastal land.
    // In the reconstructed city, tiles own distant water at every altitude.
    // The local ocean only replaces water inside the active detailed patch.
    // Validate the complete mapped frame before changing any render ownership.
    const mappedExtent=urbanPatch?resolveProductionOceanPatchExtent(urbanPatch):null;
    const showOcean=urbanPatch?mappedExtent!==null:cameraAltMeters<1_400;
    const mappedPatch=mappedExtent!==null;
    const calmPatch=mappedPatch&&!isSubmerged;
    this.oceanMesh.visible=showOcean;
    if(!showOcean){
      // Hidden patches must release borrowed channel textures and clip state.
      const u=this.oceanMat.uniforms;
      u.uUrbanClip.value=0;u.uUrbanClipRadius.value=0;
      u.uChannelMaskActive.value=0;u.uChannelMask.value=null;
      this.oceanMesh.material=this.oceanMat;
      return;
    }
    this.oceanMesh.material=calmPatch?this.patchMat:this.oceanMat;

    // Expand outer ocean horizon radius smoothly as the camera climbs higher
    const altitudeHorizonM = Math.sqrt(2 * WGS84_A * Math.max(25, cameraAltMeters)) * 1.45;
    const targetRadiusM = THREE.MathUtils.clamp(
      Math.max(BASE_OCEAN_RADIUS_METERS, altitudeHorizonM),
      BASE_OCEAN_RADIUS_METERS,
      260_000,
    );
    // Both mapped media tessellate the same finite footprint, not the horizon.
    const radiusScale=mappedExtent?.radiusScale??targetRadiusM/BASE_OCEAN_RADIUS_METERS;

    // Snap anchor to ~15 m geodetic grid so waves never shimmer when walking
    const snapLat = Math.round(focusGeo.latDeg * 7200) / 7200;
    const snapLon = Math.round(focusGeo.lonDeg * 7200) / 7200;
    // The mapped circular surface has no wave phase or directional texture.
    // Anchor directly to the current terrain footprint, even when camera and
    // actor focus differ. Keep legacy geodetic wave anchoring for other modes.
    if(mappedPatch){
      this.oceanMesh.position.copy(urbanPatch!.center!);
      this.tempQuat.setFromUnitVectors(this.localUp,urbanPatch!.up!);
    }else{
      geodeticToEcef(snapLat,snapLon,0,this.tempEcef);
      origin.ecefToLocal(this.tempEcef,this.oceanMesh.position);
      setEnuQuaternion(snapLat,snapLon,this.tempQuat);
    }
    this.oceanMesh.quaternion.copy(this.tempQuat);

    // Continuous wrapped wave-coordinate offset in metres so swells stay locked to Earth
    const wrapPeriod = 6283.185;
    const eastWorldM =
      (snapLon * 111_320.0 * Math.cos(THREE.MathUtils.degToRad(snapLat))) % wrapPeriod;
    const northWorldM = (-snapLat * 111_132.0) % wrapPeriod;

    const u = this.oceanMat.uniforms;
    u.uSunDir.value.copy(sunDir);
    if (fogColor) u.uFogColor.value.copy(fogColor);
    if (skyZenithColor) u.uSkyZenithColor.value.copy(skyZenithColor);
    if (fogDensity !== undefined) u.uFogDensity.value = fogDensity;
    u.uTime.value = elapsedSec;
    u.uRadiusScale.value = radiusScale;
    // Mapped geometry and normals do not depend on camera wave coordinates.
    u.uAnchorOffset.value.set(mappedPatch?0:eastWorldM, mappedPatch?0:northWorldM);
    // Presentation follows the classified water volume; the ocean mesh remains at its own sea datum.
    u.uIsUnderwater.value = isSubmerged ? 1.0 : 0.0;
    u.uUrbanClip.value=urbanPatch?1:0;
    if(urbanPatch?.center)u.uUrbanClipCenter.value.copy(urbanPatch.center);
    if(urbanPatch?.up)u.uUrbanClipUp.value.copy(urbanPatch.up);
    u.uUrbanClipRadius.value=urbanPatch?.radius??0;
    // Reset mask state on patch retirement or global-mode handoff.
    const mask=urbanPatch?.channelMask;
    u.uChannelMaskActive.value=mask?1:0;
    u.uChannelMask.value=mask?.texture??null;
    if(mask){
      u.uChannelEast.value.copy(mask.east);u.uChannelSouth.value.copy(mask.south);
      u.uChannelSpanM.value=mask.spanM;
    }
    u.uOpacityScale.value=urbanPatch?1:1.0-THREE.MathUtils.smoothstep(cameraAltMeters,700,1400);
  }

  dispose(): void {
    this.oceanMesh.geometry.dispose();
    this.oceanMat.dispose();
    this.patchMat.dispose();
  }
}
