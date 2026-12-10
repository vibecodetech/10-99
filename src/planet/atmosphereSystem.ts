/**
 * File: src/planet/atmosphereSystem.ts — planetary lighting and atmospheric render lifecycle.
 * L3 render group owns sky, cloud, limb, lights, fog, astronomy and GPU resources; does not
 * classify terrain, own water stages, change camera or simulate hydraulics. Depends on three,
 * constants.ts, geodesy/floatingOrigin.ts, types.ts, atmosphereShaders.ts, cameraTerrainMetrics.ts (type).
 * Consumer: earthSceneScript.ts; tests/free-flight-stage.ts. Public AtmosphereSystem.
 * Units: ECEF metres, positive-up legacy game camera altitude, seconds/hours, radians and linear colors.
 * Astronomy and fog update from caller's snapshot; shader sources immutable. Dispose owned resources.
 * Water optics use actual stage-relative depth, not absolute zero. R94 shadow
 * admission uses bed clearance; orbital lighting retains absolute height.
 * tests/ground-relative-detail.ts. CPU uniform evidence only;
 * shader compilation, water mesh parity and measured atmospheric/optical accuracy remain unverified.
 * Knowledge: architecture.md, quality-register.md, planetary-continuity.md; CHANGELOG R93.
 * Status: uncommitted candidate.
 */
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

import {SKY_VERTEX_SHADER,SKY_FRAGMENT_SHADER,ORBITAL_LIMB_VERTEX_SHADER,ORBITAL_LIMB_FRAGMENT_SHADER,CLOUD_VERTEX_SHADER,CLOUD_FRAGMENT_SHADER} from './atmosphereShaders.ts';
import type {CameraTerrainMetrics} from '../world/cameraTerrainMetrics.ts';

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
    medium: Pick<CameraTerrainMetrics,'isSubmerged'|'waterStageM'|'altitudeAglM'>,
    cameraLocalPos?: THREE.Vector3,
  ): void {
    // The camera medium was classified by the physical sampler, not atmospheric altitude.
    // Reject an inconsistent submerged snapshot before altering lighting state.
    if(medium.isSubmerged&&(medium.waterStageM===null||!Number.isFinite(medium.waterStageM)||medium.waterStageM<=cameraAltMeters))
      throw new RangeError('Invalid submerged atmosphere stage');
    if(!Number.isFinite(medium.altitudeAglM)||medium.altitudeAglM<0)throw new RangeError("Invalid atmosphere camera clearance");
    const underwater=medium.isSubmerged;
    const waterDepthM=underwater?medium.waterStageM!-cameraAltMeters:0;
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
    if (underwater) {
      const depthDark = Math.max(0.24, 1.0 - waterDepthM / 65.0);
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
      underwater ? Math.min(1, waterDepthM / 14.0) : 0.0;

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
      underwater ? 0.0 : 1.0;
    this.cloudMaterial.uniforms.uGroundViewFactor.value =
      1.0 - THREE.MathUtils.smoothstep(cameraAltMeters, 6_000, 32_000);

    // Position Directional Sun Light near local focus for crisp ground shadows
    this.sunLight.target.position.copy(camLocal);
    this.sunLight.position
      .copy(camLocal)
      .addScaledVector(this.sunDirection, 240);
    if (this.enableShadows) {
      // Shadow coverage follows distance to terrain, not sea-level altitude.
      this.sunLight.castShadow = medium.altitudeAglM < 850 && (!underwater||waterDepthM<=2);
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
    if (underwater) {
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
    if (underwater) {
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
