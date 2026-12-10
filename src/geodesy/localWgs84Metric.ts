/**
 * File: src/geodesy/localWgs84Metric.ts — local ellipsoidal metre conversion.
 * Purpose: share WGS84 differential scale between detailed construction and
 * physical contact queries rather than imposing a constant latitude scale.
 * Responsibilities: meridional and prime-vertical metres per angular degree.
 * Non-responsibilities: long-distance geodesics, projection, elevation datum,
 * polar or antimeridian topology, source corrections, renderer state.
 * Layer/ownership: geodesy; immutable values, no mutable state or I/O.
 * Depends on: src/constants.ts (WGS84_A, WGS84_E2).
 * Consumers: src/planet/narcoChunk3dManager.ts, worldCollisionSystem.ts,
 * cameraObstruction.ts; tests/world-metric-scale.ts.
 * Public: localWgs84Metric; WGS84 degrees, metres per degree at h=0.
 * Contract: positive finite nonpolar metric, no artificial longitude clamp.
 * Determinism: pure; same latitude yields same result.
 * Failure: invalid latitude or exact poles rejected; polar planar charts require
 * a different projection. Differential scale is not a finite geodesic.
 * Tests: tests/world-metric-scale.ts; CHANGELOG.md v0.1.34-alpha;
 * knowledge geodesy-physics.md and unified-construction.md. CI pending.
 */
import {WGS84_A,WGS84_E2} from '../constants.ts';

export interface LocalWgs84Metric {
  readonly metersPerLat:number;
  readonly metersPerLon:number;
}

/** Radius of curvature in the meridian and along the parallel at latitude. */
export function localWgs84Metric(latDeg:number):LocalWgs84Metric{
  // At a geographic pole longitude is undefined as a local metric axis.
  if(!Number.isFinite(latDeg)||Math.abs(latDeg)>=90)
    throw new RangeError('Local WGS84 metric requires a finite nonpolar latitude');
  const rad=latDeg*Math.PI/180;
  const sin=Math.sin(rad),q=1-WGS84_E2*sin*sin;
  const n=WGS84_A/Math.sqrt(q);
  const m=WGS84_A*(1-WGS84_E2)/(q*Math.sqrt(q));
  const degree=Math.PI/180;
  return {metersPerLat:m*degree,metersPerLon:n*Math.cos(rad)*degree};
}
