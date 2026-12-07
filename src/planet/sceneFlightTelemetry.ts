/**
 * File: src/planet/sceneFlightTelemetry.ts — detached-camera HUD and measurement projection.
 * L3 presentation adapter; owns no movement, camera, audio, scene, terrain or HUD state.
 * Depends on ../world/cameraTerrainMetrics.ts, ../geospatial/geospatialPipeline.ts (type),
 * ../types.ts; consumed by earthSceneScript.ts, sceneHudPresentation.ts, sceneTerrainWarmup.ts,
 * sceneWorldPresentation.ts and tests/free-flight-stage.ts.
 * Exports buildFlightTelemetry, getTerrainSurfacePoint, sampleCameraTerrainMetrics.
 * Positive-up legacy game metres, geodetic degrees; AGL measured above bed.
 * Water surface anchors use mapped stage; dry anchors retain negative elevations.
 * Deterministic for a fixed terrain revision, no IO or physical-datum transformation.
 * Invalid sample fails explicitly; no structure raycast or hydraulic simulation.
 * Knowledge: gameplay.md, geodesy-physics.md, planetary-continuity.md; CHANGELOG R93.
 * R95: optional frame metrics keep automatic HUD physical fields aligned with rendering.
 * Status: uncommitted candidate; not a browser/owner acceptance claim.
 */
import {cameraTerrainMetrics,type CameraTerrainMetrics} from '../world/cameraTerrainMetrics.ts';
import type {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import type {GeodeticCoord,PlayerTelemetry} from '../types.ts';

/** Share one stage-aware interpretation for camera audio and location context. */
export function sampleCameraTerrainMetrics(pipeline:Pick<GeospatialPipeline,'samplePhysicalTerrain'>,geo:GeodeticCoord){
  return cameraTerrainMetrics(geo.altMeters,pipeline.samplePhysicalTerrain(geo.latDeg,geo.lonDeg));
}

/** The detached camera's geographic anchor is terrain/water, not parked player support. */
export function getTerrainSurfacePoint(pipeline:Pick<GeospatialPipeline,'samplePhysicalTerrain'>,geo:GeodeticCoord):GeodeticCoord{
  return {...geo,altMeters:sampleCameraTerrainMetrics(pipeline,geo).surfaceElevationM};
}

/** Project a single classified terrain sample into the existing HUD contract. */
export function buildFlightTelemetry(pipeline:Pick<GeospatialPipeline,'sampleTerrain'>,geo:GeodeticCoord,
  player:PlayerTelemetry,speed:number,heading:number,frameMetrics?:CameraTerrainMetrics):PlayerTelemetry{
  const sample=pipeline.sampleTerrain(geo.latDeg,geo.lonDeg,true);
  // Automatic HUD refresh shares the physical frame snapshot; manual inspection
  // has no frame reference and samples current terrain normally.
  const metrics=frameMetrics??cameraTerrainMetrics(geo.altMeters,sample);
  return {geodetic:{...geo},terrainElevationMeters:metrics.bedElevationM,
    altitudeAglMeters:metrics.altitudeAglM,speedMetersPerSec:speed,
    locomotion:player.locomotion,perspective:player.perspective,biome:sample.biome,
    headingDeg:heading,isSubmerged:metrics.isSubmerged,provenance:sample.provenance};
}
