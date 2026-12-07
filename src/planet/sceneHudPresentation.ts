/**
 * File: src/planet/sceneHudPresentation.ts — live map and HUD presentation lifecycle.
 * L3 UI adapter owns location-context cache and snapshot cadence; no player/vehicle
 * simulation, UI DOM lifecycle, persistence, input binding or source acquisition.
 * Depends on ./sceneLocationContext.ts, ./sceneFlightTelemetry.ts,
 * ../types.ts, ../ui/hudController.ts, ../character/characterController.ts,
 * ../dev/freeFlightController.ts, ../vehicle/dumpTruckController.ts,
 * ../geospatial/geospatialPipeline.ts, ./localEnvironment.ts (narrow query contracts).
 * Consumer: earthSceneScript.ts. Exports SceneHudPresentation.
 * WGS84 degrees, metres and seconds. Preserve minimap/full-map routing and 80 ms cadence.
 * Explicit seed/invalidation for spawn/teleport; query errors propagate. R95 automatic
 * HUD telemetry consumes the shared frame metrics; manual snapshots sample current terrain.
 * Tests: tests/scene-hud-presentation.ts. Knowledge gameplay.md, quality-register.md,
 * CHANGELOG R94. Candidate; no browser/owner acceptance claimed.
 */
import type {HudController} from '../ui/hudController.ts';
import type {AppMode,GeodeticCoord,LocationContext,PlayerTelemetry,StreamingDiagnostics} from '../types.ts';
import type {CharacterController} from '../character/characterController.ts';
import type {FreeFlightController} from '../dev/freeFlightController.ts';
import type {DumpTruckController} from '../vehicle/dumpTruckController.ts';
import type {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import type {LocalEnvironment} from './localEnvironment.ts';
import type {CameraTerrainMetrics} from '../world/cameraTerrainMetrics.ts';
import {buildSceneLocationContext} from './sceneLocationContext.ts';
import {buildFlightTelemetry,sampleCameraTerrainMetrics} from './sceneFlightTelemetry.ts';
type SceneHud=Pick<HudController,'fullMap'|'devDrawer'|'updateMinimap'|'updateHud'>;
interface HudSystems {
 pipeline:Pick<GeospatialPipeline,'samplePhysicalTerrain'|'sampleTerrain'|'getPersistentDemGridCount'>;
 localEnv:Pick<LocalEnvironment,'getActiveSettlement'|'getActiveStreets'|'getActiveLandmarks'|'queryPersistentStreet'|'inspectNearestBuilding'|'getCollisionStats'>;
 character:Pick<CharacterController,'getTelemetry'|'getLastSurfaceSample'>;
 truck:Pick<DumpTruckController,'telemetry'|'isDriving'>;
 flight:Pick<FreeFlightController,'isActive'|'getActualSpeed'|'getHeadingDeg'>;
 getUtcHours:()=>number;collectDiagnostics:(location:LocationContext|null)=>StreamingDiagnostics;
 updateSpatialTelemetry:(geo:GeodeticCoord)=>void;
}
export class SceneHudPresentation {
 private lastLocationCtx:LocationContext|null=null;
 private hudUpdateAccum=0;
 constructor(private readonly systems:HudSystems){}
 /** Read current resolved context for developer diagnostics. */
 getLocation():LocationContext|null{return this.lastLocationCtx;}
 /** A teleport must not expose the previous location on the next manual snapshot. */
 invalidate():void{this.lastLocationCtx=null;}
 /** Seed the initial spawn snapshot with the same resolver used on live frames. */
 seed(coord:GeodeticCoord,aglM:number):LocationContext{
  return this.lastLocationCtx=this.resolve(coord.latDeg,coord.lonDeg,aglM);
 }
 private resolve(lat:number,lon:number,aglM:number):LocationContext{
  return buildSceneLocationContext(this.systems.localEnv,this.systems.pipeline,lat,lon,aglM);
 }
 /** Update map ownership and throttle HUD snapshots independently of physics. */
 updateFrame(hud:SceneHud|null,appMode:AppMode,dt:number,cameraGeo:GeodeticCoord,
  cameraMetrics:CameraTerrainMetrics,telemetry:PlayerTelemetry):void{
  const {flight}=this.systems;
  const inFreeFlight=flight.isActive(),mapCoord=inFreeFlight?cameraGeo:telemetry.geodetic;
    this.hudUpdateAccum += dt;
    const shouldRefreshContext = this.hudUpdateAccum >= 0.08 || !this.lastLocationCtx;
    if (shouldRefreshContext) {
      const aglMeters = inFreeFlight
        ? cameraMetrics.altitudeAglM
        : telemetry.altitudeAglMeters;
      this.lastLocationCtx = this.resolve(
        mapCoord.latDeg,
        mapCoord.lonDeg,
        aglMeters,
      );
    }

    if (appMode === 'playing' && this.lastLocationCtx) {
      const mapHeading = inFreeFlight
        ? flight.getHeadingDeg()
        : telemetry.headingDeg;
      if (hud?.fullMap.isOpen()) {
        hud.fullMap.syncPlayer(mapCoord, mapHeading);
      } else {
        hud?.updateMinimap(
          mapCoord,
          mapHeading,
          inFreeFlight,
          this.lastLocationCtx,
        );
      }
    }

    if (this.hudUpdateAccum >= 0.08 && this.lastLocationCtx) {
      this.hudUpdateAccum = 0;
      this.pushSnapshot(hud,cameraGeo,cameraMetrics);
      this.systems.updateSpatialTelemetry(cameraGeo);
    }
 }
 /** Manual developer refresh shares the normal snapshot path. */
 pushSnapshot(hud:SceneHud|null,cameraGeo:GeodeticCoord,frameMetrics?:CameraTerrainMetrics):void{
  const {truck,character,flight,pipeline,localEnv}=this.systems;
    if (!hud) return;
    const telemetry = truck.telemetry(character.getTelemetry());
    const inFreeFlight = flight.isActive();
    const mapCoord = inFreeFlight ? cameraGeo : telemetry.geodetic;
    if (!this.lastLocationCtx) {
      const aglMeters = inFreeFlight
        ? (frameMetrics??sampleCameraTerrainMetrics(pipeline,cameraGeo)).altitudeAglM
        : telemetry.altitudeAglMeters;
      this.lastLocationCtx = this.resolve(
        mapCoord.latDeg,
        mapCoord.lonDeg,
        aglMeters,
      );
    }

    const diag = this.systems.collectDiagnostics(this.lastLocationCtx);
    const activeTelemetry:PlayerTelemetry=inFreeFlight
      ?buildFlightTelemetry(pipeline,cameraGeo,telemetry,
        flight.getActualSpeed(),flight.getHeadingDeg(),frameMetrics)
      :telemetry;
    const devOpen = Boolean(hud.devDrawer.isOpen());
    const nearestBuilding = devOpen
      ? localEnv.inspectNearestBuilding(mapCoord.latDeg, mapCoord.lonDeg)
      : null;
    // The detached camera is not standing on the parked player's support.
    const surfaceSample = devOpen&&!inFreeFlight&&!truck.isDriving() ? character.getLastSurfaceSample() : null;
    const collisionStats = devOpen ? localEnv.getCollisionStats() : null;
    hud.updateHud(
      mapCoord,
      activeTelemetry,
      inFreeFlight,
      this.systems.getUtcHours(),
      diag,
      this.lastLocationCtx,
      nearestBuilding,
      surfaceSample,
      collisionStats,
    );
 }
}
