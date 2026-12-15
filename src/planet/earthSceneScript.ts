/**
 * src/planet/earthSceneScript.ts — Scene lifecycle and player destinations. Owns live simulation state.
 * Exports EarthSceneScript. Depends on localEnvironment.ts and spawnPreparation.ts.
 * Delegates WGS84 asset staging before ownership transfer. Failed loads retain prior world.
 * XR frame effects are time-dependent. See tests/scene-flight-return.ts.
 * Implemented R211. See tests/architecture-stream.ts, r211-map.md, r211-release-audit.md and CHANGELOG.md.
 */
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
  geodesicDistanceMeters,
  geodeticToEcef,
  } from '../geodesy/wgs84.ts';
// Renderer ENU orientation uses geodesy/enuQuaternion.ts; numerical WGS84 math stays in wgs84.ts.
import {setEnuQuaternion} from '../geodesy/enuQuaternion.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import {
  AppMode,
  EcefVec3,
  GeodeticCoord,
  StreamingDiagnostics,
} from '../types.ts';
import {HudController} from '../ui/hudController.ts';
import {narcoWorldRepo} from '../world/narcoWorldRepo.ts';
import {AtmosphereSystem} from './atmosphereSystem.ts';
import {LocalEnvironment} from './localEnvironment.ts';
import {SpawnPreparation,type SpawnAuthorization} from './spawnPreparation.ts';
import {OceanSystem} from './oceanSystem.ts';
import {TerrainQuadtree} from './terrainQuadtree.ts';
import {XrSessionBridge} from './xrSessionBridge.ts';
import {SceneWorldPresentation} from './sceneWorldPresentation.ts';
import {advanceSceneSimulation} from './sceneSimulation.ts';
import {SceneHudPresentation} from './sceneHudPresentation.ts';
import {SceneDiagnostics} from './sceneDiagnostics.ts';
import {prewarmSceneTerrain} from './sceneTerrainWarmup.ts';
import {bindSceneShortcuts} from './sceneInputBindings.ts';
import {getTerrainSurfacePoint} from './sceneFlightTelemetry.ts';
import {restoreParkedActor} from './sceneFlightReturn.ts';

/**
 * v0.1.17-alpha: E routes physical door interaction to localEnvironment.ts only during
 * ordinary player control; no door state ownership in this orchestrator. Tests building-openings.ts.
 * R102: managed XR session and title entry share a captured target and exclusive form gate.
 * R103: every asynchronous actor relocation claims a one-use destination authorization
 * immediately before the handoff; sceneFlightReturn owns the parked-actor claim.
 * File: src/planet/earthSceneScript.ts; scene lifecycle and mode orchestration.
 * Owns scene coordination, not vehicle physics. SpawnPreparation owns request/lease/deadline;
 * LocalEnvironment prepares only physical neighborhood before final patch build. v0.1.18-alpha. Depends on vehicle/dumpTruckController.ts,
 * vehicle/dumpTruckWorld.ts, existing character and world systems. Vehicle mode is exclusive
 * with player integration and developer flight. Tests: dump-truck.ts and browser smoke.
 * Knowledge: artifacts/dump-truck.md. R94 delegates exclusive simulation, location
 * labels, HUD cadence and frame diagnostics to sceneSimulation.ts, sceneLocationContext.ts,
 * sceneHudPresentation.ts, sceneTerrainWarmup.ts and sceneDiagnostics.ts; tests/scene-simulation-routing.ts. No physics ownership transfer.
 * R93 sceneWorldPresentation.ts owns ordered per-frame hydration/rendering/audio; tests/scene-world-presentation.ts.
 * R95 returns from detached flight only after SpawnPreparation restores actor support;
 * sceneFlightReturn.ts owns the handoff; shared local frame terrain revision and
 * explicit actor demand; tests/local-frame-terrain.ts and scene-flight-return.ts.
 * R93 near-plane policy in sceneCameraNear.ts; camera medium sampled after local hydration.
 * R93 delegates global input routing to sceneInputBindings.ts; tests/scene-input-routing.ts.
 * R93 delegates detached-flight metrics and surface measurement to sceneFlightTelemetry.ts;
 * camera classification shared with AtmosphereSystem, OceanSystem and AmbientAudioEngine.
 * shared terrain-stage policy in world/cameraTerrainMetrics.ts. Test: tests/free-flight-stage.ts.
 * R67 forwards actual playing focus demand to LocalEnvironment native patch review;
 * no live terrain authority transfer. Tests player-terrain-patch-review.ts.
 * R180: binds live canvas pixel height to TerrainQuadtree's screen detail policy;
 * KB r180-terrain-audit.md, tests/terrain-screen-detail.ts. XR viewport unverified.
 * Main XR Blocks Script orchestrating 10-99 — Full-Scale Planet Earth.
 * Connects runtime-independent WGS84 Geodesy, Floating Origin, Cube-Sphere
 * Quadtree Streaming, NARCO Layer 2 Persistent Belize Chunks & Binary DEM,
 * Rayleigh/Mie Atmosphere, 3D Ocean, 1.8 m Playable Character, and Dev Tools.
 * R104: cancel pending destination on RAM/GPU flush or title XR end; recheck
 * occupied vehicle exclusion inside synchronous destination construction claim.
 * R105 forwards generation/control ownership into the physical staging commit.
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
  private readonly worldPresentation:SceneWorldPresentation;
  private readonly freeFlight = new FreeFlightController();
  private readonly measurer = new GeodesicMeasurer();
  private readonly audio = new AmbientAudioEngine();
  private readonly xrBridge = new XrSessionBridge();

  private hud: HudController | null = null;
  private appMode: AppMode = 'title';
  private elapsedSec = 0;
  private readonly characterClock = new FixedStepClock();
  private readonly diagnostics=new SceneDiagnostics();
  private lastDemRevision = -1;
  private lastChunkRevision = -1;

  private readonly activeCamEcef: EcefVec3 = {x: 0, y: 0, z: 0};
  private readonly activeCamGeo: GeodeticCoord = {...DEFAULT_SPAWN_BELIZE};
  private readonly titleQuat = new THREE.Quaternion();
  private readonly titleLookEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly titleLookQuat = new THREE.Quaternion();
  private readonly hudPresentation:SceneHudPresentation;

  private cleanupInputFns: Array<() => void> = [];

  constructor(private readonly isSoftwareGl: boolean) {
    super();
    this.name = 'NarcoPlanetEarthRoot';
    this.terrain = new TerrainQuadtree(this.pipeline, isSoftwareGl);
    this.atmosphere = new AtmosphereSystem(!isSoftwareGl);
    this.localEnv = new LocalEnvironment(this.pipeline, isSoftwareGl);
    this.character = new CharacterController(this.pipeline);
    this.truck=new DumpTruckController(new TruckWorld(this.localEnv.getCollisionSystem(),this.pipeline));
    this.worldPresentation=new SceneWorldPresentation({localEnv:this.localEnv,
      atmosphere:this.atmosphere,terrain:this.terrain,ocean:this.ocean,truck:this.truck,
      measurer:this.measurer,audio:this.audio,origin:this.origin,
      getTelemetry:()=>this.truck.telemetry(this.character.getTelemetry())});
    this.hudPresentation=new SceneHudPresentation({pipeline:this.pipeline,localEnv:this.localEnv,
      character:this.character,truck:this.truck,flight:this.freeFlight,getUtcHours:()=>this.atmosphere.getUtcHours(),
      collectDiagnostics:location=>this.diagnostics.snapshot({terrain:this.terrain,localEnv:this.localEnv,
        freeFlight:this.freeFlight,clock:this.characterClock,origin:this.origin,location}),
      updateSpatialTelemetry:geo=>this.xrBridge.updateSpatialTelemetry(geo)});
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
    // R180: read the live drawing-buffer height for every planetary LOD selection.
    // Canvas pixels already include renderer pixel ratio; no CSS-size approximation.
    this.terrain.setViewportHeightProvider(()=>canvas.height);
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
    // Input ownership is delegated; callbacks read the current mode and HUD.
    this.cleanupInputFns.push(bindSceneShortcuts(canvas,{
      getAppMode:()=>this.appMode,getHud:()=>this.hud,freeFlight:this.freeFlight,
      character:this.character,truck:this.truck,localEnv:this.localEnv,
      closeFullMap:()=>this.closeFullMap(),toggleFullMap:()=>this.toggleFullMap(),
      closeDevDrawer:()=>this.closeDevDrawer(),toggleDevDrawer:()=>this.toggleDevDrawer(),
      setAppMode:mode=>this.setAppMode(mode),
    }));

    this.initHudShell();
    this.xrBridge.buildSpatialCard(this, {
      onBelizeSpawn: () => this.resetToBelizeSpawn(),
      onOrbitView: () => this.teleportDeveloper(17.5, -84.0, 1_850_000, false),
      onToast: (msg) => this.hud?.showToast(msg),
    });

    this.updateTitleCamera(camera);
    this.prewarmTerrain(camera,this.activeCamGeo,this.activeCamEcef,false);
  }

  /** Delegate entry-point terrain preparation to the shared warmup contract. */
  private prewarmTerrain(camera:THREE.PerspectiveCamera,geo:GeodeticCoord,ecef:EcefVec3,includeLocal:boolean):void{
    prewarmSceneTerrain({pipeline:this.pipeline,localEnv:this.localEnv,terrain:this.terrain,origin:this.origin},
      camera,geo,ecef,this.atmosphere.sunDirection,this.elapsedSec,includeLocal,this.appMode!=='title'&&!this.freeFlight.isActive());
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
        onEnterXr: async (lat,lon) => {
          if(await this.xrBridge.requestXrSession(msg=>this.hud?.showToast(msg))&&this.xrBridge.isSessionActive()&&this.appMode==='title')await this.enterPlayableWorld(lat,lon);
        },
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
        onToggleFreeFlight: (en) => {void this.setFreeFlightMode(en);},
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
            this.localEnv.getCollisionSystem(),
            this.freeFlight.isActive()||this.truck.isDriving() ? null : this.character.getLastSurfaceSample(),
            this.freeFlight.isActive()||this.truck.isDriving() ? null : this.localEnv.probeVisibleSupport(this.character.geodetic, this.origin),
          ),
        onFlushRamCache: () => {
          // Invalidate pending destination capabilities before removing their source/support.
          this.spawnPreparation.cancel();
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
        onTravelError: error=>{console.error('Atlas travel failed',error);this.hud?.showToast('Travel failed. Retry or inspect developer diagnostics.');},
      },
    );
    this.hud.setMode('title');
  }

  onXRSessionStarted(session?:XRSession): void {
    this.xrBridge.onSessionStarted();
    // Managed title requests already own their captured coordinates. External SDK
    // starts (e.g. offerSession) use the normal title gate rather than a second spawn.
    if(this.appMode==='title'&&!this.xrBridge.ownsEntrySession(session)){
      if(this.hud)this.hud.triggerStartFromInputs();
      else void this.enterPlayableWorld(DEFAULT_SPAWN_BELIZE.latDeg,DEFAULT_SPAWN_BELIZE.lonDeg);
    }
  }

  onXRSessionEnded(): void {
    this.xrBridge.onSessionEnded();
    // Ending XR while the title still owns entry must retire its destination.
    if(this.appMode==='title')this.spawnPreparation.cancel();
  }

  private readonly spawnPreparation=new SpawnPreparation();

  private prepareSpawn(lat:number,lon:number):Promise<SpawnAuthorization|null>{
    return this.spawnPreparation.prepare({
      ids:narcoWorldRepo.getNeighborhoodChunkIds(lat,lon,1),
      reserve:ids=>narcoWorldRepo.reserveSpawnChunks(ids),
      load:async id=>Boolean(await narcoWorldRepo.ensureChunkLoaded(id)),
      // Prebuild only after verified source hydration at the selected coordinates.
      prepareAssets:()=>this.localEnv.prepareArchitecture(lat,lon),
      construct:canPublish=>this.localEnv.prepareSpawnInfrastructure(lat,lon,this.origin,canPublish),
      canConstruct:()=>!this.truck.isDriving(),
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
    if (!(await this.prepareSpawn(latDeg, lonDeg))?.claim()) return;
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
    this.prewarmTerrain(camera,this.character.geodetic,this.character.positionEcef,true);
    const location=this.hudPresentation.seed(this.character.geodetic,0);
    this.hud?.updateMinimap(
      this.character.geodetic,
      this.character.getTelemetry().headingDeg,
      false,
      location,
      true,
    );
    const placeLabel = location.activeStreet
      ? `${location.activeStreet}, ${location.settlement?.name ?? 'Earth'}`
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
    if (!(await this.prepareSpawn(latDeg, lonDeg))?.claim()) return;
    this.freeFlight.setActive(false);
    const deviation = this.spawnCharacter(latDeg, lonDeg);
    this.origin.setOrigin(this.character.positionEcef);
    this.localEnv.invalidate();
    this.hudPresentation.invalidate();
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
    if(!this.hud.fullMap.closeMap())return;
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

  private async setFreeFlightMode(enabled: boolean): Promise<void> {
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
      // Reuse the generation-safe destination lease before returning control to
      // the parked actor. A failed or superseded load leaves flight active.
      try{
        if(!await restoreParkedActor({flight:this.freeFlight,actor:this.character,origin:this.origin,
          prepare:(lat,lon)=>this.prepareSpawn(lat,lon),restoreProps:()=>this.truck.sync(this.origin,true),
          shouldEnableActor:()=>this.appMode==='playing'&&!this.hud?.fullMap.isOpen()}))return;
      }catch(error){console.error('Player return preparation failed',error);this.hud?.showToast('Player return failed. Inspect developer diagnostics.');return;}
      this.hud?.showToast('Returned to playable 1.8m character.');
    }
    this.hudPresentation.invalidate();
    this.hud?.setDevActiveIndicator(enabled || Boolean(this.hud?.devDrawer.isOpen()));
    this.hud?.devDrawer.syncFreeFlightState(enabled, this.freeFlight.getBaseSpeed());
  }

  private async teleportDeveloper(
    latDeg: number,
    lonDeg: number,
    altMeters: number,
    moveCharacter: boolean,
  ): Promise<boolean> {
    if(this.truck.isDriving()){this.hud?.showToast('Exit dump truck before teleporting.');return false;}
    const camera = xb.core.camera as THREE.PerspectiveCamera;
    this.pipeline.prefetchElevation(latDeg, lonDeg, true);
    let deviation = 0;
    if (moveCharacter) {
      if (!(await this.prepareSpawn(latDeg, lonDeg))?.claim()) return false;
      this.freeFlight.setActive(false);
      deviation = this.spawnCharacter(latDeg, lonDeg);
      this.origin.setOrigin(this.character.positionEcef);
      this.character.setEnabled(this.appMode === 'playing'&&!this.hud?.fullMap.isOpen());
      this.character.update(0.016, this.origin, camera, true);
      this.localEnv.invalidate();
      this.prewarmTerrain(camera,this.character.geodetic,this.character.positionEcef,true);
    } else {
      this.spawnPreparation.cancel();
      this.freeFlight.setActive(true);
      this.character.setEnabled(false);
      const ground = this.pipeline.sampleElevation(latDeg, lonDeg);
      const safeAlt = altMeters < ground + 25 ? ground + 45 : altMeters;
      this.freeFlight.teleportTo(latDeg, lonDeg, safeAlt);
      this.origin.setOrigin(this.freeFlight.positionEcef);
      this.freeFlight.update(0.016, this.origin, camera, (lat, lon) =>
        this.pipeline.samplePhysicalTerrain(lat, lon),
      );
      this.localEnv.invalidate();
      this.prewarmTerrain(camera,this.freeFlight.geodetic,this.freeFlight.positionEcef,true);
    }
    this.hudPresentation.invalidate();
    this.hud?.invalidateMinimap();
    this.hud?.devDrawer.syncFreeFlightState(
      this.freeFlight.isActive(),
      this.freeFlight.getBaseSpeed(),
    );
    this.hud?.setDevActiveIndicator(true);
    const actual = moveCharacter ? this.character.geodetic : this.freeFlight.geodetic;
    this.hud?.showToast(`${deviation > 0.5 ? 'Safe fallback ' + deviation.toFixed(1) + ' m away: ' : 'Teleported to '}${actual.latDeg.toFixed(6)}°, ${actual.lonDeg.toFixed(6)}°`);
    return true;
  }

  private getCurrentPointOnSurface(): GeodeticCoord {
    const src = this.freeFlight.isActive()
      ? this.freeFlight.geodetic
      : this.truck.telemetry(this.character.getTelemetry()).geodetic;
    return getTerrainSurfacePoint(this.pipeline,src);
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
    this.diagnostics.observe(rawDt);
    const dt = Number.isFinite(rawDt) ? Math.min(Math.max(rawDt, 0), 0.25) : 0;
    this.elapsedSec += dt;

    const camera = xb.core.camera as THREE.PerspectiveCamera;
    const scene = xb.core.scene;

    // Exactly one control owner advances per frame; the simulation helper retains
    // the fixed-step and floating-origin behavior independently of presentation.
    advanceSceneSimulation({clock:this.characterClock,origin:this.origin,flight:this.freeFlight,
      truck:this.truck,character:this.character,pipeline:this.pipeline},
      {rawDt,dt,camera,appMode:this.appMode,fullMapOpen:Boolean(this.hud?.fullMap.isOpen()),
        drawerOpen:Boolean(this.hud?.devDrawer.isOpen()),xrActive:this.xrBridge.isSessionActive(),
        cameraEcef:this.activeCamEcef,cameraGeo:this.activeCamGeo,updateTitleCamera:c=>this.updateTitleCamera(c)});

    // Per-frame hydration, atmosphere, terrain/ocean handoff and sound are ordered
    // in a testable presentation module; simulation is delegated separately.
    const {cameraMetrics,telemetry}=this.worldPresentation.update({dt,elapsedSec:this.elapsedSec,
      camera,scene,cameraGeo:this.activeCamGeo,cameraEcef:this.activeCamEcef,appMode:this.appMode,
      inFreeFlight:this.freeFlight.isActive(),flightSpeedMps:this.freeFlight.getActualSpeed(),
      fullMapOpen:Boolean(this.hud?.fullMap.isOpen()),drawerOpen:Boolean(this.hud?.devDrawer.isOpen())});

    const inFreeFlight = this.freeFlight.isActive();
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

    this.hudPresentation.updateFrame(this.hud,this.appMode,dt,this.activeCamGeo,cameraMetrics,telemetry);
  }

  private pushLiveHudSnapshot(): void {
    this.hudPresentation.pushSnapshot(this.hud,this.activeCamGeo);
  }

  private collectDiagnostics(): StreamingDiagnostics {
    return this.diagnostics.snapshot({terrain:this.terrain,localEnv:this.localEnv,
      freeFlight:this.freeFlight,clock:this.characterClock,origin:this.origin,location:this.hudPresentation.getLocation()});
  }

  dispose(): void {
    this.xrBridge.dispose();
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
