/**
 * File: src/world/cameraTerrainMetrics.ts — shared camera terrain-relative metrics.
 * L3 pure policy; owns no camera, terrain, audio, HUD or datum state.
 * Depends on ./legacyTerrainSupport.ts and ../types.ts; consumed by
 * ../dev/freeFlightController.ts, ../planet/sceneFlightTelemetry.ts, ../planet/atmosphereSystem.ts (type),
 * ../planet/localEnvironment.ts, ../planet/sceneHudPresentation.ts (type), tests/free-flight-stage.ts, tests/ground-relative-detail.ts.
 * Exports CameraTerrainSample, CameraTerrainMetrics, cameraTerrainMetrics.
 * Coordinates: legacy game positive-up metres; no physical datum conversion.
 * Deterministic, no IO; invalid elevations/stages throw before publication.
 * Existing clearance margins retained (dry 2.2 m, wet 2 m). R94 separates bed
 * clearance from closest terrain/water boundary for navigation and projection.
 * Bed clearance is not a swept infrastructure collider or a surveyed elevation.
 * Tests: tests/free-flight-stage.ts, tests/ground-relative-detail.ts; knowledge gameplay.md, geodesy-physics.md,
 * planetary-continuity.md; CHANGELOG.md R93–R94. Uncommitted candidate.
 */
import {terrainWaterStage} from './legacyTerrainSupport.ts';
import type {TerrainSample} from '../types.ts';
export type CameraTerrainSample=Pick<TerrainSample,'elevationMeters'|'isLand'|'waterSurfaceElevM'>;
export interface CameraTerrainMetrics {
  readonly bedElevationM:number;
  readonly waterStageM:number|null;
  readonly minimumAltitudeM:number;
  readonly altitudeAglM:number;
  readonly nearestSurfaceClearanceM:number;
  readonly isSubmerged:boolean;
  readonly surfaceElevationM:number;
}

/** Resolve bed clearance, actual water volume and surface anchor in one datum. */
export function cameraTerrainMetrics(altitudeM:number,sample:CameraTerrainSample):CameraTerrainMetrics {
  if(!Number.isFinite(altitudeM))throw new RangeError('Invalid camera altitude');
  const bed=sample.elevationMeters;
  const stage=terrainWaterStage(sample);
  // The bed, never a global zero plane, constrains the camera. A wet bed
  // remains explorable wherever its actual water column exceeds the margin.
  const altitudeAglM=Math.max(0,altitudeM-bed);
  // Water surfaces are also close visible boundaries: a camera near the sea
  // surface over a deep bed must not use an orbital speed or clipping plane.
  const nearestSurfaceClearanceM=stage===null?altitudeAglM:Math.min(altitudeAglM,Math.abs(altitudeM-stage));
  return {
    bedElevationM:bed,waterStageM:stage,
    minimumAltitudeM:bed+(stage===null?2.2:2),
    altitudeAglM,nearestSurfaceClearanceM,
    isSubmerged:stage!==null&&altitudeM>=bed&&altitudeM<stage,
    surfaceElevationM:stage??bed,
  };
}
