/**
 * File: src/character/characterController.ts — player simulation and orchestration.
 * R238: ./characterBarrierSlide.ts rechecks remaining tangent travel after
 * finite contact. See tests/character-barrier-slide.ts and r238-audit.md.
 * v0.1.54: characterFlight.ts provides independent Q player flight velocity.
 * R177 supplies local support/bed/water clearance to the flight policy and
 * removes high-speed lateral momentum when exiting flight. Shared ECEF integration and collision remain in this controller;
 * tests/character-flight.ts. No developer-camera coupling or collision bypass.
 * v0.1.22-alpha: rising head uses WorldCollisionSystem.queryInteriorCeiling;
 * physical slab/ceiling query clamps upward player velocity before horizontal contact.
 * Tests building-two-storeys.ts; Issue #1; no full swept capsule/owner acceptance.
 * Playable 1.8 m Human Character Physics Controller; input and camera are sibling owners.
 * Depends on characterCamera.ts, characterInput.ts, characterSpawnLocation.ts,
 * characterFlight.ts, humanRig.ts, constants.ts, geospatial/geospatialPipeline.ts,
 * geodesy/{floatingOrigin,wgs84,enuQuaternion,localEnuOffset}.ts, types.ts,
 * world/legacyTerrainSupport.ts, planet/worldCollisionSystem.ts, three.
 * Dry-player chase endpoints stay above sampled water; submerged gameplay remains permitted.
 * Consumers: earthSceneScript.ts, HUD via telemetry. Owns player motion, intent and rig state; delegates camera state.
 * R90: water-state, buoyancy, spawn and camera use validated legacyTerrainSupport.ts
 * bed/stage classification; explicit dry ground never acquires a zero water plane.
 * v0.1.35: spawn search delegated to src/character/characterSpawnLocation.ts;
 * slope probe uses src/geodesy/localEnuOffset.ts (metres, ECEF tangent frame).
 * Tests: tests/local-physical-offsets.ts; physical terrain datum remains unresolved.
 * Non-responsibilities: world construction, persistence and network authority.
 * R90: extracted camera and DOM event ownership; controller owns locomotion,
 * player intent and rig updates. Remaining continuous physics work tracked in quality-register.md.
 * Camera sweep is presentation only; no player mutation. Solid registered envelopes
 * only, not all render geometry. Tests: camera-clearance.ts, browser smoke.
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/planetary-continuity.md.
 * R177 tests: tests/player-flight-altitude.ts, tests/character-flight.ts;
 * knowledge artifacts/r177-player-flight-audit.md; CHANGELOG v0.1.140-alpha.
 * Status: partial, full camera and locomotion acceptance pending.
 *
 * Physics operates in the local tangent East-North-Up (ENU) frame computed from
 * the exact WGS84 geodetic normal at the player's 64-bit ECEF position:
 * - Gravity g = 9.80665 m/s² acts along local negative geodetic Up
 * - Orientation adapts seamlessly at Equator, Northern/Southern Hemispheres & Poles
 * - Supports WASD, Shift sprint, Space jump (coyote + buffer), Ctrl crouch,
 *   swimming buoyancy, V perspective switch (3rd / 1st person), mouse look, and wheel zoom.
 */
import * as THREE from 'three';

import {
  CHARACTER_CONSTANTS,
  DEFAULT_SPAWN_BELIZE,
  EARTH_GRAVITY_MS2,
} from '../constants.ts';
import {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import {offsetLocalEnu} from '../geodesy/localEnuOffset.ts';
import {terrainWaterStage} from '../world/legacyTerrainSupport.ts';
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
import {CharacterCamera} from './characterCamera.ts';
import {slideAfterEntry} from './characterBarrierSlide.ts';
import {CharacterInput} from './characterInput.ts';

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

  private readonly view=new CharacterCamera();
  private perspective: CameraPerspective = 'third-person';
  private locomotion: LocomotionState = 'idle';

  private grounded = true;
  private playerFlight=false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private isSubmerged = false;

  private readonly input=new CharacterInput();
  private enabled = false;

  private readonly enuQuat = new THREE.Quaternion();
  private readonly yawQuat = new THREE.Quaternion();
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
    this.input.clear();
  }

  /** Toggle only the playable body; scene owns modal/vehicle input gating. */
  togglePlayerFlight():boolean {
    if(!this.enabled)return this.playerFlight;
    this.playerFlight=!this.playerFlight;
    this.grounded=false;
    this.coyoteTimer=0;this.jumpBufferTimer=0;
    // Brief takeoff impulse; releasing all flight controls damps to hover.
    this.vUp=this.playerFlight?PLAYER_FLIGHT.takeoffSpeed:0;
    // High-altitude exploration momentum must never carry into walking/falling.
    if(!this.playerFlight){this.vEast=0;this.vNorth=0;}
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
    this.view.reset();
    this.rig.visible = this.perspective === 'third-person';
    this.onPerspectiveChange?.(this.perspective);
  }

  /**
   * Shifts cached local-space camera coordinates immediately after a FloatingOrigin
   * rebase so third-person damping never experiences a 1-frame visual jump.
   */
  shiftLocalCamera(dx: number, dy: number, dz: number): void {
    this.view.shift(dx,dy,dz);
  }

  /**
   * Teleports the playable character to any WGS84 latitude/longitude, snapping
   * safely onto valid terrain surface (or sea surface if over open ocean).
   */
  spawnAt(latDeg: number, lonDeg: number, explicitAltMeters?: number): void {
    // Candidate geometry and ring policy are isolated from player mutation.
    const {latDeg:targetLat,lonDeg:targetLon,sample,surfaceElev}=
      resolveCharacterSpawnLocation(latDeg,lonDeg,this.pipeline,this.collisionSystem??undefined,explicitAltMeters);

    // Dry ground can be below sea level. Only classified water owns buoyancy.
    const stage=terrainWaterStage(sample);
    const spawnAlt=explicitAltMeters!==undefined?explicitAltMeters:
      stage===null?surfaceElev:Math.max(surfaceElev,stage-1.08);

    this.geodetic.latDeg = targetLat;
    this.geodetic.lonDeg = targetLon;
    this.geodetic.altMeters = spawnAlt;
    geodeticToEcef(targetLat, targetLon, spawnAlt, this.positionEcef);

    this.playerFlight=false;
    this.vEast = 0;
    this.vNorth = 0;
    this.vUp = 0;
    this.grounded = spawnAlt <= surfaceElev + 0.15;
    // A teleport must not carry the previous location's underwater eye state.
    this.isSubmerged=stage!==null&&spawnAlt+CHARACTER_CONSTANTS.eyeHeightStanding<stage;
    this.locomotion = this.grounded ? 'idle' : 'fall';
    this.lastTerrainElev = surfaceElev;
    this.lastSurfaceSample = this.queryEffectiveSurface(targetLat, targetLon, sample.elevationMeters, spawnAlt);
    this.lastBiome = sample.biome;
    this.lastProvenance = sample.provenance;
    this.view.reset();
  }

  /**
   * Re-snaps a stationary character onto the resolved physical surface right
   * after Layer 2 binary DEM or chunk colliders hydrate, preventing post-spawn
   * elevation jumps or accidental `fall` states.
   */
  regroundIfSettling(): void {
    const horizSpeed = Math.hypot(this.vEast, this.vNorth);
    // Do not snap a descending/jumping/swimming player to a distant surface when an unrelated chunk hydrates.
    if (this.playerFlight || !this.grounded || horizSpeed > 0.15 || this.input.keys.size > 0 || Math.abs(this.vUp) > 0.3) return;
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

  /** Map input gestures to player intent; listener ownership stays in CharacterInput. */
  bindInputEvents(domElement:HTMLElement):()=>void{
    return this.input.bind(domElement,{
      enabled:()=>this.enabled,canJump:()=>!this.playerFlight,
      jump:()=>{this.jumpBufferTimer=CHARACTER_CONSTANTS.jumpBufferSec;},
      perspective:()=>this.togglePerspective(),
      look:(yaw,pitch)=>{this.yawRad-=yaw;this.pitchRad=THREE.MathUtils.clamp(this.pitchRad-pitch,-1.35,1.25);},
      zoom:delta=>this.view.zoom(delta),
    });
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
      if (this.input.keys.has('KeyW') || this.input.keys.has('ArrowUp')) moveForward += 1;
      if (this.input.keys.has('KeyS') || this.input.keys.has('ArrowDown')) moveForward -= 1;
      if (this.input.keys.has('KeyD') || this.input.keys.has('ArrowRight')) moveRight += 1;
      if (this.input.keys.has('KeyA') || this.input.keys.has('ArrowLeft')) moveRight -= 1;
    }

    const inputLen = Math.hypot(moveForward, moveRight);
    if (inputLen > 0) {
      moveForward /= inputLen;
      moveRight /= inputLen;
    }

    const sprinting =
      this.enabled &&
      (this.input.keys.has('ShiftLeft') || this.input.keys.has('ShiftRight')) &&
      moveForward > 0;
    const crouching =
      this.enabled &&
      (this.input.keys.has('ControlLeft') ||
        this.input.keys.has('ControlRight') ||
        this.input.keys.has('KeyC'));

    // Check swimming state (deep enough water to float/swim)
    // Swimming and buoyancy share the rendered local river stage.
    const stage=terrainWaterStage(sample);
    const waterPresent=stage!==null;
    const waterSurface=stage??groundElev;
    const waterDepth=waterSurface-groundElev;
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
      const vertical=(this.enabled&&this.input.keys.has('Space')?1:0)-(crouching?1:0);
      const boost=this.enabled&&(this.input.keys.has('ShiftLeft')||this.input.keys.has('ShiftRight'));
      // Clearance above the highest locally sampled physical boundary preserves
      // precise flight on mountains, bridges and above water, not just at sea level.
      const clearanceM=this.geodetic.altMeters-Math.max(groundElev,sample.elevationMeters,waterSurface);
      const v=playerFlightVelocity({east:this.vEast,north:this.vNorth,up:this.vUp},wishEast,wishNorth,vertical,boost,dt,clearanceM);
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
      if (this.enabled && this.input.keys.has('Space')) swimVert += 2.2;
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
        // The first sweep can consume zero distance at a grazing rail.
        // Validate the remaining tangent path before publishing position.
        const slide=slideAfterEntry(this.collisionSystem,hRes,prevLat,prevLon,
          this.geodetic.latDeg,this.geodetic.lonDeg,this.geodetic.altMeters,.34);
        this.geodetic.latDeg = slide.position.latDeg;
        this.geodetic.lonDeg = slide.position.lonDeg;
        // Two contacts exhaust this substep. Do not report sprint through a corner.
        if(slide.stop){this.vEast=0;this.vNorth=0;}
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

  /** Supply current immutable player view state to the camera owner. */
  updateCamera(dt:number,origin:FloatingOrigin,camera:THREE.PerspectiveCamera):void{
    this.view.update(dt,origin,camera,{locomotion:this.locomotion,pitchRad:this.pitchRad,
      yawRad:this.yawRad,enuQuat:this.enuQuat,perspective:this.perspective,rigPosition:this.rig.position,
      playerAltitude:this.geodetic.altMeters,isSubmerged:this.isSubmerged,pipeline:this.pipeline,
      collision:this.collisionSystem});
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
