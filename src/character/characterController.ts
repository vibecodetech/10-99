import * as THREE from 'three';

import {
  CHARACTER_CONSTANTS,
  DEFAULT_SPAWN_BELIZE,
  EARTH_GRAVITY_MS2,
} from '../constants.ts';
import {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import {
  ecefToGeodetic,
  geodeticToEcef,
  getEnuBasis,
  setEnuQuaternion,
} from '../geodesy/wgs84.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import {
  CameraPerspective,
  EcefVec3,
  GeodeticCoord,
  LocomotionState,
  PlayerTelemetry,
  SurfaceCollisionSample,
  WalkableBridgeDeck,
} from '../types.ts';
import type {WorldCollisionSystem} from '../planet/worldCollisionSystem.ts';
import {HumanRig} from './humanRig.ts';

/**
 * Playable 1.8 m Human Character Physics & Camera Controller.
 *
 * Physics operates in the local tangent East-North-Up (ENU) frame computed from
 * the exact WGS84 geodetic normal at the player's 64-bit ECEF position:
 * - Radial gravity g = 9.80665 m/s² acts strictly toward Earth's center (-Up)
 * - Orientation adapts seamlessly at Equator, Northern/Southern Hemispheres & Poles
 * - Supports WASD, Shift sprint, Space jump (coyote + buffer), Ctrl crouch,
 *   swimming buoyancy, V perspective switch (3rd / 1st person), mouse look, and wheel zoom.
 */
export class CharacterController {
  readonly rig = new HumanRig();
  readonly positionEcef: EcefVec3 = {x: 0, y: 0, z: 0};
  readonly geodetic: GeodeticCoord = {...DEFAULT_SPAWN_BELIZE};

  private vEast = 0;
  private vNorth = 0;
  private vUp = 0;

  private yawRad = -0.14; // Facing north-northeast along Regent St toward Swing Bridge & Supreme Court
  private pitchRad = -0.06;
  private characterFacingYaw = -0.14;

  private camDistance = CHARACTER_CONSTANTS.defaultCamDistance;
  private targetCamDistance = CHARACTER_CONSTANTS.defaultCamDistance;
  private perspective: CameraPerspective = 'third-person';
  private locomotion: LocomotionState = 'idle';

  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private isSubmerged = false;

  private readonly keys = new Set<string>();
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private enabled = false;

  private readonly enuQuat = new THREE.Quaternion();
  private readonly yawQuat = new THREE.Quaternion();
  private readonly camEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly camLocalQuat = new THREE.Quaternion();
  private readonly worldCamQuat = new THREE.Quaternion();
  private readonly localCamOffset = new THREE.Vector3();
  private readonly worldCamTarget = new THREE.Vector3();
  private readonly backVec = new THREE.Vector3();
  private readonly desiredCamPos = new THREE.Vector3();
  private readonly currentCamPos = new THREE.Vector3();
  private readonly camCheckEcef: EcefVec3 = {x: 0, y: 0, z: 0};
  private readonly camCheckGeo: GeodeticCoord = {latDeg: 0, lonDeg: 0, altMeters: 0};
  private camInitialized = false;

  private lastTerrainElev = 2.0;
  private lastBiome: PlayerTelemetry['biome'] = 'urban_coastal';
  private lastProvenance: PlayerTelemetry['provenance'] = 'procedural-detail';
  private lastSurfaceSample: SurfaceCollisionSample = {
    elevM: 2.0,
    surfaceKind: 'terrain',
    visibleElevM: 2.0,
    colliderElevM: 2.0,
    deltaM: 0,
    roadName: null,
    roadWidthM: null,
    hasCollider: false,
  };
  private onFootstepCallback?: (biome: PlayerTelemetry['biome']) => void;
  private onPerspectiveChange?: (p: CameraPerspective) => void;
  private bridgeProvider?: () => readonly WalkableBridgeDeck[];
  private collisionSystem?: WorldCollisionSystem;

  constructor(private readonly pipeline: GeospatialPipeline) {
    this.spawnAt(DEFAULT_SPAWN_BELIZE.latDeg, DEFAULT_SPAWN_BELIZE.lonDeg);
  }

  setBridgeProvider(provider: () => readonly WalkableBridgeDeck[]): void {
    this.bridgeProvider = provider;
  }

  setCollisionSystem(collision: WorldCollisionSystem): void {
    this.collisionSystem = collision;
  }

  getLastSurfaceSample(): SurfaceCollisionSample {
    return this.lastSurfaceSample;
  }

  setCallbacks(callbacks: {
    onFootstep?: (biome: PlayerTelemetry['biome']) => void;
    onPerspectiveChange?: (p: CameraPerspective) => void;
  }): void {
    this.onFootstepCallback = callbacks.onFootstep;
    this.onPerspectiveChange = callbacks.onPerspectiveChange;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.clearHeldInputs();
    }
  }

  clearHeldInputs(): void {
    this.keys.clear();
    this.isDraggingLook = false;
  }

  getPerspective(): CameraPerspective {
    return this.perspective;
  }

  togglePerspective(): void {
    this.perspective =
      this.perspective === 'third-person' ? 'first-person' : 'third-person';
    this.rig.visible = this.perspective === 'third-person';
    this.onPerspectiveChange?.(this.perspective);
  }

  /**
   * Shifts cached local-space camera coordinates immediately after a FloatingOrigin
   * rebase so third-person damping never experiences a 1-frame visual jump.
   */
  shiftLocalCamera(dx: number, dy: number, dz: number): void {
    if (!this.camInitialized) return;
    this.currentCamPos.x += dx;
    this.currentCamPos.y += dy;
    this.currentCamPos.z += dz;
    this.desiredCamPos.x += dx;
    this.desiredCamPos.y += dy;
    this.desiredCamPos.z += dz;
  }

  /**
   * Teleports the playable character to any WGS84 latitude/longitude, snapping
   * safely onto valid terrain surface (or sea surface if over open ocean).
   */
  spawnAt(latDeg: number, lonDeg: number, explicitAltMeters?: number): void {
    let targetLat = latDeg;
    let targetLon = lonDeg;
    let sample = this.pipeline.sampleTerrain(targetLat, targetLon, true);
    let surfaceElev = this.getEffectiveGroundHeight(
      targetLat,
      targetLon,
      sample.elevationMeters,
    );

    // If teleporting to character mode near a coastline or canal and the exact
    // coordinate lands in water without a bridge deck, step onto nearest dry land (<= 48 m).
    if (explicitAltMeters === undefined && surfaceElev < 0.15) {
      const mLat = 111_132.0;
      const mLon = Math.max(12_000, 111_320.0 * Math.cos(THREE.MathUtils.degToRad(latDeg)));
      let foundDry = false;
      for (const r of [6, 12, 20, 32, 48]) {
        for (let k = 0; k < 12; k++) {
          const ang = (k / 12) * Math.PI * 2;
          const candLat = latDeg + (Math.sin(ang) * r) / mLat;
          const candLon = lonDeg + (Math.cos(ang) * r) / mLon;
          const candSample = this.pipeline.sampleTerrain(candLat, candLon, true);
          const candElev = this.getEffectiveGroundHeight(
            candLat,
            candLon,
            candSample.elevationMeters,
          );
          if (candElev >= 0.25) {
            targetLat = candLat;
            targetLon = candLon;
            sample = candSample;
            surfaceElev = candElev;
            foundDry = true;
            break;
          }
        }
        if (foundDry) break;
      }
    }

    // If spawning/teleporting inside a solid building footprint, step cleanly onto nearest open road/sidewalk
    if (
      explicitAltMeters === undefined &&
      this.collisionSystem?.isPointInsideBuilding(targetLat, targetLon, surfaceElev, 0.55)
    ) {
      const mLat = 111_132.0;
      const mLon = Math.max(12_000, 111_320.0 * Math.cos(THREE.MathUtils.degToRad(targetLat)));
      let foundOpen = false;
      for (const r of [4, 8, 12, 18, 26, 36]) {
        for (let k = 0; k < 16; k++) {
          const ang = (k / 16) * Math.PI * 2;
          const candLat = targetLat + (Math.sin(ang) * r) / mLat;
          const candLon = targetLon + (Math.cos(ang) * r) / mLon;
          const candSample = this.pipeline.sampleTerrain(candLat, candLon, true);
          const candHit = this.queryEffectiveSurface(
            candLat,
            candLon,
            candSample.elevationMeters,
            candSample.elevationMeters + 0.5,
          );
          if (
            candHit.elevM >= 0.25 &&
            !this.collisionSystem.isPointInsideBuilding(candLat, candLon, candHit.elevM, 0.55)
          ) {
            targetLat = candLat;
            targetLon = candLon;
            sample = candSample;
            surfaceElev = candHit.elevM;
            foundOpen = true;
            if (candHit.hasCollider) break;
          }
        }
        if (foundOpen) break;
      }
    }

    const spawnAlt =
      explicitAltMeters !== undefined
        ? Math.max(surfaceElev, explicitAltMeters)
        : Math.max(surfaceElev, -1.08);

    this.geodetic.latDeg = targetLat;
    this.geodetic.lonDeg = targetLon;
    this.geodetic.altMeters = spawnAlt;
    geodeticToEcef(targetLat, targetLon, spawnAlt, this.positionEcef);

    this.vEast = 0;
    this.vNorth = 0;
    this.vUp = 0;
    this.grounded = spawnAlt <= surfaceElev + 0.15;
    this.locomotion = this.grounded ? 'idle' : 'fall';
    this.lastTerrainElev = surfaceElev;
    this.lastBiome = sample.biome;
    this.lastProvenance = sample.provenance;
    this.camInitialized = false;
  }

  /**
   * Re-snaps a stationary character onto the resolved physical surface right
   * after Layer 2 binary DEM or chunk colliders hydrate, preventing post-spawn
   * elevation jumps or accidental `fall` states.
   */
  regroundIfSettling(): void {
    const horizSpeed = Math.hypot(this.vEast, this.vNorth);
    if (horizSpeed > 0.15 || this.keys.size > 0 || this.vUp > 0.3) return;
    const rawElev = this.pipeline.sampleElevation(this.geodetic.latDeg, this.geodetic.lonDeg);
    const hit = this.queryEffectiveSurface(
      this.geodetic.latDeg,
      this.geodetic.lonDeg,
      rawElev,
      Math.max(rawElev, this.geodetic.altMeters),
    );
    if (
      this.collisionSystem?.isPointInsideBuilding(
        this.geodetic.latDeg,
        this.geodetic.lonDeg,
        hit.elevM,
        0.48,
      )
    ) {
      this.spawnAt(this.geodetic.latDeg, this.geodetic.lonDeg);
      return;
    }
    if (hit.elevM >= 0.1) {
      this.geodetic.altMeters = hit.elevM;
      this.vUp = 0;
      this.grounded = true;
      this.locomotion = 'idle';
      this.lastTerrainElev = hit.elevM;
      this.lastSurfaceSample = hit;
      geodeticToEcef(
        this.geodetic.latDeg,
        this.geodetic.lonDeg,
        this.geodetic.altMeters,
        this.positionEcef,
      );
    }
  }

  bindInputEvents(domElement: HTMLElement): () => void {
    const isTypingTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    };

    const onKeyDown = (e: KeyboardEvent): void => {
      if (!this.enabled || isTypingTarget(e.target)) return;
      const code = e.code;
      if (code === 'Space' && !e.repeat) {
        this.jumpBufferTimer = CHARACTER_CONSTANTS.jumpBufferSec;
        e.preventDefault();
      }
      if (code === 'KeyV' && !e.repeat) {
        this.togglePerspective();
      }
      this.keys.add(code);
    };

    const onKeyUp = (e: KeyboardEvent): void => {
      this.keys.delete(e.code);
    };

    const onMouseDown = (e: MouseEvent): void => {
      if (!this.enabled || e.target !== domElement) return;
      if (e.button === 0) {
        this.isDraggingLook = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
    };

    const onMouseUp = (): void => {
      this.isDraggingLook = false;
    };

    const onMouseMove = (e: MouseEvent): void => {
      if (!this.enabled) return;
      if (document.pointerLockElement === domElement) {
        this.yawRad -= e.movementX * 0.0024;
        this.pitchRad = THREE.MathUtils.clamp(
          this.pitchRad - e.movementY * 0.0022,
          -1.35,
          1.25,
        );
      } else if (this.isDraggingLook) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.yawRad -= dx * 0.0042;
        this.pitchRad = THREE.MathUtils.clamp(
          this.pitchRad - dy * 0.0038,
          -1.35,
          1.25,
        );
      }
    };

    const onWheel = (e: WheelEvent): void => {
      if (!this.enabled || e.target !== domElement) return;
      this.targetCamDistance = THREE.MathUtils.clamp(
        this.targetCamDistance + e.deltaY * 0.004,
        CHARACTER_CONSTANTS.minCamDistance,
        CHARACTER_CONSTANTS.maxCamDistance,
      );
    };

    const onBlur = (): void => {
      this.clearHeldInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    domElement.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    domElement.addEventListener('wheel', onWheel, {passive: true});
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      domElement.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      domElement.removeEventListener('wheel', onWheel);
      window.removeEventListener('blur', onBlur);
    };
  }

  /**
   * Resolves authoritative physical surface support from `WorldCollisionSystem`
   * (roads, intersections, roundabouts, sidewalks, medians, culverts, bridges,
   * overpasses), falling back to raw bridge decks & surveyed Swing Bridge deck.
   */
  private queryEffectiveSurface(
    latDeg: number,
    lonDeg: number,
    terrainElev: number,
    currentAltM: number,
  ): SurfaceCollisionSample {
    if (this.collisionSystem) {
      const hit = this.collisionSystem.querySurface(latDeg, lonDeg, currentAltM, terrainElev);
      if (hit.hasCollider) return hit;
    }

    let bestHeight = terrainElev;
    let kind: SurfaceCollisionSample['surfaceKind'] = terrainElev < 0 ? 'canal_bed' : 'terrain';
    let hasCollider = false;

    const bridges = this.bridgeProvider?.();
    if (bridges && bridges.length > 0) {
      const mPerLon = Math.max(12_000, 111_320.0 * Math.cos((latDeg * Math.PI) / 180));
      for (let i = 0; i < bridges.length; i++) {
        const b = bridges[i];
        const px = (lonDeg - b.lon1) * mPerLon;
        const py = (latDeg - b.lat1) * 111_132.0;
        const dx = (b.lon2 - b.lon1) * mPerLon;
        const dy = (b.lat2 - b.lat1) * 111_132.0;
        const lenSq = dx * dx + dy * dy;
        if (lenSq < 1.0) continue;
        const t = (px * dx + py * dy) / lenSq;
        if (t < -0.02 || t > 1.02) continue;
        const tc = Math.max(0, Math.min(1, t));
        const perpDist = Math.hypot(px - dx * tc, py - dy * tc);
        if (perpDist > b.halfWidthM) continue;

        const deckY = b.startElevM + (b.endElevM - b.startElevM) * tc;
        if (deckY > bestHeight) {
          bestHeight = deckY;
          kind = 'bridge';
          hasCollider = true;
        }
      }
    } else {
      const dLat = latDeg - DEFAULT_SPAWN_BELIZE.latDeg;
      const dLon = lonDeg - DEFAULT_SPAWN_BELIZE.lonDeg;
      if (Math.abs(dLat) < 0.004 && Math.abs(dLon) < 0.004) {
        const eastM = dLon * 106_180.0;
        const northM = dLat * 110_670.0;
        if (eastM >= -25.5 && eastM <= -14.5 && northM >= 70 && northM <= 164) {
          let deckY = 3.55;
          if (northM < 84) deckY = 2.15 + ((northM - 70) / 14.0) * 1.4;
          else if (northM > 150) deckY = 2.15 + ((164 - northM) / 14.0) * 1.4;
          if (deckY > bestHeight) {
            bestHeight = deckY;
            kind = 'bridge';
            hasCollider = true;
          }
        }
      }
    }

    return {
      elevM: bestHeight,
      surfaceKind: kind,
      visibleElevM: bestHeight,
      colliderElevM: bestHeight,
      deltaM: 0,
      roadName: kind === 'bridge' ? 'Swing Bridge' : null,
      roadWidthM: kind === 'bridge' ? 8.5 : null,
      hasCollider,
    };
  }

  private getEffectiveGroundHeight(
    latDeg: number,
    lonDeg: number,
    terrainElev: number,
  ): number {
    return this.queryEffectiveSurface(latDeg, lonDeg, terrainElev, this.geodetic.altMeters).elevM;
  }

  /**
   * Advances character planetary physics, terrain/slope/water collision, rig pose,
   * and updates the active Three.js camera when in playable character mode.
   */
  update(
    dt: number,
    origin: FloatingOrigin,
    camera: THREE.PerspectiveCamera,
    controlCamera: boolean,
  ): void {
    const sample = this.pipeline.sampleTerrain(
      this.geodetic.latDeg,
      this.geodetic.lonDeg,
      true,
    );
    const surface = this.queryEffectiveSurface(
      this.geodetic.latDeg,
      this.geodetic.lonDeg,
      sample.elevationMeters,
      this.geodetic.altMeters,
    );
    const groundElev = surface.elevM;
    this.lastTerrainElev = groundElev;
    this.lastSurfaceSample = surface;
    this.lastBiome = sample.biome;
    this.lastProvenance = sample.provenance;

    // 1. Input direction in local ENU frame (yaw = 0 faces North = -Z in ENU)
    let moveForward = 0;
    let moveRight = 0;
    if (this.enabled && controlCamera) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;
    }

    const inputLen = Math.hypot(moveForward, moveRight);
    if (inputLen > 0) {
      moveForward /= inputLen;
      moveRight /= inputLen;
    }

    const sprinting =
      this.enabled &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) &&
      moveForward > 0;
    const crouching =
      this.enabled &&
      (this.keys.has('ControlLeft') ||
        this.keys.has('ControlRight') ||
        this.keys.has('KeyC'));

    // Check swimming state (deep enough water to float/swim)
    const waterDepth = -groundElev;
    const inWater =
      this.geodetic.altMeters <= 0.15 &&
      waterDepth >= Math.abs(CHARACTER_CONSTANTS.waterEntryDepth);
    this.isSubmerged = this.geodetic.altMeters + CHARACTER_CONSTANTS.eyeHeightStanding < 0;

    // Local ENU horizontal wish vector
    const fwdEast = -Math.sin(this.yawRad);
    const fwdNorth = Math.cos(this.yawRad);
    const rightEast = Math.cos(this.yawRad);
    const rightNorth = Math.sin(this.yawRad);

    const wishEast = fwdEast * moveForward + rightEast * moveRight;
    const wishNorth = fwdNorth * moveForward + rightNorth * moveRight;

    let targetSpeed = 0;
    if (inputLen > 0) {
      if (inWater) {
        targetSpeed = sprinting
          ? CHARACTER_CONSTANTS.swimSprintSpeed
          : CHARACTER_CONSTANTS.swimSpeed;
      } else if (crouching) {
        targetSpeed = CHARACTER_CONSTANTS.crouchSpeed;
      } else if (sprinting) {
        targetSpeed = CHARACTER_CONSTANTS.sprintSpeed;
      } else {
        targetSpeed = CHARACTER_CONSTANTS.runSpeed;
      }
    }

    // Slope resistance calculation when walking on land
    if (inputLen > 0 && !inWater && this.grounded) {
      const probeStep = 1.5;
      const probeLat =
        this.geodetic.latDeg + (wishNorth * probeStep) / 111_132.0;
      const probeLon =
        this.geodetic.lonDeg +
        (wishEast * probeStep) /
          Math.max(
            12_000,
            111_320.0 * Math.cos(THREE.MathUtils.degToRad(this.geodetic.latDeg)),
          );
      const aheadElev = this.getEffectiveGroundHeight(
        probeLat,
        probeLon,
        this.pipeline.sampleElevation(probeLat, probeLon),
      );
      const slopeRad = Math.atan2(aheadElev - groundElev, probeStep);
      const slopeDeg = THREE.MathUtils.radToDeg(slopeRad);
      if (slopeDeg > CHARACTER_CONSTANTS.maxWalkableSlopeDeg) {
        targetSpeed *= 0.15;
      } else if (slopeDeg > 10) {
        targetSpeed *= Math.max(0.45, 1.0 - (slopeDeg - 10) * 0.015);
      }
    }

    const accel = this.grounded || inWater ? 14.0 : 4.2;
    this.vEast = THREE.MathUtils.damp(this.vEast, wishEast * targetSpeed, accel, dt);
    this.vNorth = THREE.MathUtils.damp(
      this.vNorth,
      wishNorth * targetSpeed,
      accel,
      dt,
    );

    // 2. Vertical Radial Gravity & Swimming Buoyancy
    this.coyoteTimer = this.grounded
      ? CHARACTER_CONSTANTS.coyoteTimeSec
      : Math.max(0, this.coyoteTimer - dt);
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    if (inWater) {
      this.grounded = false;
      let swimVert = 0;
      if (this.enabled && this.keys.has('Space')) swimVert += 2.2;
      if (crouching) swimVert -= 2.2;
      // Gentle buoyancy near sea surface (-1.08 m keeps 1.80 m player head/shoulders cleanly above waterline)
      const surfaceBuoyancy =
        swimVert === 0 ? THREE.MathUtils.clamp((-1.08 - this.geodetic.altMeters) * 5.0, -2.6, 2.6) : 0;
      this.vUp = THREE.MathUtils.damp(this.vUp, swimVert + surfaceBuoyancy, 6.0, dt);
    } else {
      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
        this.vUp = CHARACTER_CONSTANTS.jumpSpeed;
        this.grounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
      }
      this.vUp -= EARTH_GRAVITY_MS2 * dt;
    }

    // 3. Integrate 64-bit ECEF position along local WGS84 ENU vectors
    const prevLat = this.geodetic.latDeg;
    const prevLon = this.geodetic.lonDeg;
    const basis = getEnuBasis(prevLat, prevLon);
    const dEast = this.vEast * dt;
    const dNorth = this.vNorth * dt;
    const dUp = this.vUp * dt;

    this.positionEcef.x +=
      basis.east.x * dEast + basis.north.x * dNorth + basis.up.x * dUp;
    this.positionEcef.y +=
      basis.east.y * dEast + basis.north.y * dNorth + basis.up.y * dUp;
    this.positionEcef.z +=
      basis.east.z * dEast + basis.north.z * dNorth + basis.up.z * dUp;

    ecefToGeodetic(
      this.positionEcef.x,
      this.positionEcef.y,
      this.positionEcef.z,
      this.geodetic,
    );

    // 3B. Resolve horizontal building, canal-railing, seawall & bridge-parapet obstruction
    if (this.collisionSystem) {
      const hRes = this.collisionSystem.resolveHorizontalMovement(
        prevLat,
        prevLon,
        this.geodetic.latDeg,
        this.geodetic.lonDeg,
        this.geodetic.altMeters,
        0.34,
      );
      if (hRes.blocked) {
        this.geodetic.latDeg = hRes.latDeg;
        this.geodetic.lonDeg = hRes.lonDeg;
        // Remove inward velocity component while preserving smooth wall-tangent sliding
        const vn = this.vEast * hRes.normalEast + this.vNorth * hRes.normalNorth;
        if (vn < 0) {
          this.vEast -= hRes.normalEast * vn;
          this.vNorth -= hRes.normalNorth * vn;
        }
        geodeticToEcef(
          this.geodetic.latDeg,
          this.geodetic.lonDeg,
          this.geodetic.altMeters,
          this.positionEcef,
        );
      }
    }

    // 4. Resolve unified road/bridge/sidewalk/culvert/terrain collision after integration
    const postSurface = this.queryEffectiveSurface(
      this.geodetic.latDeg,
      this.geodetic.lonDeg,
      this.pipeline.sampleElevation(this.geodetic.latDeg, this.geodetic.lonDeg),
      this.geodetic.altMeters,
    );
    const newElev = postSurface.elevM;
    this.lastSurfaceSample = postSurface;
    this.lastTerrainElev = newElev;
    // Allow effortless 0.28 m curb/abutment step-up without losing ground contact
    if (this.geodetic.altMeters <= newElev + (this.grounded ? 0.28 : 0.06)) {
      this.geodetic.altMeters = newElev;
      if (this.vUp < 0) this.vUp = 0;
      this.grounded = !inWater;
      geodeticToEcef(
        this.geodetic.latDeg,
        this.geodetic.lonDeg,
        this.geodetic.altMeters,
        this.positionEcef,
      );
    } else if (this.geodetic.altMeters > newElev + 0.30) {
      this.grounded = false;
    }

    // 5. Determine locomotion state & animate 1.8m human rig
    const horizSpeed = Math.hypot(this.vEast, this.vNorth);
    if (inWater) {
      this.locomotion = 'swim';
    } else if (!this.grounded) {
      this.locomotion = this.vUp > 0.2 ? 'jump' : 'fall';
    } else if (crouching) {
      this.locomotion = 'crouch';
    } else if (horizSpeed > 5.0) {
      this.locomotion = 'sprint';
    } else if (horizSpeed > 2.2) {
      this.locomotion = 'run';
    } else if (horizSpeed > 0.18) {
      this.locomotion = 'walk';
    } else {
      this.locomotion = 'idle';
    }

    if (horizSpeed > 0.25) {
      const targetFacing = Math.atan2(-this.vEast, this.vNorth);
      const diff = Math.atan2(
        Math.sin(targetFacing - this.characterFacingYaw),
        Math.cos(targetFacing - this.characterFacingYaw),
      );
      this.characterFacingYaw += diff * Math.min(1, dt * 11);
    } else if (this.perspective === 'first-person') {
      this.characterFacingYaw = this.yawRad;
    }

    // Align rig strictly to local WGS84 geodetic normal everywhere on Earth!
    setEnuQuaternion(this.geodetic.latDeg, this.geodetic.lonDeg, this.enuQuat);
    this.yawQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, this.characterFacingYaw);
    this.rig.quaternion.copy(this.enuQuat).multiply(this.yawQuat);
    origin.ecefToLocal(this.positionEcef, this.rig.position);

    this.rig.updateAnimation(dt, this.locomotion, horizSpeed, () => {
      this.onFootstepCallback?.(this.lastBiome);
    });

    // 6. Update Playable Third-Person / First-Person Camera
    if (controlCamera) {
      this.camDistance = THREE.MathUtils.damp(
        this.camDistance,
        this.targetCamDistance,
        12,
        dt,
      );
      const eyeH =
        this.locomotion === 'crouch'
          ? CHARACTER_CONSTANTS.eyeHeightCrouching
          : CHARACTER_CONSTANTS.eyeHeightStanding;

      this.camEuler.set(this.pitchRad, this.yawRad, 0, 'YXZ');
      this.camLocalQuat.setFromEuler(this.camEuler);
      this.worldCamQuat.copy(this.enuQuat).multiply(this.camLocalQuat);

      if (this.perspective === 'first-person') {
        this.localCamOffset.set(0, eyeH, 0).applyQuaternion(this.enuQuat);
        camera.position.copy(this.rig.position).add(this.localCamOffset);
        camera.quaternion.copy(this.worldCamQuat);
        this.camInitialized = true;
      } else {
        // Third-person shoulder-height target + damped chase offset
        this.localCamOffset.set(0, eyeH * 0.9, 0).applyQuaternion(this.enuQuat);
        this.worldCamTarget.copy(this.rig.position).add(this.localCamOffset);

        this.backVec
          .set(0, 0.25, this.camDistance)
          .applyQuaternion(this.worldCamQuat);
        this.desiredCamPos.copy(this.worldCamTarget).add(this.backVec);

        // Prevent third-person camera from clipping below terrain on slopes
        origin.localToEcef(this.desiredCamPos, this.camCheckEcef);
        ecefToGeodetic(
          this.camCheckEcef.x,
          this.camCheckEcef.y,
          this.camCheckEcef.z,
          this.camCheckGeo,
        );
        const camGroundElev = this.getEffectiveGroundHeight(
          this.camCheckGeo.latDeg,
          this.camCheckGeo.lonDeg,
          this.pipeline.sampleElevation(
            this.camCheckGeo.latDeg,
            this.camCheckGeo.lonDeg,
          ),
        );
        if (camGroundElev > -0.1 && this.camCheckGeo.altMeters < camGroundElev + 0.38) {
          geodeticToEcef(
            this.camCheckGeo.latDeg,
            this.camCheckGeo.lonDeg,
            camGroundElev + 0.38,
            this.camCheckEcef,
          );
          origin.ecefToLocal(this.camCheckEcef, this.desiredCamPos);
        }

        if (!this.camInitialized) {
          this.currentCamPos.copy(this.desiredCamPos);
          this.camInitialized = true;
        } else {
          const alpha = 1 - Math.exp(-16 * dt);
          this.currentCamPos.lerp(this.desiredCamPos, alpha);
        }
        camera.position.copy(this.currentCamPos);
        camera.quaternion.copy(this.worldCamQuat);
      }

      // Subtle dynamic FOV cue when sprinting
      const targetFov = this.locomotion === 'sprint' ? 68 : 62;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7, dt);
        camera.updateProjectionMatrix();
      }
    }
  }

  getTelemetry(): PlayerTelemetry {
    const headingDeg =
      (((-THREE.MathUtils.radToDeg(this.yawRad)) % 360) + 360) % 360;
    return {
      geodetic: {...this.geodetic},
      terrainElevationMeters: this.lastTerrainElev,
      altitudeAglMeters: Math.max(0, this.geodetic.altMeters - this.lastTerrainElev),
      speedMetersPerSec: Math.hypot(this.vEast, this.vNorth),
      locomotion: this.locomotion,
      perspective: this.perspective,
      biome: this.lastBiome,
      headingDeg,
      isSubmerged: this.isSubmerged,
      provenance: this.lastProvenance,
    };
  }

  dispose(): void {
    this.rig.dispose();
  }
}
