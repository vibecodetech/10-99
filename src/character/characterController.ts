import * as THREE from 'three';

import {
  CHARACTER_CONSTANTS,
  DEFAULT_SPAWN_BELIZE,
  EARTH_GRAVITY_MS2,
} from '../constants.ts';
import {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import {offsetLocalEnu} from '../geodesy/localEnuOffset.ts';
import {resolveCharacterSpawnLocation} from './characterSpawnLocation.ts';
import {
  ecefToGeodetic,
  geodeticToEcef,
  getEnuBasis} from '../geodesy/wgs84.ts';
// Renderer ENU orientation uses geodesy/enuQuaternion.ts; numerical WGS84 math stays in wgs84.ts.
import {setEnuQuaternion} from '../geodesy/enuQuaternion.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import {
  CameraPerspective,
  EcefVec3,
  GeodeticCoord,
  LocomotionState,
  PlayerTelemetry,
  SurfaceCollisionSample,
} from '../types.ts';
import type {WorldCollisionSystem} from '../planet/worldCollisionSystem.ts';
import {PLAYER_FLIGHT,playerFlightVelocity} from './characterFlight.ts';
import {HumanRig} from './humanRig.ts';
import {clearCameraFraction} from './cameraArm.ts';
import {cameraSurfaceFloor} from './cameraSurfaceFloor.ts';

/**
 * v0.1.54: characterFlight.ts provides independent Q player flight velocity.
 * Shared ECEF integration, collision and camera remain in this controller;
 * tests/character-flight.ts. No developer-camera coupling or collision bypass.
 * v0.1.22-alpha: rising head uses WorldCollisionSystem.queryInteriorCeiling;
 * physical slab/ceiling query clamps upward player velocity before horizontal contact.
 * Tests building-two-storeys.ts; Issue #1; no full swept capsule/owner acceptance.
 * File: src/character/characterController.ts — player simulation and camera.
 * Playable 1.8 m Human Character Physics & Camera Controller.
 * Depends on cameraArm.ts, cameraSurfaceFloor.ts and worldCollisionSystem.ts for third-person clearance.
 * Dry-player chase endpoints stay above sampled water; submerged gameplay remains permitted.
 * Consumers: earthSceneScript.ts, HUD via telemetry. Owns player motion/camera state.
 * v0.1.39: water-state, buoyancy, spawn and camera use sampled local water stage.
 * v0.1.35: spawn search delegated to src/character/characterSpawnLocation.ts;
 * slope probe uses src/geodesy/localEnuOffset.ts (metres, ECEF tangent frame).
 * Tests: tests/local-physical-offsets.ts; physical terrain datum remains unresolved.
 * Non-responsibilities: world construction, persistence and network authority.
 * Oversized legacy controller: spawn policy extracted; remaining camera/input/
 * locomotion decomposition tracked in quality-register.md.
 * Camera sweep is presentation only; no player mutation. Solid registered envelopes
 * only, not all render geometry. Tests: camera-clearance.ts, browser smoke.
 * Knowledge: .aistudio/knowledge/project_engineering_reference/artifacts/planetary-continuity.md.
 * Status: partial, full camera and locomotion acceptance pending.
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
  private playerFlight=false;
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
  private readonly camSweepPoint=new THREE.Vector3();
  private readonly camCheckEcef: EcefVec3 = {x: 0, y: 0, z: 0};
  private readonly camCheckGeo: GeodeticCoord = {latDeg: 0, lonDeg: 0, altMeters: 0};
  private camInitialized = false;

  private lastTerrainElev = 2.0;
  private lastBiome: PlayerTelemetry['biome'] = 'urban_coastal';
  private lastProvenance: PlayerTelemetry['provenance'] = 'procedural-detail';
  private lastSurfaceSample: SurfaceCollisionSample = {
    elevM: 2.0,
    surfaceKind: 'terrain',
    visibleElevM: null,
    colliderElevM: null,
    deltaM: null,
    roadName: null,
    roadWidthM: null,
    hasCollider: false,
  };
  private onFootstepCallback?: (biome: PlayerTelemetry['biome']) => void;
  private onPerspectiveChange?: (p: CameraPerspective) => void;
  private collisionSystem?: WorldCollisionSystem;

  constructor(private readonly pipeline: GeospatialPipeline) {
    this.spawnAt(DEFAULT_SPAWN_BELIZE.latDeg, DEFAULT_SPAWN_BELIZE.lonDeg);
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

  /** Toggle only the playable body; scene owns modal/vehicle input gating. */
  togglePlayerFlight():boolean {
    if(!this.enabled)return this.playerFlight;
    this.playerFlight=!this.playerFlight;
    this.grounded=false;
    this.coyoteTimer=0;this.jumpBufferTimer=0;
    // Brief takeoff impulse; releasing all flight controls damps to hover.
    this.vUp=this.playerFlight?PLAYER_FLIGHT.takeoffSpeed:0;
    return this.playerFlight;
  }

  isPlayerFlying():boolean{return this.playerFlight;}

  getPerspective(): CameraPerspective {
    return this.perspective;
  }

  togglePerspective(): void {
    this.perspective =
      this.perspective === 'third-person' ? 'first-person' : 'third-person';
    // A camera mode handoff must not reuse an earlier chase-arm position.
    this.camInitialized = false;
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
    // Candidate geometry and ring policy are isolated from player mutation.
    const {latDeg:targetLat,lonDeg:targetLon,sample,surfaceElev}=
      resolveCharacterSpawnLocation(latDeg,lonDeg,this.pipeline,this.collisionSystem??undefined,explicitAltMeters);

    const spawnAlt =
      explicitAltMeters !== undefined
        ? Math.max(surfaceElev, explicitAltMeters)
        : Math.max(surfaceElev, (sample.waterSurfaceElevM??0)-1.08);

    this.geodetic.latDeg = targetLat;
    this.geodetic.lonDeg = targetLon;
    this.geodetic.altMeters = spawnAlt;
    geodeticToEcef(targetLat, targetLon, spawnAlt, this.positionEcef);

    this.playerFlight=false;
    this.vEast = 0;
    this.vNorth = 0;
    this.vUp = 0;
    this.grounded = spawnAlt <= surfaceElev + 0.15;
    this.locomotion = this.grounded ? 'idle' : 'fall';
    this.lastTerrainElev = surfaceElev;
    this.lastSurfaceSample = this.queryEffectiveSurface(targetLat, targetLon, sample.elevationMeters, spawnAlt);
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
    // Do not snap a descending/jumping/swimming player to a distant surface when an unrelated chunk hydrates.
    if (this.playerFlight || !this.grounded || horizSpeed > 0.15 || this.keys.size > 0 || Math.abs(this.vUp) > 0.3) return;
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
    if (Math.abs(hit.elevM - this.geodetic.altMeters) <= 0.32) {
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
      if (code === 'Space' && !e.repeat && !this.playerFlight) {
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
      return this.collisionSystem.querySurface(latDeg, lonDeg, currentAltM, terrainElev);
    }

    return {
      elevM: terrainElev,
      surfaceKind: 'terrain',
      visibleElevM: null,
      colliderElevM: null,
      deltaM: null,
      roadName: null,
      roadWidthM: null,
      hasCollider: false,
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
    // Camera ownership must not suppress held movement input during physics substeps.
    if (this.enabled) {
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
    // Swimming and buoyancy share the rendered local river stage.
    const waterSurface=sample.waterSurfaceElevM??0;
    const waterDepth = waterSurface-groundElev;
    const waterPresent = sample.isInlandWaterway === true || !sample.isLand;
    const inWater = !this.playerFlight && waterPresent &&
      this.geodetic.altMeters <= waterSurface+0.15 &&
      waterDepth >= Math.abs(CHARACTER_CONSTANTS.waterEntryDepth);
    this.isSubmerged = waterPresent && this.geodetic.altMeters + CHARACTER_CONSTANTS.eyeHeightStanding < waterSurface;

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
    if (!this.playerFlight && inputLen > 0 && !inWater && this.grounded) {
      const probeStep = 1.5;
      // Probe along the same ENU metre direction used by actual locomotion;
      // no latitude-dependent artificial compression of the sample distance.
      const {latDeg:probeLat,lonDeg:probeLon}=offsetLocalEnu(
        this.geodetic,wishEast*probeStep,wishNorth*probeStep);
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

    if(this.playerFlight){
      // Flight uses the same ENU body movement and collision path as walking.
      const vertical=(this.enabled&&this.keys.has('Space')?1:0)-(crouching?1:0);
      const boost=this.enabled&&(this.keys.has('ShiftLeft')||this.keys.has('ShiftRight'));
      const v=playerFlightVelocity({east:this.vEast,north:this.vNorth,up:this.vUp},wishEast,wishNorth,vertical,boost,dt);
      this.vEast=v.east;this.vNorth=v.north;this.vUp=v.up;
      this.grounded=false;this.coyoteTimer=0;this.jumpBufferTimer=0;
    }else{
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
        swimVert === 0 ? THREE.MathUtils.clamp((waterSurface-1.08 - this.geodetic.altMeters) * 5.0, -2.6, 2.6) : 0;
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
    } // Walking/swimming gravity path; flight uses bounded velocity above.

    // 3. Integrate 64-bit ECEF position along local WGS84 ENU vectors
    const previousAlt = this.geodetic.altMeters;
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

    // Clamp upward motion at physical interior slab undersides before the
    // horizontal volume check can push the player outside a building.
    if(this.collisionSystem&&this.geodetic.altMeters>previousAlt){
      const head=1.68;
      const ceiling=this.collisionSystem.queryInteriorCeiling(this.geodetic.latDeg,this.geodetic.lonDeg,
        previousAlt+head,this.geodetic.altMeters+head);
      if(ceiling!==null){
        this.geodetic.altMeters=Math.max(previousAlt,ceiling-head-.002);
        this.vUp=0;
        geodeticToEcef(this.geodetic.latDeg,this.geodetic.lonDeg,this.geodetic.altMeters,this.positionEcef);
      }
    }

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
      // Preserve support crossed during a downward step.
      Math.max(previousAlt, this.geodetic.altMeters),
    );
    const newElev = postSurface.elevM;
    this.lastSurfaceSample = postSurface;
    this.lastTerrainElev = newElev;
    // Allow effortless 0.28 m curb/abutment step-up without losing ground contact
    if (this.geodetic.altMeters <= newElev + (this.grounded ? 0.28 : 0.06)) {
      this.geodetic.altMeters = newElev;
      if (this.vUp < 0) this.vUp = 0;
      this.grounded = !this.playerFlight&&!inWater;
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
    if(this.playerFlight){
      this.locomotion='fly';
    }else if (inWater) {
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

    if (controlCamera) this.updateCamera(dt, origin, camera);
  }

  /** Render-frame camera update, independent of the number of physics steps. */
  updateCamera(dt: number, origin: FloatingOrigin, camera: THREE.PerspectiveCamera): void {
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
        // First-person does not own a valid damped chase-arm state.
        this.camInitialized = false;
      } else {
        // Third-person shoulder-height target + damped chase offset
        this.localCamOffset.set(0, eyeH * 0.9, 0).applyQuaternion(this.enuQuat);
        this.worldCamTarget.copy(this.rig.position).add(this.localCamOffset);

        this.backVec
          .set(0, 0.25, this.camDistance)
          .applyQuaternion(this.worldCamQuat);
        this.desiredCamPos.copy(this.worldCamTarget).add(this.backVec);

        this.clampCameraEndpoint(this.desiredCamPos,origin);

        // Contract before damping, then check the damped position as well:
        // a previous-frame camera may lie behind a newly encountered wall.
        this.limitCameraArm(this.worldCamTarget,this.desiredCamPos,origin);
        if (!this.camInitialized) {
          this.currentCamPos.copy(this.desiredCamPos);
          this.camInitialized = true;
        } else {
          const alpha = 1 - Math.exp(-16 * dt);
          this.currentCamPos.lerp(this.desiredCamPos, alpha);
        }
        // Damping can otherwise leave the camera below water after exiting a vehicle.
        this.clampCameraEndpoint(this.currentCamPos,origin);
        this.limitCameraArm(this.worldCamTarget,this.currentCamPos,origin);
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

  /** Clamp chase endpoint before obstacle contraction; never move the player. */
  private clampCameraEndpoint(point:THREE.Vector3,origin:FloatingOrigin):void {
    origin.localToEcef(point,this.camCheckEcef);
    const geo=ecefToGeodetic(this.camCheckEcef.x,this.camCheckEcef.y,this.camCheckEcef.z,this.camCheckGeo);
    const sample=this.pipeline.sampleTerrain(geo.latDeg,geo.lonDeg,true);
    const ground=this.getEffectiveGroundHeight(geo.latDeg,geo.lonDeg,sample.elevationMeters);
    const floor=cameraSurfaceFloor(ground,sample.isInlandWaterway===true||!sample.isLand,this.isSubmerged,sample.waterSurfaceElevM??0);
    if(geo.altMeters<floor){
      geodeticToEcef(geo.latDeg,geo.lonDeg,floor,this.camCheckEcef);
      origin.ecefToLocal(this.camCheckEcef,point);
    }
  }

  /** Camera-only sweep; does not change player collision or geodetic state. */
  private limitCameraArm(anchor:THREE.Vector3,end:THREE.Vector3,origin:FloatingOrigin):void {
    const collision=this.collisionSystem;
    if(!collision)return;
    const fraction=clearCameraFraction(anchor.distanceTo(end),t=>{
      this.camSweepPoint.copy(anchor).lerp(end,t);
      origin.localToEcef(this.camSweepPoint,this.camCheckEcef);
      const geo=ecefToGeodetic(this.camCheckEcef.x,this.camCheckEcef.y,this.camCheckEcef.z,this.camCheckGeo);
      return collision.isCameraObstructed(geo.latDeg,geo.lonDeg,geo.altMeters);
    });
    if(fraction<1)end.lerp(anchor,1-fraction);
  }

  getTelemetry(): PlayerTelemetry {
    const headingDeg =
      (((-THREE.MathUtils.radToDeg(this.yawRad)) % 360) + 360) % 360;
    return {
      geodetic: {...this.geodetic},
      terrainElevationMeters: this.lastTerrainElev,
      altitudeAglMeters: Math.max(0, this.geodetic.altMeters - this.lastTerrainElev),
      speedMetersPerSec: this.playerFlight?Math.hypot(this.vEast,this.vNorth,this.vUp):Math.hypot(this.vEast, this.vNorth),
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
