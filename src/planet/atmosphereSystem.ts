import * as THREE from 'three';

import {
  ATMOSPHERE_TOP_METERS,
  CLOUD_LAYER_ALTITUDE_METERS,
  EARTH_AXIAL_TILT_DEG,
  WGS84_A,
  WGS84_B,
} from '../constants.ts';
import {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import {EcefVec3} from '../types.ts';

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vRayDir;
  void main() {
    // Camera-centered unit sky dome: pure direction vector with zero 32-bit ECEF cancellation
    vRayDir = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform vec3 uCamEarthKm;
  uniform vec3 uLocalUp;
  uniform vec3 uSunDir;
  uniform vec3 uHorizonColor;
  uniform float uPlanetRadiusKm;
  uniform float uAtmosRadiusKm;
  uniform float uPolarScale;
  uniform float uUnderwaterFactor;

  varying vec3 vRayDir;

  vec2 raySphereIntersect(vec3 ro, vec3 rd, float rad) {
    float b = dot(ro, rd);
    float c = dot(ro, ro) - rad * rad;
    float d = b * b - c;
    if (d < 0.0) return vec2(1e6, -1e6);
    float sq = sqrt(d);
    return vec2(-b - sq, -b + sq);
  }

  vec3 computeAtmosphereRay(vec3 ro, vec3 rd, vec3 sunDir, float tStart, float tEnd) {
    #ifdef FAST_QUALITY
    const int PRIMARY_STEPS = 4;
    const int SUN_STEPS = 2;
    float segLen = (tEnd - tStart) / 4.0;
    #else
    const int PRIMARY_STEPS = 10;
    const int SUN_STEPS = 4;
    float segLen = (tEnd - tStart) / 10.0;
    #endif
    if (segLen <= 0.0001) return vec3(0.0);

    vec3 betaR = vec3(5.8e-3, 13.5e-3, 33.1e-3);
    vec3 betaM = vec3(1.55e-2);
    float hr = 8.4;
    float hm = 1.5;

    float mu = dot(rd, sunDir);
    float phaseR = 0.0596831 * (1.0 + mu * mu);
    float g = 0.78;
    float phaseM = 0.0795775 * ((1.0 - g * g) / pow(max(0.001, 1.0 + g * g - 2.0 * g * mu), 1.5));

    vec3 totalR = vec3(0.0);
    vec3 totalM = vec3(0.0);
    float optDepthR = 0.0;
    float optDepthM = 0.0;

    for (int i = 0; i < PRIMARY_STEPS; i++) {
      float t = tStart + (float(i) + 0.5) * segLen;
      vec3 samplePos = ro + rd * t;
      float height = max(0.0, length(samplePos) - uPlanetRadiusKm);

      float dR = exp(-height / hr) * segLen;
      float dM = exp(-height / hm) * segLen;
      optDepthR += dR;
      optDepthM += dM;

      vec2 sunHit = raySphereIntersect(samplePos, sunDir, uAtmosRadiusKm);
      float sunSeg = max(0.0, sunHit.y) / float(SUN_STEPS);
      float sunOptR = 0.0;
      float sunOptM = 0.0;
      bool occluded = false;
      for (int j = 0; j < SUN_STEPS; j++) {
        vec3 sPos = samplePos + sunDir * ((float(j) + 0.5) * sunSeg);
        float sH = length(sPos) - uPlanetRadiusKm;
        if (sH < -14.0) {
          occluded = true;
          break;
        }
        sunOptR += exp(-max(0.0, sH) / hr) * sunSeg;
        sunOptM += exp(-max(0.0, sH) / hm) * sunSeg;
      }

      if (!occluded) {
        vec3 tau = betaR * (optDepthR + sunOptR) + betaM * 1.12 * (optDepthM + sunOptM);
        vec3 attenuation = exp(-tau);
        totalR += attenuation * dR;
        totalM += attenuation * dM;
      }
    }

    return (totalR * betaR * phaseR + totalM * betaM * phaseM) * 21.0;
  }

  void main() {
    vec3 ellipScale = vec3(1.0, 1.0, uPolarScale);
    vec3 ro = uCamEarthKm * ellipScale;
    vec3 rdRaw = normalize(vRayDir);
    vec3 rd = normalize(rdRaw * ellipScale);
    vec3 sunDir = normalize(uSunDir * ellipScale);

    float camHeight = max(0.0, length(ro) - uPlanetRadiusKm);
    float elevSin = dot(rdRaw, normalize(uLocalUp));
    float inAtmos = smoothstep(88.0, 16.0, camHeight);

    // Fast early-out for pixels strictly below the horizon inside the atmosphere
    // (they are either occluded by ground/ocean or blended 96% to uHorizonColor)
    if (inAtmos > 0.98 && elevSin < -0.055) {
      vec3 c = uHorizonColor;
      if (uUnderwaterFactor > 0.001) {
        c = mix(c, vec3(0.012, 0.16, 0.28), uUnderwaterFactor * 0.94);
      }
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return;
    }

    vec2 atmHit = raySphereIntersect(ro, rd, uAtmosRadiusKm);
    float tStart = max(0.0, atmHit.x);
    float tEnd = max(tStart, atmHit.y);

    vec3 evalRd = rd;
    float evalEnd = tEnd;
    if (inAtmos > 0.01 && elevSin < 0.015) {
      vec3 upEllip = normalize(ro);
      vec3 horizTangent = normalize(rd - upEllip * dot(rd, upEllip) + upEllip * 0.008);
      float clampBlend = smoothstep(0.015, -0.02, elevSin) * inAtmos;
      evalRd = normalize(mix(rd, horizTangent, clampBlend));
      vec2 clampedAtm = raySphereIntersect(ro, evalRd, uAtmosRadiusKm);
      evalEnd = max(tStart, clampedAtm.y);
    }

    vec3 scatter = atmHit.y > 0.0 ? computeAtmosphereRay(ro, evalRd, sunDir, tStart, evalEnd) : vec3(0.0);

    // Solar disc & Mie aureole when looking above horizon
    float mu = dot(rd, sunDir);
    float aboveHorizon = smoothstep(-0.02, 0.025, elevSin);
    float sunAureole = pow(max(0.0, mu), 32.0) * 0.22 * aboveHorizon;
    float sunDisc = smoothstep(0.9988, 0.99985, mu) * 3.0 * aboveHorizon;
    scatter += vec3(1.0, 0.94, 0.82) * (sunAureole + sunDisc);

    // Deep cosmic space background seamlessly revealed as camera ascends past 20..88 km
    vec3 spaceBg = vec3(0.004, 0.007, 0.014);
    vec3 nightSky = vec3(0.009, 0.018, 0.038);
    vec3 color = mix(spaceBg, scatter * 0.92 + nightSky, inAtmos);

    // Smooth luminous horizon haze band bridging sky & scene.fog with ZERO sharp cutoff
    if (inAtmos > 0.001) {
      float horizonMist = exp(-pow(max(0.0, elevSin) * 10.5, 1.35));
      float belowHorizon = smoothstep(0.032, -0.035, elevSin);
      color = mix(color, uHorizonColor, clamp(horizonMist * 0.60 + belowHorizon * 0.96, 0.0, 1.0) * inAtmos);
    }

    // Underwater cyan-blue scattering when submerged
    if (uUnderwaterFactor > 0.001) {
      vec3 uwColor = vec3(0.012, 0.16, 0.28);
      color = mix(color, uwColor, uUnderwaterFactor * 0.94);
    }

    // Strictly opaque background pass (renderOrder -1000, depthWrite: false, depthTest: false)
    // Drawn FIRST before every terrain tile, building, road, tree, and character!
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const ORBITAL_LIMB_VERTEX_SHADER = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>

  varying vec3 vWorldPos;
  varying vec3 vShellDir;
  void main() {
    vShellDir = normalize(position);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
    #include <logdepthbuf_vertex>
  }
`;

const ORBITAL_LIMB_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>

  uniform vec3 uCamEarthKm;
  uniform vec3 uSunDir;
  uniform float uPlanetRadiusKm;
  uniform float uAtmosRadiusKm;
  uniform float uPolarScale;
  uniform float uOrbitalStrength;

  varying vec3 vWorldPos;
  varying vec3 vShellDir;

  vec2 raySphereIntersect(vec3 ro, vec3 rd, float rad) {
    float b = dot(ro, rd);
    float c = dot(ro, ro) - rad * rad;
    float d = b * b - c;
    if (d < 0.0) return vec2(1e6, -1e6);
    float sq = sqrt(d);
    return vec2(-b - sq, -b + sq);
  }

  void main() {
    #include <logdepthbuf_fragment>
    if (uOrbitalStrength < 0.005) discard;

    vec3 ellipScale = vec3(1.0, 1.0, uPolarScale);
    vec3 ro = uCamEarthKm * ellipScale;
    vec3 rdRaw = normalize(vWorldPos - cameraPosition);
    vec3 rd = normalize(rdRaw * ellipScale);
    vec3 sunDir = normalize(uSunDir * ellipScale);

    vec2 atmHit = raySphereIntersect(ro, rd, uAtmosRadiusKm);
    if (atmHit.y <= 0.0) discard;

    float tStart = max(0.0, atmHit.x);
    float tEnd = atmHit.y;

    vec2 planetHit = raySphereIntersect(ro, rd, uPlanetRadiusKm - 2.0);
    bool hitsPlanet = planetHit.x > 0.0 && planetHit.x < tEnd;
    if (hitsPlanet) {
      tEnd = planetHit.x;
    }

    float segLen = (tEnd - tStart) / 8.0;
    if (segLen <= 0.01) discard;

    vec3 betaR = vec3(5.8e-3, 13.5e-3, 33.1e-3);
    float hr = 9.5;
    float mu = dot(rd, sunDir);
    float phaseR = 0.0596831 * (1.0 + mu * mu);
    float g = 0.72;
    float phaseM = 0.0795775 * ((1.0 - g * g) / pow(max(0.01, 1.0 + g * g - 2.0 * g * mu), 1.5));

    vec3 totalR = vec3(0.0);
    vec3 totalM = vec3(0.0);
    float optDepth = 0.0;

    for (int i = 0; i < 8; i++) {
      float t = tStart + (float(i) + 0.5) * segLen;
      vec3 sp = ro + rd * t;
      float h = max(0.0, length(sp) - uPlanetRadiusKm);
      float dens = exp(-h / hr) * segLen;
      optDepth += dens;

      vec3 spUnit = normalize(sp);
      float sunDot = dot(spUnit, sunDir);
      float sunVis = smoothstep(-0.22, 0.14, sunDot);
      if (sunVis > 0.001) {
        float sunsetGlow = exp(-pow(sunDot * 5.0, 2.0));
        vec3 sunTint = mix(vec3(1.0, 0.98, 0.95), vec3(1.0, 0.52, 0.24), sunsetGlow * 0.75);
        vec3 atten = exp(-betaR * optDepth * 1.15);
        totalR += atten * dens * sunVis * sunTint;
        totalM += atten * exp(-h / 2.2) * segLen * sunVis * sunTint;
      }
    }

    vec3 halo = (totalR * betaR * phaseR * 7.8 + totalM * 0.006 * phaseM * 4.5);
    // Keep planet center 100% crisp & deep — restrict additive Rayleigh scatter strictly to Earth's curved grazing horizon rim!
    float limbScale = 0.85;
    if (hitsPlanet) {
      vec3 hitPos = ro + rd * planetHit.x;
      float ndotv = clamp(dot(normalize(hitPos), -rd), 0.0, 1.0);
      float rimOnly = pow(1.0 - ndotv, 4.6);
      limbScale = rimOnly * 0.26;
    }
    halo *= limbScale * uOrbitalStrength;

    gl_FragColor = vec4(halo, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const CLOUD_VERTEX_SHADER = /* glsl */ `
  #include <common>
  #include <logdepthbuf_pars_vertex>

  varying vec3 vUnitPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    vUnitPos = normalize(position);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
    #include <logdepthbuf_vertex>
  }
`;

const CLOUD_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  #include <common>
  #include <logdepthbuf_pars_fragment>

  uniform vec3 uSunDir;
  uniform vec3 uLocalUp;
  uniform vec3 uHorizonColor;
  uniform float uTime;
  uniform float uOpacityScale;
  uniform float uGroundViewFactor;

  varying vec3 vUnitPos;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    #ifdef FAST_QUALITY
    const int OCTAVES = 2;
    #else
    const int OCTAVES = 4;
    #endif
    for (int i = 0; i < OCTAVES; i++) {
      v += a * noise(p);
      p = p * 2.04 + vec3(1.7, 9.2, 4.3);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    #include <logdepthbuf_fragment>

    vec3 viewDir = normalize(vWorldPos - cameraPosition);
    float elevSin = dot(viewDir, normalize(uLocalUp));
    // Fade clouds gently into atmospheric horizon haze when viewed from inside the atmosphere
    float horizonFade = mix(1.0, smoothstep(0.02, 0.24, elevSin), uGroundViewFactor);
    if (horizonFade < 0.01) discard;

    // Trade wind drift around Earth's spin axis (+Z)
    float drift = uTime * 0.00018;
    float c = cos(drift);
    float s = sin(drift);
    vec3 p = vec3(vUnitPos.x * c - vUnitPos.y * s, vUnitPos.x * s + vUnitPos.y * c, vUnitPos.z);

    // Latitude weather belt modulation (dense ITCZ & 45-60 deg storm tracks, drier 25 deg subtropics)
    float absZ = abs(p.z);
    float latBand =
      0.86 +
      0.24 * exp(-pow(p.z * 5.0, 2.0)) +
      0.22 * exp(-pow((absZ - 0.70) * 5.0, 2.0)) -
      0.14 * exp(-pow((absZ - 0.36) * 6.0, 2.0));

    #ifdef FAST_QUALITY
    float macro = fbm(p * 5.6);
    float wisps = fbm(p * 16.0 + vec3(uTime * 0.0009, 0.0, 0.0));
    float density = (macro * 0.68 + wisps * 0.32) * latBand;
    #else
    // Swirling Coriolis weather systems: ITCZ equatorial belt + mid-latitude cyclone fronts
    vec3 swirlWarp = vec3(
      fbm(p * 3.4 + vec3(4.1, 1.3, 2.7)) - 0.5,
      fbm(p * 3.4 + vec3(11.7, 6.2, 8.4)) - 0.5,
      fbm(p * 3.4 + vec3(19.3, 14.8, 3.1)) - 0.5
    );
    vec3 q = normalize(p + swirlWarp * 0.24);

    float macro = fbm(q * 5.6);
    float meso = fbm(q * 14.5 + swirlWarp * 1.15);
    float wisps = fbm(q * 31.0 + vec3(uTime * 0.0009, 0.0, 0.0));
    float density = (macro * 0.56 + meso * 0.30 + wisps * 0.14) * latBand;
    #endif

    float cloud = smoothstep(0.50, 0.78, density);
    if (cloud < 0.02) discard;

    float ndotl = dot(vWorldNormal, uSunDir);
    float dayLight = smoothstep(-0.16, 0.32, ndotl);
    // Subtle billowy self-shadowing across cloud tops without blowing out sunlit highlights
    float topRelief = clamp(0.84 + (wisps - 0.48) * 0.36, 0.68, 1.04);
    float sunForward = pow(max(0.0, dot(viewDir, uSunDir)), 6.0) * 0.16 * dayLight;
    vec3 sunsetTint = vec3(1.0, 0.56, 0.30) * exp(-pow(ndotl * 5.6, 2.0)) * 0.55;
    vec3 cloudBase = mix(vec3(0.03, 0.05, 0.09), vec3(0.82, 0.85, 0.89) * topRelief, dayLight);
    vec3 cloudColor = cloudBase + sunsetTint + vec3(1.0, 0.94, 0.85) * sunForward;
    // Soft aerial perspective blend toward horizon haze color at low elevation angles
    cloudColor = mix(uHorizonColor, cloudColor, mix(1.0, smoothstep(0.02, 0.32, elevSin), uGroundViewFactor));

    float orbitalBoost = mix(0.58, 0.70, 1.0 - uGroundViewFactor);
    gl_FragColor = vec4(cloudColor, cloud * orbitalBoost * uOpacityScale * horizonFade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * Physically based planetary atmosphere, astronomical sun/moon ephemeris (23.44° tilt),
 * directional/hemisphere lighting, horizon-synced aerial perspective fog, cloud deck,
 * additive orbital Rayleigh limb halo, and deep-space starfield.
 */
export class AtmosphereSystem extends THREE.Group {
  readonly sunDirection = new THREE.Vector3(0.6, -0.6, 0.4).normalize();
  readonly horizonColor = new THREE.Color(0x8bbde0);
  readonly zenithColor = new THREE.Color(0x2d6cb5);
  readonly sunLight: THREE.DirectionalLight;
  readonly moonLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;

  private readonly skyDomeMesh: THREE.Mesh;
  private readonly skyDomeMaterial: THREE.ShaderMaterial;
  private readonly orbitalLimbMesh: THREE.Mesh;
  private readonly orbitalLimbMaterial: THREE.ShaderMaterial;
  private readonly cloudMesh: THREE.Mesh;
  private readonly cloudMaterial: THREE.ShaderMaterial;
  private readonly starField: THREE.Points;
  private readonly moonMesh: THREE.Mesh;

  private utcHours = 16.2; // Bright Caribbean mid-morning in Belize (UTC-6 = ~10:12 AM)
  private dayOfYear = 140; // Late May solar declination
  private timeSpeedMultiplier = 1.0;
  private currentFogDensity = 0.00013;

  // Pre-allocated scratch objects (zero per-frame GC allocations)
  private readonly tempEarthLocal = new THREE.Vector3();
  private readonly tempSunOffset = new THREE.Vector3();
  private readonly dynamicFog = new THREE.FogExp2(0x8bbde0, 0.00013);
  private readonly bgColor = new THREE.Color(0x020409);

  constructor(private readonly enableShadows: boolean) {
    super();
    this.name = 'PlanetaryAtmosphereSystem';

    // 1. Directional Sun Light (warm sunlight with tightly fitted player shadow frustum)
    this.sunLight = new THREE.DirectionalLight(0xfff4e0, 3.1);
    this.sunLight.castShadow = enableShadows;
    if (enableShadows) {
      this.sunLight.shadow.mapSize.set(2048, 2048);
      const d = 160;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.near = 10;
      this.sunLight.shadow.camera.far = 520;
      this.sunLight.shadow.bias = -0.00035;
      this.sunLight.shadow.normalBias = 0.025;
    }
    this.add(this.sunLight);
    this.add(this.sunLight.target);

    // 2. Subtle cool Moonlight for night exploration
    this.moonLight = new THREE.DirectionalLight(0x8cb0e0, 0.25);
    this.add(this.moonLight);
    this.add(this.moonLight.target);

    // 3. Sky/Ground Hemisphere Fill (aligned dynamically to local WGS84 Up normal)
    this.hemiLight = new THREE.HemisphereLight(0x96cdfa, 0x4b5545, 0.95);
    this.add(this.hemiLight);

    // 4a. OPAQUE Sky Backdrop Dome (renderOrder -1000, transparent: false, depthTest: false, depthWrite: false)
    // Renders strictly BEFORE all opaque world geometry (terrain, cities, trees, character) so it NEVER obscures ground!
    const atmosRadius = WGS84_A + ATMOSPHERE_TOP_METERS;
    const skyGeo = new THREE.SphereGeometry(500, 48, 32);
    this.skyDomeMaterial = new THREE.ShaderMaterial({
      defines: enableShadows ? {} : {FAST_QUALITY: 1},
      uniforms: {
        uCamEarthKm: {value: new THREE.Vector3()},
        uLocalUp: {value: new THREE.Vector3(0, 1, 0)},
        uSunDir: {value: this.sunDirection.clone()},
        uHorizonColor: {value: this.horizonColor.clone()},
        uPlanetRadiusKm: {value: WGS84_A / 1000.0},
        uAtmosRadiusKm: {value: atmosRadius / 1000.0},
        uPolarScale: {value: WGS84_A / WGS84_B},
        uUnderwaterFactor: {value: 0.0},
      },
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      side: THREE.BackSide,
      transparent: false,
      depthWrite: false,
      depthTest: false,
    });
    this.skyDomeMesh = new THREE.Mesh(skyGeo, this.skyDomeMaterial);
    this.skyDomeMesh.frustumCulled = false;
    this.skyDomeMesh.renderOrder = -1000;
    this.add(this.skyDomeMesh);

    // 4b. Earth-Centered Additive Orbital Rayleigh Limb Halo (visible ONLY above 22 km ASL)
    const limbGeo = new THREE.SphereGeometry(atmosRadius, 64, 48);
    limbGeo.scale(1, 1, WGS84_B / WGS84_A);
    this.orbitalLimbMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uCamEarthKm: {value: new THREE.Vector3()},
        uSunDir: {value: this.sunDirection.clone()},
        uPlanetRadiusKm: {value: WGS84_A / 1000.0},
        uAtmosRadiusKm: {value: atmosRadius / 1000.0},
        uPolarScale: {value: WGS84_A / WGS84_B},
        uOrbitalStrength: {value: 0.0},
      },
      vertexShader: ORBITAL_LIMB_VERTEX_SHADER,
      fragmentShader: ORBITAL_LIMB_FRAGMENT_SHADER,
      side: THREE.BackSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    this.orbitalLimbMesh = new THREE.Mesh(limbGeo, this.orbitalLimbMaterial);
    this.orbitalLimbMesh.frustumCulled = false;
    this.orbitalLimbMesh.visible = false;
    this.orbitalLimbMesh.renderOrder = 4;
    this.add(this.orbitalLimbMesh);

    // 5. Global Procedural Swirling Cloud Deck Shell (with log-depth + smooth horizon fade)
    const cloudRadius = WGS84_A + CLOUD_LAYER_ALTITUDE_METERS;
    const cloudGeo = new THREE.SphereGeometry(cloudRadius, 64, 48);
    cloudGeo.scale(1, 1, WGS84_B / WGS84_A);
    this.cloudMaterial = new THREE.ShaderMaterial({
      defines: enableShadows ? {} : {FAST_QUALITY: 1},
      uniforms: {
        uSunDir: {value: this.sunDirection.clone()},
        uLocalUp: {value: new THREE.Vector3(0, 1, 0)},
        uHorizonColor: {value: this.horizonColor.clone()},
        uTime: {value: 0},
        uOpacityScale: {value: 1.0},
        uGroundViewFactor: {value: 1.0},
      },
      vertexShader: CLOUD_VERTEX_SHADER,
      fragmentShader: CLOUD_FRAGMENT_SHADER,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    this.cloudMesh = new THREE.Mesh(cloudGeo, this.cloudMaterial);
    this.cloudMesh.frustumCulled = false;
    this.cloudMesh.renderOrder = 3;
    this.add(this.cloudMesh);

    // 6. Deep-Space Starfield (3,200 stars on celestial sphere, occluded cleanly by Earth via depthTest)
    this.starField = this.buildStarField();
    this.add(this.starField);

    // 7. Distant Moon Disc
    this.moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(520_000, 20, 16),
      new THREE.MeshBasicMaterial({
        color: 0xdce4f0,
        fog: false,
        depthWrite: false,
        depthTest: true,
      }),
    );
    this.moonMesh.frustumCulled = false;
    this.moonMesh.renderOrder = -2;
    this.add(this.moonMesh);
  }

  private buildStarField(): THREE.Points {
    const count = 3200;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    let seed = 918273645;
    const rand = (): number => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const starRadius = 28_000_000;
    for (let i = 0; i < count; i++) {
      const u = rand() * 2 - 1;
      const theta = rand() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      positions[i * 3] = r * Math.cos(theta) * starRadius;
      positions[i * 3 + 1] = r * Math.sin(theta) * starRadius;
      positions[i * 3 + 2] = u * starRadius;

      const brightness = 0.45 + Math.pow(rand(), 2.2) * 0.55;
      const tint = rand();
      colors[i * 3] = brightness * (tint > 0.7 ? 1.0 : 0.85);
      colors[i * 3 + 1] = brightness * 0.92;
      colors[i * 3 + 2] = brightness * (tint < 0.3 ? 1.0 : 0.82);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 2.0,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      depthTest: true,
      fog: false,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = -1;
    return points;
  }

  setUtcHours(hours: number): void {
    this.utcHours = ((hours % 24) + 24) % 24;
  }

  getUtcHours(): number {
    return this.utcHours;
  }

  getFogDensity(): number {
    return this.currentFogDensity;
  }

  setDayOfYear(day: number): void {
    this.dayOfYear = (((day - 1) % 365) + 365) % 365 + 1;
  }

  setTimeSpeed(multiplier: number): void {
    this.timeSpeedMultiplier = multiplier;
  }

  /**
   * Computes authentic subsolar ECEF unit vector incorporating Earth's 23.44°
   * axial tilt, orbital seasonal declination, and daily UTC rotation.
   */
  update(
    dt: number,
    elapsedSec: number,
    cameraEcef: EcefVec3,
    localUp: EcefVec3,
    origin: FloatingOrigin,
    cameraAltMeters: number,
    scene: THREE.Scene,
    cameraLocalPos?: THREE.Vector3,
  ): void {
    this.utcHours = (this.utcHours + (dt * this.timeSpeedMultiplier) / 3600) % 24;

    // Solar declination from Earth's 23.439° axial tilt
    const declRad =
      THREE.MathUtils.degToRad(EARTH_AXIAL_TILT_DEG) *
      Math.sin((2 * Math.PI * (this.dayOfYear - 81)) / 365.0);
    // Subsolar longitude: 0° at 12:00 UTC, moving -15°/hr westward
    const subsolarLonRad = THREE.MathUtils.degToRad((12.0 - this.utcHours) * 15.0);

    const cosDecl = Math.cos(declRad);
    this.sunDirection
      .set(
        cosDecl * Math.cos(subsolarLonRad),
        cosDecl * Math.sin(subsolarLonRad),
        Math.sin(declRad),
      )
      .normalize();

    // Evaluate local sun elevation (dot product with local WGS84 normal)
    const sunElev =
      this.sunDirection.x * localUp.x +
      this.sunDirection.y * localUp.y +
      this.sunDirection.z * localUp.z;
    const dayFactor = THREE.MathUtils.smoothstep(sunElev, -0.14, 0.24);
    const sunsetFactor = Math.exp(-Math.pow(sunElev * 5.2, 2.0));
    const orbitalFactor = THREE.MathUtils.smoothstep(cameraAltMeters, 45_000, 260_000);

    // Unified linear horizon haze & zenith sky colors shared identically across sky, fog & ocean
    if (cameraAltMeters < 0) {
      const depthDark = Math.max(0.24, 1.0 - Math.abs(cameraAltMeters) / 65.0);
      this.horizonColor.setRGB(0.012 * depthDark, 0.14 * depthDark, 0.26 * depthDark);
      this.zenithColor.setRGB(0.018 * depthDark, 0.21 * depthDark, 0.36 * depthDark);
    } else {
      this.horizonColor.setRGB(
        0.018 + dayFactor * 0.36 + sunsetFactor * 0.32,
        0.032 + dayFactor * 0.54 + sunsetFactor * 0.12,
        0.068 + dayFactor * 0.74 - sunsetFactor * 0.14,
      );
      this.zenithColor.setRGB(
        0.008 + dayFactor * 0.065 + sunsetFactor * 0.05,
        0.016 + dayFactor * 0.21 + sunsetFactor * 0.03,
        0.042 + dayFactor * 0.56 - sunsetFactor * 0.06,
      );
    }

    const camLocal = cameraLocalPos
      ? this.tempSunOffset.copy(cameraLocalPos)
      : origin.ecefToLocal(cameraEcef, this.tempSunOffset);

    // Keep opaque analytical sky dome centered on camera below 95 km ASL
    this.skyDomeMesh.position.copy(camLocal);
    this.skyDomeMesh.visible = cameraAltMeters < 95_000;

    // Keep global cloud shell & orbital limb halo Earth-centered relative to floating origin
    this.tempEarthLocal.set(
      -origin.originEcef.x,
      -origin.originEcef.y,
      -origin.originEcef.z,
    );
    this.cloudMesh.position.copy(this.tempEarthLocal);
    this.orbitalLimbMesh.position.copy(this.tempEarthLocal);

    const orbitalStrength = THREE.MathUtils.smoothstep(cameraAltMeters, 22_000, 75_000);
    this.orbitalLimbMesh.visible = orbitalStrength > 0.005;

    const underwaterFactor =
      cameraAltMeters < 0 ? Math.min(1, Math.abs(cameraAltMeters) / 14.0) : 0.0;

    const camKmX = cameraEcef.x / 1000.0;
    const camKmY = cameraEcef.y / 1000.0;
    const camKmZ = cameraEcef.z / 1000.0;

    this.skyDomeMaterial.uniforms.uCamEarthKm.value.set(camKmX, camKmY, camKmZ);
    this.skyDomeMaterial.uniforms.uLocalUp.value.set(localUp.x, localUp.y, localUp.z);
    this.skyDomeMaterial.uniforms.uSunDir.value.copy(this.sunDirection);
    this.skyDomeMaterial.uniforms.uHorizonColor.value.copy(this.horizonColor);
    this.skyDomeMaterial.uniforms.uUnderwaterFactor.value = underwaterFactor;

    this.orbitalLimbMaterial.uniforms.uCamEarthKm.value.set(camKmX, camKmY, camKmZ);
    this.orbitalLimbMaterial.uniforms.uSunDir.value.copy(this.sunDirection);
    this.orbitalLimbMaterial.uniforms.uOrbitalStrength.value = orbitalStrength;

    this.cloudMaterial.uniforms.uSunDir.value.copy(this.sunDirection);
    this.cloudMaterial.uniforms.uLocalUp.value.set(localUp.x, localUp.y, localUp.z);
    this.cloudMaterial.uniforms.uHorizonColor.value.copy(this.horizonColor);
    this.cloudMaterial.uniforms.uTime.value = elapsedSec;
    this.cloudMaterial.uniforms.uOpacityScale.value =
      cameraAltMeters < 0 ? 0.0 : 1.0;
    this.cloudMaterial.uniforms.uGroundViewFactor.value =
      1.0 - THREE.MathUtils.smoothstep(cameraAltMeters, 6_000, 32_000);

    // Position Directional Sun Light near local focus for crisp ground shadows
    this.sunLight.target.position.copy(camLocal);
    this.sunLight.position
      .copy(camLocal)
      .addScaledVector(this.sunDirection, 240);
    if (this.enableShadows) {
      this.sunLight.castShadow = cameraAltMeters < 850 && cameraAltMeters >= -2;
    }

    // Physically balanced ground & orbital light calibration (prevents sunlit continent whiteout)
    const sunIntensityGround = 0.22 + dayFactor * 2.25 + sunsetFactor * 0.52;
    this.sunLight.intensity = THREE.MathUtils.lerp(sunIntensityGround, 2.15, orbitalFactor);
    this.sunLight.color.setRGB(
      1.0,
      THREE.MathUtils.lerp(0.95 - sunsetFactor * 0.24, 0.98, orbitalFactor),
      THREE.MathUtils.lerp(0.87 - sunsetFactor * 0.42, 0.94, orbitalFactor),
    );

    this.hemiLight.position.set(localUp.x, localUp.y, localUp.z);
    const hemiIntensityGround = 0.32 + dayFactor * 0.44 + sunsetFactor * 0.18;
    this.hemiLight.intensity = THREE.MathUtils.lerp(hemiIntensityGround, 0.18, orbitalFactor);
    if (cameraAltMeters < 0) {
      this.hemiLight.color.setHex(0x2289a8);
      this.hemiLight.groundColor.setHex(0x0e3d52);
    } else {
      this.hemiLight.color.setRGB(
        0.54 + sunsetFactor * 0.34,
        0.74 - sunsetFactor * 0.1,
        0.96 - sunsetFactor * 0.24,
      );
      this.hemiLight.groundColor.setHex(0x525a4a);
    }

    // Moonlight opposite sun
    this.moonLight.target.position.copy(camLocal);
    this.moonLight.position
      .copy(camLocal)
      .addScaledVector(this.sunDirection, -220);
    this.moonLight.intensity = (1.0 - dayFactor) * 0.4;

    // Position Moon & Starfield around camera
    this.starField.position.copy(camLocal);
    const starMat = this.starField.material as THREE.PointsMaterial;
    const spaceVisibility = THREE.MathUtils.smoothstep(
      cameraAltMeters,
      24_000,
      95_000,
    );
    const starOpacity = Math.max(spaceVisibility, (1.0 - dayFactor) * 0.92);
    starMat.opacity = starOpacity;
    this.starField.visible = starOpacity > 0.02;

    this.moonMesh.position
      .copy(camLocal)
      .addScaledVector(this.sunDirection, -22_000_000);

    // Dynamic atmospheric horizon haze / underwater depth fog (strictly synced to uHorizonColor)
    if (cameraAltMeters < 0) {
      this.currentFogDensity = 0.022;
      this.dynamicFog.color.copy(this.horizonColor);
      this.dynamicFog.density = this.currentFogDensity;
      scene.fog = this.dynamicFog;
      scene.background = this.horizonColor;
    } else if (cameraAltMeters < 26_000) {
      // Ground-level aerial perspective (~16-22 km horizon melt), tapering cleanly to zero in upper stratosphere
      const altFade = 1.0 - THREE.MathUtils.smoothstep(cameraAltMeters, 900, 24_000);
      this.currentFogDensity = 0.000135 * altFade;
      this.dynamicFog.color.copy(this.horizonColor);
      this.dynamicFog.density = this.currentFogDensity;
      scene.fog = this.dynamicFog;
      this.bgColor.copy(this.horizonColor).lerp(
        new THREE.Color(0x020409),
        THREE.MathUtils.smoothstep(cameraAltMeters, 12_000, 26_000),
      );
      scene.background = this.bgColor;
    } else {
      this.currentFogDensity = 0.0;
      scene.fog = null;
      this.bgColor.setHex(0x020409);
      scene.background = this.bgColor;
    }
  }

  dispose(): void {
    this.skyDomeMesh.geometry.dispose();
    this.skyDomeMaterial.dispose();
    this.orbitalLimbMesh.geometry.dispose();
    this.orbitalLimbMaterial.dispose();
    this.cloudMesh.geometry.dispose();
    this.cloudMaterial.dispose();
    this.starField.geometry.dispose();
    (this.starField.material as THREE.Material).dispose();
    this.moonMesh.geometry.dispose();
    (this.moonMesh.material as THREE.Material).dispose();
  }
}
