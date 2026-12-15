/**
 * File: src/planet/sceneWorldPresentation.ts — ordered per-frame world presentation.
 * L3 orchestration: owns scratch surface normal; not terrain authority, player or vehicle
 * simulation, HUD location state, asset acquisition or resource lifecycle. Uses injected
 * narrow physical/rendering contracts from LocalEnvironment,
 * AtmosphereSystem, TerrainQuadtree, OceanSystem, DumpTruckController, GeodesicMeasurer,
 * AmbientAudioEngine, FloatingOrigin; camera near module and WGS84.
 * Consumer: earthSceneScript.ts. Exports SceneWorldPresentation and frame contract.
 * Degrees, ECEF/legacy positive-up metres, seconds; deterministic for fixed source state.
 * R95: consume the stable physical snapshot returned by LocalEnvironment;
 * explicit actor or camera-only demand. Truck/terrain detail uses AGL.
 * Reconcile one stable terrain revision before publishing the local cutout to terrain/ocean;
 * errors propagate. No global cross-component rollback or GPU/browser acceptance claim.
 * R96: forward the actual local patch geodetic up vector to coarse cutout.
 * R229: sceneWaterHandoff.ts admits the complete mapped ocean frame before
 * terrain publication; artifacts/r229-admission-audit.md.
 * R228: select mapped water from the resident cutout owner, not a detached
 * camera. Same policy as sceneTerrainWarmup.ts via urbanTerrainPolicy.ts.
 * Tests scene-world-presentation.ts; artifacts/r228-handoff-audit.md.
 * Tests: tests/scene-world-presentation.ts, tests/free-flight-stage.ts; knowledge
 * planetary-continuity.md, unified-construction.md, quality-register.md; CHANGELOG R93–R95.
 * R178 physical camera near plane is independent of orbital clearance;
 * only airborne actors above a conservative 18 km clearance release street-level
 * infrastructure demand. Maintain the actor focus and re-admit before descent.
 * Tests scene-world-presentation.ts; artifacts/r178-orbit-audit.md.
 * Status: candidate.
 */
import type {PerspectiveCamera,Scene} from 'three';
import type {AppMode,EcefVec3,GeodeticCoord,PlayerTelemetry} from '../types.ts';
import type {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import type {AmbientAudioEngine} from '../audio/ambientAudio.ts';
import type {DumpTruckController} from '../vehicle/dumpTruckController.ts';
import type {GeodesicMeasurer} from '../dev/geodesicMeasure.ts';
import type {LocalEnvironment} from './localEnvironment.ts';
import type {AtmosphereSystem} from './atmosphereSystem.ts';
import type {TerrainQuadtree} from './terrainQuadtree.ts';
import type {OceanSystem} from './oceanSystem.ts';
import {getGeodeticNormal} from '../geodesy/wgs84.ts';
import {resolveSceneWaterHandoff} from './sceneWaterHandoff.ts';
import {syncCameraNear} from './sceneCameraNear.ts';
interface PresentationDependencies {
  localEnv:Pick<LocalEnvironment,'update'|'getCutoutState'>;
  atmosphere:Pick<AtmosphereSystem,'update'|'sunDirection'|'horizonColor'|'zenithColor'|'getFogDensity'>;
  terrain:Pick<TerrainQuadtree,'syncRenderState'|'updateStreaming'>;
  ocean:Pick<OceanSystem,'update'>;
  truck:Pick<DumpTruckController,'sync'|'showHud'>;
  measurer:Pick<GeodesicMeasurer,'update'>;
  audio:Pick<AmbientAudioEngine,'update'>;
  origin:FloatingOrigin;
  getTelemetry:()=>PlayerTelemetry;
}
export interface ScenePresentationFrame {
  dt:number;elapsedSec:number;camera:PerspectiveCamera;scene:Scene;
  cameraGeo:GeodeticCoord;cameraEcef:EcefVec3;appMode:AppMode;
  inFreeFlight:boolean;flightSpeedMps:number;fullMapOpen:boolean;drawerOpen:boolean;
}
export class SceneWorldPresentation {
  private readonly normal:EcefVec3={x:0,y:0,z:1};
  constructor(private readonly systems:PresentationDependencies){}
  /** Reconcile → stable snapshot → render → audio, keeping cutout and medium aligned. */
  update(frame:ScenePresentationFrame){
    const {localEnv,atmosphere,terrain,ocean,truck,measurer,audio,origin,getTelemetry}=this.systems;
    const {cameraGeo:geo,cameraEcef:ecef,camera,scene,dt,elapsedSec,appMode,inFreeFlight}=frame;
    // The title and detached flight own camera-only demand. Pausing a physical
    // actor does not relinquish its supporting world; the truck telemetry owns
    // focus while driving. No second unbounded resident neighborhood is added.
    const actorCamera=appMode!=='title'&&!inFreeFlight;
    const actor=actorCamera?getTelemetry():null;
    // A street collider cannot support an actor 18 km above the sampled bed.
    // Preserve its horizontal focus, but use normal visual residency at this
    // clearance. Reacquire physical demand far before the low-altitude handoff.
    const highAirborne=actor!==null&&!actor.vehicleMode&&
      (actor.locomotion==='fly'||actor.locomotion==='fall')&&actor.altitudeAglMeters>=18_000;
    const requirePhysicalSupport=actorCamera&&!highAirborne;
    const focus=actor?.geodetic??geo;
    const cameraMetrics=localEnv.update(focus,origin,geo,{reviewPatch:appMode==='playing',requirePhysicalSupport});
    // Near-plane distance is to the metre-scale body, not to the planet below.
    syncCameraNear(camera,cameraMetrics.nearestSurfaceClearanceM,actorCamera);
    getGeodeticNormal(geo.latDeg,geo.lonDeg,this.normal);
    atmosphere.update(dt,elapsedSec,ecef,this.normal,origin,geo.altMeters,scene,cameraMetrics,camera.position);
    // Physical actors must also see the parked vehicle whose barrier they can hit.
    truck.sync(origin,appMode!=='title'&&(requirePhysicalSupport||cameraMetrics.altitudeAglM<4500));
    truck.showHud(appMode==='playing'&&!inFreeFlight&&!frame.fullMapOpen&&!frame.drawerOpen);
    // A single published cutout coordinates local geometry and ocean handoff.
    const cutout=localEnv.getCutoutState(),urbanWater=resolveSceneWaterHandoff(cutout,geo);
    terrain.syncRenderState(atmosphere.sunDirection,elapsedSec,{absoluteAltitudeM:geo.altMeters,altitudeAglM:cameraMetrics.altitudeAglM},cutout.center,cutout.radius,urbanWater,cutout.up);
    terrain.updateStreaming(ecef,camera,origin);
    ocean.update(elapsedSec,geo,origin,atmosphere.sunDirection,geo.altMeters,cameraMetrics.isSubmerged,
      atmosphere.horizonColor,atmosphere.zenithColor,atmosphere.getFogDensity(),urbanWater?cutout:undefined);
    measurer.update(origin,ecef);
    const telemetry=getTelemetry();
    // Preserve existing sound speed scaling; both visual and audio medium share the snapshot.
    audio.update(elapsedSec,geo.altMeters,inFreeFlight?frame.flightSpeedMps*.25:telemetry.speedMetersPerSec,cameraMetrics.isSubmerged);
    return {cameraMetrics,telemetry};
  }
}
