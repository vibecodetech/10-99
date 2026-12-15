/**
 * File: src/planet/sceneTerrainWarmup.ts — entry/teleport ready-frontier preparation.
 * L3 orchestration only; terrain and local environment own resident resources, pipeline
 * owns terrain reference, caller owns focus/pose. No source acquisition or physics.
 * Depends on ./localEnvironment.ts, ./terrainQuadtree.ts, ./sceneFlightTelemetry.ts,
 * ./sceneCameraNear.ts, ../geospatial/geospatialPipeline.ts, ../geodesy/floatingOrigin.ts,
 * ../types.ts and three. Consumer: earthSceneScript.ts. Exports prewarmSceneTerrain.
 * WGS84 degrees, ECEF/local metres, seconds. Hydrate before reading cutout/height;
 * title prewarm does not construct local infrastructure. R95 shares the returned
 * snapshot and explicitly distinguishes physical actor from camera-only warmup. Errors propagate.
 * R96: forward the actual patch up vector during warmup.
 * R229: sceneWaterHandoff.ts admits the complete mapped ocean frame before
 * terrain publication; artifacts/r229-admission-audit.md.
 * R228: use shared resident water ownership from urbanTerrainPolicy.ts;
 * tests/scene-simulation-routing.ts, artifacts/r228-handoff-audit.md.
 * R188: physical local hydration remains synchronous; planetary optional detail
 * is deferred to ordinary streaming frames. Tests terrain-entry-warmup.ts;
 * KB r188-world-entry-audit.md.
 * Tests: tests/scene-simulation-routing.ts. Knowledge planetary-continuity.md,
 * CHANGELOG R94. Candidate, CPU boundary checks only.
 */
import type {PerspectiveCamera,Vector3} from 'three';
import type {EcefVec3,GeodeticCoord} from '../types.ts';
import type {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import type {LocalEnvironment} from './localEnvironment.ts';
import type {TerrainQuadtree} from './terrainQuadtree.ts';
import type {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import {sampleCameraTerrainMetrics} from './sceneFlightTelemetry.ts';
import {syncCameraNear} from './sceneCameraNear.ts';
import {resolveSceneWaterHandoff} from './sceneWaterHandoff.ts';
interface WarmupSystems {
 pipeline:Pick<GeospatialPipeline,'samplePhysicalTerrain'>;
 localEnv:Pick<LocalEnvironment,'update'|'getCutoutState'>;
 terrain:Pick<TerrainQuadtree,'syncRenderState'|'prewarmAround'>;
 origin:FloatingOrigin;
}
/** Keep the same height references for initial title, spawn and explicit teleport. */
export function prewarmSceneTerrain(systems:WarmupSystems,camera:PerspectiveCamera,geo:GeodeticCoord,ecef:EcefVec3,
 sunDirection:Vector3,elapsedSec:number,includeLocal:boolean,requirePhysicalSupport:boolean):void{
 const {pipeline,localEnv,terrain,origin}=systems;
 // The title camera has no local patch; all gameplay warmups preserve local ownership.
 const metrics=includeLocal?localEnv.update(geo,origin,geo,{reviewPatch:false,requirePhysicalSupport}):sampleCameraTerrainMetrics(pipeline,geo);
 const cutout:ReturnType<LocalEnvironment['getCutoutState']>=includeLocal?localEnv.getCutoutState():{center:null,radius:0};
 // Preserve title projection preparation; ordinary frame updates own gameplay near-plane changes.
 if(!includeLocal)syncCameraNear(camera,metrics.nearestSurfaceClearanceM);
 terrain.syncRenderState(sunDirection,elapsedSec,{absoluteAltitudeM:geo.altMeters,altitudeAglM:metrics.altitudeAglM},cutout.center,cutout.radius,resolveSceneWaterHandoff(cutout,geo),cutout.up);
 // Publish current ready coverage; optional terrain builds resume in frame updates.
 terrain.prewarmAround(ecef,camera,origin);
}
