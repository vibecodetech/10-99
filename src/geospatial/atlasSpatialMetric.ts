/**
 * File: src/geospatial/atlasSpatialMetric.ts — shared atlas spatial queries.
 * Purpose: replace angular distance approximations with existing WGS84 geodesy.
 * Responsibilities: finite coordinate checks, local tangent projections, nearest
 * and radius selection using ellipsoidal surface distances and safe chord pruning.
 * Non-responsibilities: country boundaries, actual road lengths, elevation,
 * source gazetteer accuracy, renderer state, survey, navigation or routing.
 * Layer/state: geospatial query math; caller owns immutable source points.
 * Depends on: ../geodesy/wgs84.ts (ECEF, ENU, surface inverse), ../types.ts.
 * Consumer: americasAtlas.ts; tests/atlas-national-scale.ts.
 * Public: createAtlasSpatialFrame, projectAtlasPoint, measureAtlasPoint,
 * nearestAtlasPoint, atlasPointsInRadius and their typed result contracts.
 * Units: WGS84 degrees, ellipsoidal surface and ECEF/ENU metres. The tangent
 * compass bearing is a local chord direction, not a global geodesic azimuth.
 * Invariants: source coordinates unchanged; no longitude scale floor; no
 * distance inferred from tangent X/Y; equal-distance nearest retains input order.
 * Determinism: synchronous, no network, no persistent state or writes.
 * Failures: invalid coordinates/radius or empty eligible set throw; inherited
 * inverse falls back to spherical distance near antipodes. Coincident or
 * undefined tangent directions use 0 degrees (legacy numeric HUD contract).
 * Tests: tests/atlas-national-scale.ts; R33 scale evidence and geodesy-physics.md.
 * Status: uncommitted R33 candidate, scoped validation; full runtime not verified.
 */
import {geodeticToEcef,getEnuBasis,geodesicDistanceMeters} from '../geodesy/wgs84.ts';
import type {EcefVec3,EnuBasis,GeodeticCoord} from '../types.ts';

export type AtlasCoordinate=Readonly<Pick<GeodeticCoord,'latDeg'|'lonDeg'>>;
export interface AtlasSpatialFrame {
  readonly coordinate:AtlasCoordinate;
  readonly origin:Readonly<EcefVec3>;
  readonly basis:Readonly<EnuBasis>;
}
export interface AtlasProjection {
  readonly eastM:number;
  readonly northM:number;
  readonly chordM:number;
}
export interface AtlasMeasurement extends AtlasProjection {
  readonly distanceMeters:number;
  readonly bearingDeg:number;
}
export interface AtlasSpatialHit<T extends AtlasCoordinate> {
  readonly point:T;
  readonly measurement:AtlasMeasurement;
}

/** Validate source and query positions before any trigonometry. */
function assertCoordinate(point:AtlasCoordinate):void{
  if(!Number.isFinite(point.latDeg)||!Number.isFinite(point.lonDeg)||
    Math.abs(point.latDeg)>90||Math.abs(point.lonDeg)>180)
    throw new RangeError('Invalid WGS84 atlas coordinate');
}

/** WGS84 seam and pole aliases denote one physical surface point.
 * Compare exact coordinate identities rather than snapping nearby positions.
 * Retain the supplied pole longitude as the orientation of its local chart.
 */
function sameSurfacePoint(a:AtlasCoordinate,b:AtlasCoordinate):boolean{
  return a.latDeg===b.latDeg&&(a.lonDeg===b.lonDeg||Math.abs(a.latDeg)===90||
    Math.abs(a.lonDeg-b.lonDeg)===360);
}

/** The frame uses the same zero-height ECEF origin and ENU basis as settlement meshes. */
export function createAtlasSpatialFrame(coordinate:AtlasCoordinate):AtlasSpatialFrame{
  assertCoordinate(coordinate);
  const {latDeg,lonDeg}=coordinate;
  return {coordinate:{latDeg,lonDeg},origin:geodeticToEcef(latDeg,lonDeg,0),
    basis:getEnuBasis(latDeg,lonDeg)};
}

/** Orthographic local metre coordinates; chord length is a surface-distance lower bound. */
export function projectAtlasPoint(frame:AtlasSpatialFrame,point:AtlasCoordinate):AtlasProjection{
  assertCoordinate(point);
  // Avoid nanometre numerical residuals at exactly equivalent seam/pole coordinates.
  if(sameSurfacePoint(frame.coordinate,point))return {eastM:0,northM:0,chordM:0};
  const p=geodeticToEcef(point.latDeg,point.lonDeg,0);
  const dx=p.x-frame.origin.x,dy=p.y-frame.origin.y,dz=p.z-frame.origin.z;
  const {east,north}=frame.basis;
  return {eastM:dx*east.x+dy*east.y+dz*east.z,
    northM:dx*north.x+dy*north.y+dz*north.z,chordM:Math.hypot(dx,dy,dz)};
}

/** A local compass direction and an independent ellipsoidal surface distance. */
function measureProjection(frame:AtlasSpatialFrame,point:AtlasCoordinate,p:AtlasProjection):AtlasMeasurement{
  const distanceMeters=sameSurfacePoint(frame.coordinate,point)?0:
    geodesicDistanceMeters(frame.coordinate,point);
  if(!Number.isFinite(distanceMeters)||distanceMeters<0)
    throw new Error('Invalid WGS84 atlas distance');
  // At coincident or exactly opposed positions the projected direction is
  // undefined. Preserve the numeric HUD contract without manufacturing a vector.
  const bearingDeg=Math.hypot(p.eastM,p.northM)<1e-6?0:
    (Math.atan2(p.eastM,p.northM)*180/Math.PI+360)%360;
  return {...p,distanceMeters,bearingDeg};
}

/** Measure a single source point from the requested frame. */
export function measureAtlasPoint(frame:AtlasSpatialFrame,point:AtlasCoordinate):AtlasMeasurement{
  return measureProjection(frame,point,projectAtlasPoint(frame,point));
}

/**
 * Select the nearest eligible point, not the nearest angular approximation.
 * An ECEF chord cannot exceed a surface arc; prune only when the lower
 * bound is already longer than the best measured distance. Keep a small
 * floating-point margin on the broad phase, not on the final distance rule.
 */
export function nearestAtlasPoint<T extends AtlasCoordinate>(frame:AtlasSpatialFrame,
  points:readonly T[],eligible:(point:T)=>boolean=()=>true):AtlasSpatialHit<T>{
  let best:AtlasSpatialHit<T>|undefined;
  for(const point of points){
    if(!eligible(point))continue;
    const projection=projectAtlasPoint(frame,point);
    if(best&&projection.chordM>best.measurement.distanceMeters+1e-6)continue;
    const measurement=measureProjection(frame,point,projection);
    if(!best||measurement.distanceMeters<best.measurement.distanceMeters)
      best={point,measurement};
  }
  if(!best)throw new RangeError('No eligible atlas point');
  return best;
}

/** Retain all source points within a true surface-distance radius, in source order. */
export function atlasPointsInRadius<T extends AtlasCoordinate>(frame:AtlasSpatialFrame,
  points:readonly T[],radiusMeters:number):AtlasSpatialHit<T>[] {
  if(!Number.isFinite(radiusMeters)||radiusMeters<0)
    throw new RangeError('Invalid atlas search radius');
  const hits:AtlasSpatialHit<T>[]=[];
  for(const point of points){
    const projection=projectAtlasPoint(frame,point);
    if(projection.chordM>radiusMeters+1e-6)continue;
    const measurement=measureProjection(frame,point,projection);
    // Keep the exact radius contract, including points at its boundary.
    if(measurement.distanceMeters<=radiusMeters)hits.push({point,measurement});
  }
  return hits;
}
