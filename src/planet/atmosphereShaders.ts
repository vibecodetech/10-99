/**
 * File: src/planet/atmosphereShaders.ts — planetary sky, orbital limb and cloud GLSL.
 * L3 render source only; owns immutable shader strings, no runtime uniforms, resource lifecycle,
 * geographical data, camera state, or physical terrain. No imports. Consumer: atmosphereSystem.ts.
 * Exports six vertex/fragment shader constants. Existing shader text preserved byte-for-byte.
 * Units: shader-defined normalized direction, kilometre-scale planetary radius, linear colors.
 * Deterministic strings, no IO. Actual shader compilation requires WebGL2; CPU tests do not prove it.
 * Tests: tests/free-flight-stage.ts (uniform presentation integration); browser smoke pending.
 * Knowledge: architecture.md, quality-register.md, planetary-continuity.md; CHANGELOG R93.
 * Status: extracted uncommitted candidate, no shader algorithm changes.
 */
export const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vRayDir;
  void main() {
    // Camera-centered unit sky dome: pure direction vector with zero 32-bit ECEF cancellation
    vRayDir = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const SKY_FRAGMENT_SHADER = /* glsl */ `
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

export const ORBITAL_LIMB_VERTEX_SHADER = /* glsl */ `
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

export const ORBITAL_LIMB_FRAGMENT_SHADER = /* glsl */ `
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

export const CLOUD_VERTEX_SHADER = /* glsl */ `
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

export const CLOUD_FRAGMENT_SHADER = /* glsl */ `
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
