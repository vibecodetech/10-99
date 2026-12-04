import * as THREE from 'three';
import * as xb from 'xrblocks';

import {AmbientAudioEngine} from '../audio/ambientAudio.ts';
import {CharacterController} from '../character/characterController.ts';
import {DumpTruckController} from '../vehicle/dumpTruckController.ts';
import {TruckWorld} from '../vehicle/dumpTruckWorld.ts';
import {DEFAULT_SPAWN_BELIZE} from '../constants.ts';
import {FreeFlightController} from '../dev/freeFlightController.ts';
import {GeodesicMeasurer} from '../dev/geodesicMeasure.ts';
import {FixedStepClock} from '../character/fixedStepClock.ts';
import {runPlanetVerificationSuite} from '../dev/verificationSuite.ts';
import {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import {
  ecefToGeodetic,
  geodesicDistanceMeters,
  geodeticToEcef,
  getGeodeticNormal} from '../geodesy/wgs84.ts';
// Renderer ENU orientation uses geodesy/enuQuaternion.ts; numerical WGS84 math stays in wgs84.ts.
import {setEnuQuaternion} from '../geodesy/enuQuaternion.ts';
import {
  AMERICAS_ATLAS,
  resolveLocationContext,
} from '../geospatial/americasAtlas.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import {
  AppMode,
  EcefVec3,
  GeodeticCoord,
  LocationContext,
  PlayerTelemetry,
  StreamingDiagnostics,
} from '../types.ts';
import {HudController} from '../ui/hudController.ts';
import {narcoWorldRepo} from '../world/narcoWorldRepo.ts';
import {runtimeNetworkGuard} from '../world/runtimeNetworkGuard.ts';
import {AtmosphereSystem} from './atmosphereSystem.ts';
import {LocalEnvironment} from './localEnvironment.ts';
import {SpawnPreparation} from './spawnPreparation.ts';
import {inBelizeCityTerrainRegion} from '../geospatial/urbanTerrainPolicy.ts';
import {OceanSystem} from './oceanSystem.ts';
import {TerrainQuadtree} from './terrainQuadtree.ts';
import {XrSessionBridge} from './xrSessionBridge.ts';

/**
 * v0.1.17-alpha: E routes physical door interaction to localEnvironment.ts only during
 * ordinary player control; no door state ownership in this orchestrator. Tests building-openings.ts.
 * File: src/planet/earthSceneScript.ts; scene lifecycle and mode orchestration.
 * Owns scene coordination, not vehicle physics. SpawnPreparation owns request/lease/deadline;
 * LocalEnvironment prepares only physical neighborhood before final patch build. v0.1.18-alpha. Depends on vehicle/dumpTruckController.ts,
 * vehicle/dumpTruckWorld.ts, existing character and world systems. Vehicle mode is exclusive
 * with player integration and developer flight. Tests: dump-truck.ts and browser smoke.
 * Knowledge: artifacts/dump-truck.md. Oversized existing orchestrator; further decomposition open.
 * R67 forwards actual playing focus demand to LocalEnvironment native patch review;
 * no live terrain authority transfer. Tests player-terrain-patch-review.ts.
 * Main XR Blocks Script orchestrating 10-99 — Full-Scale Planet Earth.
 * Connects runtime-independent WGS84 Geodesy, Floating Origin, Cube-Sphere
 * Quadtree Streaming, NARCO Layer 2 Persistent Belize Chunks & Binary DEM,
 * Rayleigh/Mie Atmosphere, 3D Ocean, 1.8 m Playable Character, and Dev Tools.
 */
export class EarthSceneScript extends xb.Script {
  private readonly pipeline = new GeospatialPipeline();
  private readonly origin = new FloatingOrigin(256.0);
  private readonly terrain: TerrainQuadtree;
  private readonly atmosphere: AtmosphereSystem;
  private readonly ocean = new OceanSystem();
  private readonly localEnv: LocalEnvironment;
  private readonly character: CharacterController;
  private readonly truck:DumpTruckController;
  private readonly freeFlight = new FreeFlightController();
  private readonly measurer = new GeodesicMeasurer();
  private readonly audio = new AmbientAudioEngine();
  private readonly xrBridge = new XrSessionBridge();

  private hud: HudController | null = null;
  private appMode: AppMode = 'title';
  private elapsedSec = 0;
  private readonly characterClock = new FixedStepClock();
  private smoothedFps = 60;
  private hudUpdateAccum = 0;
  private lastCamNear = 0.25;
  private lastFrameMs=0;
  private maxFrameMs=0;
  private lastDemRevision = -1;
  private lastChunkRevision = -1;

  private readonly activeCamEcef: EcefVec3 = {x: 0, y: 0, z: 0};
  private readonly activeCamGeo: GeodeticCoord = {...DEFAULT_SPAWN_BELIZE};
  private readonly tempNormal: EcefVec3 = {x: 0, y: 0, z: 1};
  private readonly titleQuat = new THREE.Quaternion();
  private readonly titleLookEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly titleLookQuat = new THREE.Quaternion();
  private lastLocationCtx: LocationContext | null = null;

  private cleanupInputFns: Array<() => void> = [];

  constructor(private readonly isSoftwareGl: boolean) {
    super();
    this.name = 'NarcoPlanetEarthRoot';
    this.terrain = new TerrainQuadtree(this.pipeline, isSoftwareGl);
    this.atmosphere = new AtmosphereSystem(!isSoftwareGl);
    this.localEnv = new LocalEnvironment(this.pipeline, isSoftwareGl);
    this.character = new CharacterController(this.pipeline);
    this.truck=new DumpTruckController(new TruckWorld(this.localEnv.getCollisionSystem(),this.pipeline));
  }

  init(): void {
    const renderer = xb.core.renderer as THREE.WebGLRenderer;
    const scene = xb.core.scene;
    const camera = xb.core.camera as THREE.PerspectiveCamera;

    this.cleanupInputFns.push(
      this.xrBridge.configureRenderer(
        renderer,
        scene,
        camera,
        this.isSoftwareGl,
        (msg) => this.hud?.showToast(msg),
      ),
    );

    this.add(
      this.atmosphere,
      this.terrain,
      this.ocean,
      this.localEnv,
      this.character.rig,
      this.truck.mesh,
      this.measurer,
    );

    const titleFocus = geodeticToEcef(16.8, -86.2, 1_150_000);
    this.origin.setOrigin(titleFocus);
    this.freeFlight.teleportTo(
      DEFAULT_SPAWN_BELIZE.latDeg,
      DEFAULT_SPAWN_BELIZE.lonDeg,
      140,
    );

    const canvas = renderer.domElement;
    this.character.setCollisionSystem(this.localEnv.getCollisionSystem());
    this.character.setCallbacks({
      onFootstep: (biome) => this.audio.playFootstep(biome),
      onPerspectiveChange: (p) => this.hud?.setPerspectiveLabel(p),
    });
    this.pipeline.prefetchElevation(
      DEFAULT_SPAWN_BELIZE.latDeg,
      DEFAULT_SPAWN_BELIZE.lonDeg,
      true,
    );
    this.freeFlight.setOnSpeedChange((speed) => {
      this.hud?.devDrawer.syncFreeFlightState(this.freeFlight.isActive(), speed);
    });
    this.cleanupInputFns.push(this.character.bindInputEvents(canvas));
    this.cleanupInputFns.push(this.truck.bind());
    this.cleanupInputFns.push(this.freeFlight.bindInputEvents(canvas));
    this.cleanupInputFns.push(this.bindGlobalShortcuts(canvas));

    this.initHudShell();
    this.xrBridge.buildSpatialCard(this, {
      onBelizeSpawn: () => this.resetToBelizeSpawn(),
      onOrbitView: () => this.teleportDeveloper(17.5, -84.0, 1_850_000, false),
      onToast: (msg) => this.hud?.showToast(msg),
    });

    this.updateTitleCamera(camera);
    this.updateAdaptiveCameraNear(camera, this.activeCamGeo.altMeters);
    this.terrain.syncRenderState(
      this.atmosphere.sunDirection,
      0,
      this.activeCamGeo.altMeters,
      null,
      0,
    );
    this.terrain.prewarmAround(this.activeCamEcef, camera, this.origin);
  }

  private initHudShell(): void {
    const uiRoot = document.getElementById('ui-root');
    if (!uiRoot) return;
    this.hud = new HudController(
      uiRoot,
      this.pipeline,
      {
        onStartWorld: (lat, lon) => this.enterPlayableWorld(lat, lon),
        onResume: () => this.setAppMode('playing'),
        onReturnToTitle: () => this.returnToTitle(),
        onEnterXr: () =>
          void this.xrBridge.requestXrSession((msg) => this.hud?.showToast(msg)),
        onTogglePerspective: () => this.truck.isDriving()?this.truck.toggleCamera():this.character.togglePerspective(),
        onSetUtcHours: (h) => this.atmosphere.setUtcHours(h),
        onToggleMute: () => {
          const next = !this.audio.isMuted();
          this.audio.setMuted(next);
          return next;
        },
        onResetBelize: () => this.resetToBelizeSpawn(),
        onToggleDevMode: () => this.toggleDevDrawer(),
        onToggleFullMap: () => this.toggleFullMap(),
      },
      {
        onClose: () => this.closeDevDrawer(),
        onToggleFreeFlight: (en) => this.setFreeFlightMode(en),
        onSetFlightSpeed: (s) => this.freeFlight.setBaseSpeed(s),
        onToggleAutoSpeed: (en) => this.freeFlight.setAutoAltitudeSpeed(en),
        onTeleport: (lat, lon, alt, moveChar) =>
          this.teleportDeveloper(lat, lon, alt, moveChar),
        onSetPointA: () => this.measurer.setPointA(this.getCurrentPointOnSurface()),
        onSetPointB: () => this.measurer.setPointB(this.getCurrentPointOnSurface()),
        onClearMeasure: () => this.measurer.resetMeasurement(),
        onToggleWireframe: (en) => this.terrain.setWireframe(en),
        onToggleLodHeat: (en) => this.terrain.setLodHeatMode(en),
        onToggleCollisionOverlay: (en) =>
          this.localEnv.setInfraDebugOptions({collisionOverlay: en}),
        onToggleTopologyOverlay: (en) =>
          this.localEnv.setInfraDebugOptions({topologyOverlay: en}),
        onToggleRoadWireframe: (en) =>
          this.localEnv.setInfraDebugOptions({roadWireframe: en}),
        onToggleWaterwayOverlay: (en) =>
          this.localEnv.setInfraDebugOptions({waterwayOverlay: en}),
        onRunVerification: () =>
          runPlanetVerificationSuite(
            this.pipeline,
            this.origin,
            this.collectDiagnostics(),
            this.terrain.getEarthTextureDimensions(),
            this.localEnv.getCollisionSystem(),
            this.freeFlight.isActive()||this.truck.isDriving() ? null : this.character.getLastSurfaceSample(),
            this.freeFlight.isActive()||this.truck.isDriving() ? null : this.localEnv.probeVisibleSupport(this.character.geodetic, this.origin),
          ),
        onFlushRamCache: () => {
          const flushed = narcoWorldRepo.flushLayer3RamCache();
          this.localEnv.flushChunkGpuCache();
          return flushed;
        },
        onRequestLiveRefresh: () => this.pushLiveHudSnapshot(),
        onStatusToast: (msg) => this.hud?.showToast(msg),
      },
      {
        onClose: () => this.closeFullMap(),
        onTeleportCamera: (lat, lon, alt) => this.teleportDeveloper(lat, lon, alt, false),
        onSpawnCharacter: (lat, lon) => this.teleportDeveloper(lat, lon, 0, true),
      },
    );
    this.hud.setMode('title');
  }

  onXRSessionStarted(): void {
    if (this.appMode === 'title') {
      this.enterPlayableWorld(
        DEFAULT_SPAWN_BELIZE.latDeg,
        DEFAULT_SPAWN_BELIZE.lonDeg,
      );
    }
    this.xrBridge.onSessionStarted();
  }

  onXRSessionEnded(): void {
    this.xrBridge.onSessionEnded();
  }

  private bindGlobalShortcuts(canvas: HTMLCanvasElement): () => void {
    const isTyping = (target: EventTarget | null): boolean =>
      target instanceof HTMLElement &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT');

    const onKeyDown = (e: KeyboardEvent): void => {
      if (this.appMode === 'title') {
        if ((e.code === 'Enter' || e.code === 'Space') && !isTyping(e.target)) {
          e.preventDefault();
          this.hud?.triggerStartFromInputs();
        }
        return;
      }
      // Vehicle ownership and interaction are exclusive with player/free-flight input.
      if(!e.repeat&&!isTyping(e.target)&&this.appMode==='playing'&&!this.freeFlight.isActive()&&!this.hud?.fullMap.isOpen()&&!this.hud?.devDrawer.isOpen()){
        // Physical door input is ordinary player-only, never vehicle or developer flight.
        // Q belongs to the playable character, never the F2 camera or truck.
        if(e.code==='KeyQ'&&!this.truck.isDriving()){
          e.preventDefault();const flying=this.character.togglePlayerFlight();
          this.hud?.showToast(flying?'Character flight ON — Space up, Ctrl/C down, Shift boost. Q to land.':'Character flight OFF — gravity restored.');return;
        }
        if(e.code==='KeyE'&&!this.truck.isDriving()){
          e.preventDefault();this.hud?.showToast(this.localEnv.interactDoor(this.character.geodetic));return;
        }
        if(e.code==='KeyT'){
          e.preventDefault();
          // While occupied, require a stationary safe exit before replacing.
          // Respawn is an explicit developer action, not a physics teleport.
          if(this.truck.isDriving()){
            const exit=this.truck.exit();if(!exit){this.hud?.showToast('Stop the truck and find a safe exit before respawning.');return;}
            this.character.spawnAt(exit.latDeg,exit.lonDeg,exit.altMeters);this.character.setEnabled(true);this.character.rig.visible=this.character.getPerspective()==='third-person';
          }
          this.hud?.showToast(this.truck.spawn(this.character.geodetic));return;
        }
        if(e.code==='KeyG'){
          e.preventDefault();
          if(this.character.isPlayerFlying()&&!this.truck.isDriving()){this.hud?.showToast('Switch off character flight and land before entering a truck.');return;}
          if(this.truck.isDriving()){
            const exit=this.truck.exit();
            if(!exit){this.hud?.showToast('Stop the truck and find a clear exit beside the cab.');return;}
            this.character.spawnAt(exit.latDeg,exit.lonDeg,exit.altMeters);this.character.setEnabled(true);this.character.rig.visible=this.character.getPerspective()==='third-person';
            this.hud?.showToast('Exited dump truck.');
          }else if(this.truck.enter(this.character.geodetic)){
            this.character.setEnabled(false);this.character.rig.visible=false;this.hud?.showToast('Driving dump truck. Space brake; G exit when stopped.');
          }else this.hud?.showToast('Approach the spawned truck cab to enter.');
          return;
        }
        if(this.truck.isDriving()&&e.code==='KeyL'){e.preventDefault();this.hud?.showToast(this.truck.toggleLoad());return;}
        if(this.truck.isDriving()&&e.code==='KeyV'){e.preventDefault();this.truck.toggleCamera();return;}
      }
      if (e.code === 'KeyM' && !isTyping(e.target) && this.appMode === 'playing') {
        e.preventDefault();
        this.toggleFullMap();
        return;
      }
      if (e.code === 'F2') {
        e.preventDefault();
        if (this.hud?.fullMap.isOpen()) this.closeFullMap();
        this.toggleDevDrawer();
        return;
      }
      if (e.code === 'KeyH' && !isTyping(e.target) && this.appMode === 'playing' && !this.hud?.fullMap.isOpen()) {
        this.hud?.toggleDockCollapse();
        return;
      }
      if (e.code === 'KeyI' && !isTyping(e.target) && this.appMode === 'playing' && !this.hud?.fullMap.isOpen()) {
        this.hud?.toggleLocationInfo();
        return;
      }
      if (e.code === 'Escape') {
        if (this.hud?.fullMap.isOpen()) {
          this.closeFullMap();
        } else if (this.hud?.devDrawer.isOpen()) {
          this.closeDevDrawer();
        } else if (this.appMode === 'playing') {
          this.setAppMode('paused');
        } else if (this.appMode === 'paused') {
          this.setAppMode('playing');
        }
      }
    };

    const onDoubleClick = (): void => {
      if (
        this.appMode === 'playing' &&
        !this.hud?.devDrawer.isOpen() &&
        !this.hud?.fullMap.isOpen() &&
        document.pointerLockElement !== canvas
      ) {
        void canvas.requestPointerLock?.();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('dblclick', onDoubleClick);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      canvas.removeEventListener('dblclick', onDoubleClick);
    };
  }

  private readonly spawnPreparation=new SpawnPreparation();

  private prepareSpawn(lat:number,lon:number):Promise<boolean>{
    return this.spawnPreparation.prepare({
      ids:narcoWorldRepo.getNeighborhoodChunkIds(lat,lon,1),
      reserve:ids=>narcoWorldRepo.reserveSpawnChunks(ids),
      load:async id=>Boolean(await narcoWorldRepo.ensureChunkLoaded(id)),
      construct:()=>this.localEnv.prepareSpawnInfrastructure(lat,lon,this.origin),
      notify:(message,duration)=>this.hud?.showToast(message,duration),
    });
  }

  private spawnCharacter(lat: number, lon: number): number {
    const terrain = this.pipeline.sampleElevation(lat, lon);
    const collision = this.localEnv.getCollisionSystem();
    const surface = collision.querySpawnSurface(lat, lon, terrain);
    const clear = !collision.isPointInsideBuilding(lat, lon, surface.elevM, 0.55);
    this.characterClock.resetPending();
    this.character.spawnAt(lat, lon, surface.hasCollider && clear ? surface.elevM : undefined);
    return geodesicDistanceMeters({latDeg: lat, lonDeg: lon}, this.character.geodetic);
  }

  private async enterPlayableWorld(latDeg: number, lonDeg: number): Promise<void> {
    if(this.truck.isDriving()){this.hud?.showToast('Exit dump truck before teleporting.');return;}
    this.audio.start();
    if (!(await this.prepareSpawn(latDeg, lonDeg))) return;
    this.freeFlight.setActive(false);
    const deviation = this.spawnCharacter(latDeg, lonDeg);
    this.origin.setOrigin(this.character.positionEcef);
    this.setAppMode('playing');
    this.hud?.devDrawer.setOpen(false);
    this.hud?.setDevActiveIndicator(false);
    this.hud?.devDrawer.syncFreeFlightState(false, this.freeFlight.getBaseSpeed());
    this.hud?.setPerspectiveLabel(this.character.getPerspective());

    const camera = xb.core.camera as THREE.PerspectiveCamera;
    this.pipeline.prefetchElevation(latDeg, lonDeg, true);
    this.localEnv.invalidate();
    this.character.update(0.016, this.origin, camera, true);
    this.localEnv.update(this.character.geodetic, this.origin, this.character.geodetic.altMeters);
    const cutout = this.localEnv.getCutoutState();
    this.terrain.syncRenderState(
      this.atmosphere.sunDirection,
      this.elapsedSec,
      this.character.geodetic.altMeters,
      cutout.center,
      cutout.radius,
    );
    this.terrain.prewarmAround(this.character.positionEcef, camera, this.origin);
    this.lastLocationCtx = this.buildLiveLocationContext(
      this.character.geodetic.latDeg,
      this.character.geodetic.lonDeg,
      0,
    );
    this.hud?.updateMinimap(
      this.character.geodetic,
      this.character.getTelemetry().headingDeg,
      false,
      this.lastLocationCtx,
      true,
    );
    const placeLabel = this.lastLocationCtx.activeStreet
      ? `${this.lastLocationCtx.activeStreet}, ${this.lastLocationCtx.settlement?.name ?? 'Earth'}`
      : `${this.character.geodetic.latDeg.toFixed(6)}°, ${this.character.geodetic.lonDeg.toFixed(6)}°`;
    this.hud?.showToast(
      deviation > 0.5 ? `Exact target unavailable; safe fallback ${deviation.toFixed(1)} m away at ${placeLabel}.` : `Spawned on ${placeLabel} — Drag or double-click canvas to look.`,
    );
  }

  private returnToTitle(): void {
    this.truck.clear();this.character.rig.visible=this.character.getPerspective()==='third-person';
    this.spawnPreparation.cancel();
    if (document.pointerLockElement) document.exitPointerLock();
    this.freeFlight.setActive(false);
    this.hud?.devDrawer.setOpen(false);
    this.setAppMode('title');
  }

  private setAppMode(mode: AppMode): void {
    this.appMode = mode;
    this.hud?.setMode(mode);
    const playing = mode === 'playing';
    this.character.setEnabled(playing && !this.freeFlight.isActive()&&!this.truck.isDriving());
    if (!playing && document.pointerLockElement) document.exitPointerLock();
  }

  private async resetToBelizeSpawn(): Promise<void> {
    if(this.truck.isDriving()){this.hud?.showToast('Exit dump truck before resetting position.');return;}
    const {latDeg, lonDeg} = DEFAULT_SPAWN_BELIZE;
    if (!(await this.prepareSpawn(latDeg, lonDeg))) return;
    this.freeFlight.setActive(false);
    const deviation = this.spawnCharacter(latDeg, lonDeg);
    this.origin.setOrigin(this.character.positionEcef);
    this.localEnv.invalidate();
    this.hud?.invalidateMinimap();
    this.character.setEnabled(this.appMode === 'playing');
    this.hud?.devDrawer.syncFreeFlightState(false, this.freeFlight.getBaseSpeed());
    this.hud?.showToast(deviation > 0.5 ? `Belize spawn fallback ${deviation.toFixed(1)} m from requested point.` : 'Returned to Belize City Waterfront (Regent St).');
  }

  private toggleFullMap(): void {
    if (!this.hud) return;
    if (this.hud.fullMap.isOpen()) {
      this.closeFullMap();
      return;
    }
    if (document.pointerLockElement) document.exitPointerLock();
    const inFreeFlight = this.freeFlight.isActive();
    const coord = inFreeFlight ? this.activeCamGeo : this.truck.telemetry(this.character.getTelemetry()).geodetic;
    const heading = inFreeFlight
      ? this.freeFlight.getHeadingDeg()
      : this.truck.telemetry(this.character.getTelemetry()).headingDeg;
    this.character.setEnabled(false);
    this.hud.fullMap.openMap(coord, heading);
    this.hud.setFullMapIndicator(true);
  }

  private closeFullMap(): void {
    if (!this.hud) return;
    this.hud.fullMap.closeMap();
    this.hud.setFullMapIndicator(false);
    this.character.setEnabled(this.appMode === 'playing' && !this.freeFlight.isActive()&&!this.truck.isDriving());
  }

  private toggleDevDrawer(): void {
    if (!this.hud) return;
    const nextOpen = !this.hud.devDrawer.isOpen();
    this.hud.devDrawer.setOpen(nextOpen);
    this.hud.setDevActiveIndicator(nextOpen || this.freeFlight.isActive());
    if (nextOpen) {
      if (document.pointerLockElement) document.exitPointerLock();
      this.pushLiveHudSnapshot();
    }
  }

  private closeDevDrawer(): void {
    this.hud?.devDrawer.setOpen(false);
    this.hud?.setDevActiveIndicator(this.freeFlight.isActive());
  }

  private setFreeFlightMode(enabled: boolean): void {
    this.spawnPreparation.cancel();
    if(this.truck.isDriving()){this.hud?.showToast('Exit dump truck before free-flight.');this.hud?.devDrawer.syncFreeFlightState(false,this.freeFlight.getBaseSpeed());return;}
    if (enabled) {
      const p = this.character.geodetic;
      this.freeFlight.teleportTo(p.latDeg, p.lonDeg, p.altMeters + 45, -24);
      this.freeFlight.setActive(true);
      this.character.setEnabled(false);
      this.hud?.showToast(
        'Developer Free-Flight active — WASD + Q/E to fly, Scroll for speed.',
      );
    } else {
      this.freeFlight.setActive(false);
      this.character.setEnabled(this.appMode === 'playing');
      this.origin.setOrigin(this.character.positionEcef);
      this.hud?.showToast('Returned to playable 1.8m character.');
    }
    this.hud?.setDevActiveIndicator(enabled || Boolean(this.hud?.devDrawer.isOpen()));
    this.hud?.devDrawer.syncFreeFlightState(enabled, this.freeFlight.getBaseSpeed());
  }

  private async teleportDeveloper(
    latDeg: number,
    lonDeg: number,
    altMeters: number,
    moveCharacter: boolean,
  ): Promise<void> {
    if(this.truck.isDriving()){this.hud?.showToast('Exit dump truck before teleporting.');return;}
    const camera = xb.core.camera as THREE.PerspectiveCamera;
    this.pipeline.prefetchElevation(latDeg, lonDeg, true);
    let deviation = 0;
    if (moveCharacter) {
      if (!(await this.prepareSpawn(latDeg, lonDeg))) return;
      this.freeFlight.setActive(false);
      deviation = this.spawnCharacter(latDeg, lonDeg);
      this.origin.setOrigin(this.character.positionEcef);
      this.character.setEnabled(this.appMode === 'playing');
      this.character.update(0.016, this.origin, camera, true);
      this.localEnv.invalidate();
      this.localEnv.update(this.character.geodetic, this.origin, this.character.geodetic.altMeters);
      const cutout = this.localEnv.getCutoutState();
      this.terrain.syncRenderState(
        this.atmosphere.sunDirection,
        this.elapsedSec,
        this.character.geodetic.altMeters,
        cutout.center,
        cutout.radius,
      );
      this.terrain.prewarmAround(this.character.positionEcef, camera, this.origin);
    } else {
      this.spawnPreparation.cancel();
      this.freeFlight.setActive(true);
      this.character.setEnabled(false);
      const ground = this.pipeline.sampleElevation(latDeg, lonDeg);
      const safeAlt = altMeters < ground + 25 ? ground + 45 : altMeters;
      this.freeFlight.teleportTo(latDeg, lonDeg, safeAlt);
      this.origin.setOrigin(this.freeFlight.positionEcef);
      this.freeFlight.update(0.016, this.origin, camera, (lat, lon) =>
        this.pipeline.sampleElevation(lat, lon),
      );
      this.localEnv.invalidate();
      this.localEnv.update(this.freeFlight.geodetic, this.origin, safeAlt);
      const cutout = this.localEnv.getCutoutState();
      this.terrain.syncRenderState(
        this.atmosphere.sunDirection,
        this.elapsedSec,
        safeAlt,
        cutout.center,
        cutout.radius,
      );
      this.terrain.prewarmAround(this.freeFlight.positionEcef, camera, this.origin);
    }
    this.hud?.invalidateMinimap();
    this.hud?.devDrawer.syncFreeFlightState(
      this.freeFlight.isActive(),
      this.freeFlight.getBaseSpeed(),
    );
    this.hud?.setDevActiveIndicator(true);
    const actual = moveCharacter ? this.character.geodetic : this.freeFlight.geodetic;
    this.hud?.showToast(`${deviation > 0.5 ? 'Safe fallback ' + deviation.toFixed(1) + ' m away: ' : 'Teleported to '}${actual.latDeg.toFixed(6)}°, ${actual.lonDeg.toFixed(6)}°`);
  }

  private getCurrentPointOnSurface(): GeodeticCoord {
    const src = this.freeFlight.isActive()
      ? this.freeFlight.geodetic
      : this.truck.telemetry(this.character.getTelemetry()).geodetic;
    const elev = this.pipeline.sampleElevation(src.latDeg, src.lonDeg);
    return {latDeg: src.latDeg, lonDeg: src.lonDeg, altMeters: Math.max(0, elev)};
  }

  private updateAdaptiveCameraNear(
    camera: THREE.PerspectiveCamera,
    altMeters: number,
  ): void {
    const safeAlt = Math.max(0, altMeters);
    const desiredNear =
      safeAlt < 40
        ? 0.22
        : safeAlt < 300
          ? 0.22 + ((safeAlt - 40) / 260) * 1.4
          : safeAlt < 5_000
            ? 1.62 + ((safeAlt - 300) / 4_700) * 18.0
            : safeAlt < 80_000
              ? 19.6 + ((safeAlt - 5_000) / 75_000) * 380.0
              : Math.min(8_000, 400 + (safeAlt - 80_000) * 0.004);

    if (Math.abs(desiredNear - this.lastCamNear) / Math.max(0.1, this.lastCamNear) > 0.08) {
      this.lastCamNear = desiredNear;
      camera.near = desiredNear;
      camera.updateProjectionMatrix();
    }
  }

  private updateTitleCamera(camera: THREE.PerspectiveCamera): void {
    const orbitAngle = this.elapsedSec * 0.035;
    const lat = 17.5 + Math.sin(orbitAngle) * 7.5;
    const lon = -84.0 + Math.cos(orbitAngle) * 14.0;
    const alt = 3_150_000;

    geodeticToEcef(lat, lon, alt, this.activeCamEcef);
    this.activeCamGeo.latDeg = lat;
    this.activeCamGeo.lonDeg = lon;
    this.activeCamGeo.altMeters = alt;
    this.origin.updateFromFocus(this.activeCamEcef);

    this.origin.ecefToLocal(this.activeCamEcef, camera.position);
    setEnuQuaternion(lat, lon, this.titleQuat);
    this.titleLookEuler.set(-Math.PI * 0.44, -0.35 + orbitAngle * 0.25, 0, 'YXZ');
    this.titleLookQuat.setFromEuler(this.titleLookEuler);
    camera.quaternion.copy(this.titleQuat).multiply(this.titleLookQuat);

    this.atmosphere.setUtcHours(15.8 + Math.sin(this.elapsedSec * 0.05) * 0.6);
  }

  update(): void {
    const rawDt = xb.getDeltaTime();
    // Observe uncapped frame time separately from simulation time.
    if(Number.isFinite(rawDt)&&rawDt>0){this.lastFrameMs=rawDt*1000;this.maxFrameMs=Math.max(this.maxFrameMs,this.lastFrameMs);}
    const dt = Number.isFinite(rawDt) ? Math.min(Math.max(rawDt, 0), 0.25) : 0;
    this.elapsedSec += dt;
    if (rawDt > 0) {
      this.smoothedFps = THREE.MathUtils.lerp(
        this.smoothedFps,
        Math.min(120, 1 / rawDt),
        0.08,
      );
    }

    const camera = xb.core.camera as THREE.PerspectiveCamera;
    const scene = xb.core.scene;

    if (this.appMode === 'title') {
      this.characterClock.resetPending();
      this.updateTitleCamera(camera);
    } else if (this.freeFlight.isActive()) {
      this.characterClock.resetPending();
      if (!this.hud?.fullMap.isOpen()) {
        this.freeFlight.update(dt, this.origin, camera, (lat, lon) =>
          this.pipeline.sampleElevation(lat, lon),
        );
      }
      this.origin.updateFromFocus(this.freeFlight.positionEcef);
      this.origin.ecefToLocal(this.freeFlight.positionEcef, camera.position);
      Object.assign(this.activeCamEcef, this.freeFlight.positionEcef);
      Object.assign(this.activeCamGeo, this.freeFlight.geodetic);
      this.origin.ecefToLocal(this.character.positionEcef, this.character.rig.position);
    } else if(this.truck.isDriving()){
      // Vehicle owns fixed-step movement and camera while occupied; parked player
      // does not run a second physics integration or recenter the world.
      this.characterClock.resetPending();
      this.truck.update(rawDt,this.appMode==='playing'&&!this.hud?.fullMap.isOpen()&&!this.hud?.devDrawer.isOpen(),this.origin,camera);
      this.origin.localToEcef(camera.position,this.activeCamEcef);
      ecefToGeodetic(this.activeCamEcef.x,this.activeCamEcef.y,this.activeCamEcef.z,this.activeCamGeo);
    } else {
      const controlCam = !this.xrBridge.isSessionActive();
      const prevOx = this.origin.originEcef.x;
      const prevOy = this.origin.originEcef.y;
      const prevOz = this.origin.originEcef.z;

      // Fixed physics steps consume the held input; camera updates once per frame.
      const steps = this.appMode === 'playing' && !this.hud?.fullMap.isOpen() ? this.characterClock.advance(rawDt) : 0;
      if (this.appMode !== 'playing' || this.hud?.fullMap.isOpen()) this.characterClock.resetPending();
      for (let step = 0; step < steps; step++) {
        this.character.update(this.characterClock.stepSeconds, this.origin, camera, false);
      }
      if (controlCam) this.character.updateCamera(dt, this.origin, camera);

      if (this.origin.updateFromFocus(this.character.positionEcef)) {
        // Shift camera & rig immediately by the exact inverse origin delta -> ZERO 1-frame snap!
        const dx = prevOx - this.origin.originEcef.x;
        const dy = prevOy - this.origin.originEcef.y;
        const dz = prevOz - this.origin.originEcef.z;
        this.character.shiftLocalCamera(dx, dy, dz);
        if (controlCam) {
          camera.position.x += dx;
          camera.position.y += dy;
          camera.position.z += dz;
        }
      }
      this.origin.ecefToLocal(this.character.positionEcef, this.character.rig.position);
      if (controlCam) {
        this.origin.localToEcef(camera.position, this.activeCamEcef);
        ecefToGeodetic(
          this.activeCamEcef.x,
          this.activeCamEcef.y,
          this.activeCamEcef.z,
          this.activeCamGeo,
        );
      } else {
        Object.assign(this.activeCamEcef, this.character.positionEcef);
        Object.assign(this.activeCamGeo, this.character.geodetic);
      }
    }

    this.updateAdaptiveCameraNear(camera, this.activeCamGeo.altMeters);

    getGeodeticNormal(this.activeCamGeo.latDeg, this.activeCamGeo.lonDeg, this.tempNormal);
    this.atmosphere.update(
      dt,
      this.elapsedSec,
      this.activeCamEcef,
      this.tempNormal,
      this.origin,
      this.activeCamGeo.altMeters,
      scene,
      camera.position,
    );

    // Update LocalEnvironment BEFORE TerrainQuadtree so the circular micro-terrain
    // cutout is 100% synchronized in the same frame (zero surface overlap or seam lag)
    const envFocusGeo = this.freeFlight.isActive()
      ? this.activeCamGeo
      : this.truck.telemetry(this.character.getTelemetry()).geodetic;
    this.localEnv.update(envFocusGeo, this.origin, this.activeCamGeo.altMeters,this.appMode==='playing');

    this.truck.sync(this.origin,this.appMode!=='title'&&this.activeCamGeo.altMeters<4500);
    this.truck.showHud(this.appMode==='playing'&&!this.freeFlight.isActive()&&!this.hud?.fullMap.isOpen()&&!this.hud?.devDrawer.isOpen());
    const cutout = this.localEnv.getCutoutState();
    const urbanWater=inBelizeCityTerrainRegion(this.activeCamGeo.latDeg,this.activeCamGeo.lonDeg);
    this.terrain.syncRenderState(
      this.atmosphere.sunDirection,
      this.elapsedSec,
      this.activeCamGeo.altMeters,
      cutout.center,
      cutout.radius,
      urbanWater,
    );
    this.terrain.updateStreaming(this.activeCamEcef, camera, this.origin);

    this.ocean.update(
      this.elapsedSec,
      this.activeCamGeo,
      this.origin,
      this.atmosphere.sunDirection,
      this.activeCamGeo.altMeters,
      this.atmosphere.horizonColor,
      this.atmosphere.zenithColor,
      this.atmosphere.getFogDensity(),
      urbanWater?cutout:undefined,
    );
    this.measurer.update(this.origin, this.activeCamEcef);

    const telemetry = this.truck.telemetry(this.character.getTelemetry());
    const activeSpeed = this.freeFlight.isActive()
      ? this.freeFlight.getActualSpeed() * 0.25
      : telemetry.speedMetersPerSec;
    this.audio.update(
      this.elapsedSec,
      this.activeCamGeo.altMeters,
      activeSpeed,
      this.activeCamGeo.altMeters < 0,
    );

    const inFreeFlight = this.freeFlight.isActive();
    const mapCoord = inFreeFlight ? this.activeCamGeo : telemetry.geodetic;

    const demRev = this.pipeline.getElevationRevision();
    const chunkRev = this.localEnv.getChunkRevision();
    if (demRev !== this.lastDemRevision || chunkRev !== this.lastChunkRevision) {
      this.lastDemRevision = demRev;
      this.lastChunkRevision = chunkRev;
      this.hud?.invalidateMinimap();
      if (this.appMode === 'playing' && !inFreeFlight&&!this.truck.isDriving()) {
        this.character.regroundIfSettling();
      }
    }

    this.hudUpdateAccum += dt;
    const shouldRefreshContext = this.hudUpdateAccum >= 0.08 || !this.lastLocationCtx;
    if (shouldRefreshContext) {
      const aglMeters = inFreeFlight
        ? Math.max(
            0,
            this.activeCamGeo.altMeters -
              Math.max(0, this.pipeline.sampleElevation(mapCoord.latDeg, mapCoord.lonDeg)),
          )
        : telemetry.altitudeAglMeters;
      this.lastLocationCtx = this.buildLiveLocationContext(
        mapCoord.latDeg,
        mapCoord.lonDeg,
        aglMeters,
      );
    }

    if (this.appMode === 'playing' && this.lastLocationCtx) {
      const mapHeading = inFreeFlight
        ? this.freeFlight.getHeadingDeg()
        : telemetry.headingDeg;
      if (this.hud?.fullMap.isOpen()) {
        this.hud.fullMap.syncPlayer(mapCoord, mapHeading);
      } else {
        this.hud?.updateMinimap(
          mapCoord,
          mapHeading,
          inFreeFlight,
          this.lastLocationCtx,
        );
      }
    }

    if (this.hudUpdateAccum >= 0.08 && this.lastLocationCtx) {
      this.hudUpdateAccum = 0;
      this.pushLiveHudSnapshot();
      this.xrBridge.updateSpatialTelemetry(this.activeCamGeo);
    }
  }

  private pushLiveHudSnapshot(): void {
    if (!this.hud) return;
    const telemetry = this.truck.telemetry(this.character.getTelemetry());
    const inFreeFlight = this.freeFlight.isActive();
    const mapCoord = inFreeFlight ? this.activeCamGeo : telemetry.geodetic;
    if (!this.lastLocationCtx) {
      const aglMeters = inFreeFlight
        ? Math.max(
            0,
            this.activeCamGeo.altMeters -
              Math.max(0, this.pipeline.sampleElevation(mapCoord.latDeg, mapCoord.lonDeg)),
          )
        : telemetry.altitudeAglMeters;
      this.lastLocationCtx = this.buildLiveLocationContext(
        mapCoord.latDeg,
        mapCoord.lonDeg,
        aglMeters,
      );
    }

    const diag = this.collectDiagnostics();
    let activeTelemetry: PlayerTelemetry = telemetry;
    if (inFreeFlight) {
      const surfaceSample = this.pipeline.sampleTerrain(
        this.activeCamGeo.latDeg,
        this.activeCamGeo.lonDeg,
        true,
      );
      activeTelemetry = {
        geodetic: {...this.activeCamGeo},
        terrainElevationMeters: surfaceSample.elevationMeters,
        altitudeAglMeters: Math.max(
          0,
          this.activeCamGeo.altMeters - surfaceSample.elevationMeters,
        ),
        speedMetersPerSec: this.freeFlight.getActualSpeed(),
        locomotion: telemetry.locomotion,
        perspective: telemetry.perspective,
        biome: surfaceSample.biome,
        headingDeg: this.freeFlight.getHeadingDeg(),
        isSubmerged: this.activeCamGeo.altMeters < 0,
        provenance: surfaceSample.provenance,
      };
    }
    const devOpen = Boolean(this.hud.devDrawer.isOpen());
    const nearestBuilding = devOpen
      ? this.localEnv.inspectNearestBuilding(mapCoord.latDeg, mapCoord.lonDeg)
      : null;
    // The detached camera is not standing on the parked player's support.
    const surfaceSample = devOpen&&!inFreeFlight&&!this.truck.isDriving() ? this.character.getLastSurfaceSample() : null;
    const collisionStats = devOpen ? this.localEnv.getCollisionStats() : null;
    this.hud.updateHud(
      mapCoord,
      activeTelemetry,
      inFreeFlight,
      this.atmosphere.getUtcHours(),
      diag,
      this.lastLocationCtx,
      nearestBuilding,
      surfaceSample,
      collisionStats,
    );
  }

  private buildLiveLocationContext(
    latDeg: number,
    lonDeg: number,
    aglMeters: number,
  ): LocationContext {
    const base = resolveLocationContext(
      latDeg,
      lonDeg,
      this.localEnv.getActiveSettlement(),
      this.localEnv.getActiveStreets(),
      this.localEnv.getActiveLandmarks(),
      aglMeters,
    );
    const persistentMatch = this.localEnv.queryPersistentStreet(latDeg, lonDeg);
    if (!persistentMatch) {
      const hasDem = this.pipeline.getPersistentDemGridCount() > 0;
      if (!hasDem) return base;
      return {
        ...base,
        provenanceLabel: '10-99 Layer 2 Binary DEM + WGS84 Gazetteer',
      };
    }

    const isHighwayClass =
      persistentMatch.highway === 'motorway' ||
      persistentMatch.highway === 'trunk' ||
      persistentMatch.highway === 'primary';
    return {
      ...base,
      activeStreet: persistentMatch.bridge
        ? `${persistentMatch.name} (Bridge)`
        : persistentMatch.name,
      activeHighway: isHighwayClass ? persistentMatch.name : base.activeHighway,
      provenanceLabel: '10-99 Layer 2 Persistent World (1:1 WGS84 · 0 Ext Calls)',
    };
  }

  private collectDiagnostics(): StreamingDiagnostics {
    const stats = this.terrain.getStats();
    const perf = performance as Performance & {memory?: {usedJSHeapSize: number}};
    return {
      activeTiles: stats.activeTiles,
      cachedTiles: stats.cachedTiles,
      queuedBuilds: stats.queuedBuilds,
      maxLodLevel: stats.maxLodLevel,
      visibleTriangles: stats.visibleTriangles,
      terrainBuildMs:stats.terrainBuildMs,
      terrainBuildCount:stats.terrainBuildCount,
      terrainCoverageFailures:stats.terrainCoverageFailures,
      nativeTerrainReview:this.localEnv.getNativeTerrainReviewStatus(),
      frameMs:this.lastFrameMs,
      maxFrameMs:this.maxFrameMs,
      flightDistanceM:this.freeFlight.isActive()?this.freeFlight.getTravelledMeters():undefined,
      fps: this.smoothedFps,
      simulationSeconds: this.characterClock.simulatedSeconds,
      droppedSimulationSeconds: this.characterClock.droppedSeconds,
      memoryMb: perf.memory ? perf.memory.usedJSHeapSize / (1024 * 1024) : null,
      originShifts: this.origin.getShiftCount(),
      offlineModeOnly: runtimeNetworkGuard.getStats().blockExternalGeoHosts && runtimeNetworkGuard.getStats().installed,
      activeSettlementName: this.lastLocationCtx?.settlement?.name ?? null,
      americasAtlasCount: AMERICAS_ATLAS.length,
    };
  }

  dispose(): void {
    this.spawnPreparation.cancel();
    this.cleanupInputFns.forEach((fn) => fn());
    this.cleanupInputFns = [];
    this.hud?.dispose();
    this.terrain.dispose();
    this.atmosphere.dispose();
    this.ocean.dispose();
    this.localEnv.dispose();
    this.truck.dispose();
    this.character.dispose();
    this.measurer.dispose();
    this.audio.dispose();
  }
}
