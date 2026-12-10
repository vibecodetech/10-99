/**
 * File: src/geodesy/localEnuOffset.ts — short-range physical displacement.
 * Purpose: convert local horizontal metre offsets to WGS84 coordinates without
 * fixed degree scales or longitude clamps.
 * Responsibilities: ECEF tangent displacement and inverse geodetic conversion.
 * Non-responsibilities: geodesic routing, terrain sampling, collision, datums.
 * Layer/state: geodesy, pure values; caller owns original coordinates.
 * Depends on: src/geodesy/wgs84.ts, src/types.ts.
 * Consumers: src/character/characterSpawnLocation.ts, characterController.ts,
 * src/vehicle/dumpTruckWorld.ts; tests/local-physical-offsets.ts.
 * Public: offsetLocalEnu; degrees, ECEF/ENU metres, ellipsoid height.
 * Contract: finite valid coordinate, finite metre offsets, normalized output
 * longitude. Zero offset retains exact input; no coordinate mutation.
 * Determinism/lifecycle: pure synchronous calculation, no external services.
 * Limits: tangent-plane displacement, not exact ellipsoidal geodesic; returned
 * altitude contains curvature lift. Valid for local movement/probes, not long
 * routes. At an exact pole the input longitude selects the local frame.
 * Tests: tests/local-physical-offsets.ts, tests/dump-truck.ts.
 * Knowledge: geodesy-physics.md; CHANGELOG.md v0.1.35-alpha; CI pending.
 */
import {geodeticToEcef,ecefToGeodetic,getEnuBasis} from './wgs84.ts';
import type {GeodeticCoord} from '../types.ts';

export function offsetLocalEnu(geo:Readonly<GeodeticCoord>,eastM:number,northM:number):GeodeticCoord{
  // Invalid inputs are explicit errors rather than impossible world positions.
  if(![geo.latDeg,geo.lonDeg,geo.altMeters,eastM,northM].every(Number.isFinite)||
      Math.abs(geo.latDeg)>90||Math.abs(geo.lonDeg)>180)
    throw new RangeError('Invalid local ENU offset coordinate or displacement');
  if(eastM===0&&northM===0)return {...geo};
  // Use the same physical tangent frame as actual character integration.
  const p=geodeticToEcef(geo.latDeg,geo.lonDeg,geo.altMeters);
  const b=getEnuBasis(geo.latDeg,geo.lonDeg);
  return ecefToGeodetic(
    p.x+b.east.x*eastM+b.north.x*northM,
    p.y+b.east.y*eastM+b.north.y*northM,
    p.z+b.east.z*eastM+b.north.z*northM,
  );
}
