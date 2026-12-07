/**
 * File: tests/scene-hud-presentation.ts — HUD location cache/ownership and cadence.
 * CPU test of actual SceneHudPresentation and location/flight adapters; mocked UI
 * and scene counters only, no DOM, browser, source mutation or gameplay acceptance.
 * Depends on ../src/planet/{sceneHudPresentation,sceneLocationContext,sceneFlightTelemetry}.ts,
 * ../src/world/cameraTerrainMetrics.ts, ../src/types.ts, assert. Runner validateGeometry.mjs.
 * WGS84 degrees, legacy metres, seconds. Deterministic; query/assertion errors propagate.
 * Knowledge gameplay.md and quality-register.md; CHANGELOG R94.
 */
import assert from 'node:assert/strict';
import {SceneHudPresentation} from '../src/planet/sceneHudPresentation.ts';
import {cameraTerrainMetrics} from '../src/world/cameraTerrainMetrics.ts';
import type {GeodeticCoord,PlayerTelemetry,TerrainSample,StreamingDiagnostics,SurfaceCollisionSample} from '../src/types.ts';
import type {HudController} from '../src/ui/hudController.ts';
import type {LocalEnvironment} from '../src/planet/localEnvironment.ts';
const player:GeodeticCoord={latDeg:17.4958,lonDeg:-88.1862,altMeters:1};
const detached={latDeg:17.15,lonDeg:-89.06,altMeters:111};
const telemetry:PlayerTelemetry={geodetic:player,terrainElevationMeters:1,altitudeAglMeters:0,speedMetersPerSec:3,locomotion:'idle',perspective:'third-person',biome:'urban_coastal',headingDeg:17,isSubmerged:false,provenance:'procedural-detail'};
const sample:TerrainSample={elevationMeters:109,isLand:false,waterSurfaceElevM:113,landMask:1,biome:'urban_coastal',colorR:.2,colorG:.3,colorB:.4,temperatureC:0,moisture:0,vegetationDensity:0,provenance:'procedural-detail'};
const surface:SurfaceCollisionSample={elevM:1,surfaceKind:'terrain',visibleElevM:1,colliderElevM:null,deltaM:null,roadName:null,roadWidthM:null,hasCollider:false};
const calls:string[]=[];let flight=false,full=false,dev=false,driving=false,biomeSample=sample;
const hud={fullMap:{isOpen:()=>full,syncPlayer:(coord:GeodeticCoord)=>{assert.deepEqual(coord,flight?detached:player);calls.push('full');}},devDrawer:{isOpen:()=>dev},
 updateMinimap:(coord:GeodeticCoord,_heading:number,detachedMode:boolean)=>{assert.equal(detachedMode,flight);assert.deepEqual(coord,flight?detached:player);calls.push('mini');},
 updateHud:(...args:Parameters<HudController['updateHud']>)=>{assert.deepEqual(args[0],flight?detached:player);assert.equal(args[2],flight);assert.equal(args[1].isSubmerged,flight);assert.equal(args[1].headingDeg,flight?45:17);assert.equal(args[5]?.activeStreet,flight?'River Road (Bridge)':'Regent Street');assert.equal(args[7],dev&&!flight&&!driving?surface:null);calls.push('snapshot');}} as unknown as Pick<HudController,'fullMap'|'devDrawer'|'updateMinimap'|'updateHud'>;
const presenter=new SceneHudPresentation({pipeline:{samplePhysicalTerrain:()=>sample,sampleTerrain:()=>biomeSample,getPersistentDemGridCount:()=>1},
 localEnv:{getActiveSettlement:()=>null,getActiveStreets:()=>[],getActiveLandmarks:()=>[],queryPersistentStreet:lat=>({name:lat===player.latDeg?'Regent Street':'River Road',bridge:lat!==player.latDeg,highway:'primary',distanceMeters:0}),inspectNearestBuilding:()=>null,getCollisionStats:()=>({} as ReturnType<LocalEnvironment['getCollisionStats']>)},
 character:{getTelemetry:()=>telemetry,getLastSurfaceSample:()=>surface},truck:{telemetry:t=>t,isDriving:()=>driving},flight:{isActive:()=>flight,getActualSpeed:()=>5,getHeadingDeg:()=>45},
 getUtcHours:()=>12,collectDiagnostics:location=>{assert.ok(location);return {} as StreamingDiagnostics;},updateSpatialTelemetry:()=>calls.push('xr')});
const metrics=cameraTerrainMetrics(111,sample);
assert.equal(presenter.seed(player,0).activeStreet,'Regent Street');
presenter.updateFrame(hud,'playing',.04,detached,metrics,telemetry);assert.deepEqual(calls.splice(0),['mini']);
presenter.updateFrame(hud,'playing',.04,detached,metrics,telemetry);assert.deepEqual(calls.splice(0),['mini','snapshot','xr']);
full=true;presenter.updateFrame(hud,'playing',.02,detached,metrics,telemetry);assert.deepEqual(calls.splice(0),['full']);
dev=true;presenter.pushSnapshot(hud,detached);assert.deepEqual(calls.splice(0),['snapshot']);
driving=true;presenter.pushSnapshot(hud,detached);assert.deepEqual(calls.splice(0),['snapshot']);driving=false;
flight=true;presenter.invalidate();assert.equal(presenter.getLocation(),null);presenter.pushSnapshot(hud,detached);assert.equal(presenter.getLocation()?.activeStreet,'River Road (Bridge)');assert.deepEqual(calls.splice(0),['snapshot']);
// The automatic HUD must retain the frame medium even if the later biome
// query sees a different physical sample. Manual snapshots still sample anew.
biomeSample={...sample,isLand:true,waterSurfaceElevM:undefined};
presenter.updateFrame(hud,'paused',.06,detached,metrics,telemetry);assert.deepEqual(calls.splice(0),['snapshot','xr']);
biomeSample=sample;
console.log('Scene HUD presentation PASS: seed, 80ms cadence, full/minimap, vehicle/player/flight surface ownership, invalidation, paused refresh, shared frame medium');
