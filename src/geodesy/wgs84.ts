/**
 * File: src/geodesy/wgs84.ts — numerical geodesy independent of rendering.
 * Shared engineering math; owns no state. WGS84 degrees/ECEF SI metres.
 * Depends on ../constants.ts and ../types.ts; consumers include terrain,
 * hydrologySegmentMetric.ts, localEnuOffset.ts, physicalMeasurements.ts,
 * americasAtlas.ts, floatingOrigin.ts, and enuQuaternion.ts. Static map
 * enumerates the full dependency set. Public conversion, ENU, cube-sphere,
 * Vincenty distance and arc helpers. No Three.js, GPU state, IO or survey.
 * Deterministic; Vincenty nonconvergence uses spherical distance fallback.
 * Tests local-physical-offsets.ts, hydrology-metric-scale.ts, recorded-dry-ground.ts.
 * Knowledge geodesy-physics.md. Uncommitted extraction: formulas unchanged.
 */
import {
  EARTH_MEAN_RADIUS,
  WGS84_A,
  WGS84_B,
  WGS84_E2,
  WGS84_F,
} from '../constants.ts';
import type {EcefVec3, EnuBasis, GeodeticCoord} from '../types.ts';

const DEG_TO_RAD = Math.PI / 180.0;
const RAD_TO_DEG = 180.0 / Math.PI;

/**
 * Converts WGS84 geodetic coordinates (lat, lon, alt) to 64-bit ECEF metres.
 * Established geodetic equation:
 *   N(phi) = a / sqrt(1 - e^2 * sin^2(phi))
 *   X = (N + h) * cos(phi) * cos(lambda)
 *   Y = (N + h) * cos(phi) * sin(lambda)
 *   Z = (N * (1 - e^2) + h) * sin(phi)
 */
export function geodeticToEcef(
  latDeg: number,
  lonDeg: number,
  altMeters = 0,
  out: EcefVec3 = {x: 0, y: 0, z: 0},
): EcefVec3 {
  const lat = latDeg * DEG_TO_RAD;
  const lon = lonDeg * DEG_TO_RAD;
  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const sinLon = Math.sin(lon);
  const cosLon = Math.cos(lon);

  const primeVertical = WGS84_A / Math.sqrt(1.0 - WGS84_E2 * sinLat * sinLat);
  const radial = (primeVertical + altMeters) * cosLat;

  out.x = radial * cosLon;
  out.y = radial * sinLon;
  out.z = (primeVertical * (1.0 - WGS84_E2) + altMeters) * sinLat;
  return out;
}

/**
 * Converts 64-bit ECEF metres to WGS84 geodetic coordinates using Bowring's
 * iterative closed-form refinement (converges to < 1e-10 rad / < 1e-6 m).
 */
export function ecefToGeodetic(
  x: number,
  y: number,
  z: number,
  out: GeodeticCoord = {latDeg: 0, lonDeg: 0, altMeters: 0},
): GeodeticCoord {
  const p = Math.hypot(x, y);
  const lon = Math.atan2(y, x);

  if (p < 1e-9) {
    out.latDeg = z >= 0 ? 90.0 : -90.0;
    out.lonDeg = 0.0;
    out.altMeters = Math.abs(z) - WGS84_B;
    return out;
  }

  let lat = Math.atan2(z, p * (1.0 - WGS84_E2));
  let primeVertical = WGS84_A;
  for (let i = 0; i < 6; i++) {
    const sinLat = Math.sin(lat);
    primeVertical = WGS84_A / Math.sqrt(1.0 - WGS84_E2 * sinLat * sinLat);
    const nextLat = Math.atan2(z + WGS84_E2 * primeVertical * sinLat, p);
    if (Math.abs(nextLat - lat) < 1e-13) {
      lat = nextLat;
      break;
    }
    lat = nextLat;
  }

  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  primeVertical = WGS84_A / Math.sqrt(1.0 - WGS84_E2 * sinLat * sinLat);
  const alt =
    Math.abs(cosLat) > 1e-6
      ? p / cosLat - primeVertical
      : Math.abs(z) / Math.abs(sinLat) - primeVertical * (1.0 - WGS84_E2);

  out.latDeg = lat * RAD_TO_DEG;
  out.lonDeg = lon * RAD_TO_DEG;
  out.altMeters = alt;
  return out;
}

/**
 * Computes the unit outward geodetic surface normal in ECEF coordinates.
 */
export function getGeodeticNormal(
  latDeg: number,
  lonDeg: number,
  out: EcefVec3 = {x: 0, y: 0, z: 0},
): EcefVec3 {
  const lat = latDeg * DEG_TO_RAD;
  const lon = lonDeg * DEG_TO_RAD;
  const cosLat = Math.cos(lat);
  out.x = cosLat * Math.cos(lon);
  out.y = cosLat * Math.sin(lon);
  out.z = Math.sin(lat);
  return out;
}

/**
 * Computes the local orthonormal East-North-Up (ENU) basis vectors in ECEF.
 */
export function getEnuBasis(latDeg: number, lonDeg: number): EnuBasis {
  const lat = latDeg * DEG_TO_RAD;
  const lon = lonDeg * DEG_TO_RAD;
  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const sinLon = Math.sin(lon);
  const cosLon = Math.cos(lon);

  return {
    east: {x: -sinLon, y: cosLon, z: 0},
    north: {x: -sinLat * cosLon, y: -sinLat * sinLon, z: cosLat},
    up: {x: cosLat * cosLon, y: cosLat * sinLon, z: sinLat},
  };
}

/**
 * Equiangular cube-sphere mapping from face index (0..5) and u,v in [-1, 1]
 * to a unit direction vector on the sphere (reduces corner distortion by ~40%).
 */
export function cubeFaceUvToUnitDir(
  face: number,
  u: number,
  v: number,
  out: EcefVec3 = {x: 0, y: 0, z: 0},
): EcefVec3 {
  const s = Math.tan(u * (Math.PI * 0.25));
  const t = Math.tan(v * (Math.PI * 0.25));
  let x = 0;
  let y = 0;
  let z = 0;

  switch (face) {
    case 0: // +X
      x = 1;
      y = s;
      z = t;
      break;
    case 1: // -X
      x = -1;
      y = -s;
      z = t;
      break;
    case 2: // +Y
      x = -s;
      y = 1;
      z = t;
      break;
    case 3: // -Y
      x = s;
      y = -1;
      z = t;
      break;
    case 4: // +Z (North Pole)
      x = s;
      y = -t;
      z = 1;
      break;
    default: // -Z (South Pole)
      x = s;
      y = t;
      z = -1;
      break;
  }

  const invLen = 1.0 / Math.hypot(x, y, z);
  out.x = x * invLen;
  out.y = y * invLen;
  out.z = z * invLen;
  return out;
}

/**
 * Converts a unit sphere direction (from cube-sphere mapping) to WGS84 geodetic
 * latitude and longitude in degrees.
 */
export function unitDirToLatLon(
  nx: number,
  ny: number,
  nz: number,
): {latDeg: number; lonDeg: number} {
  const clampedZ = Math.max(-1, Math.min(1, nz));
  const latDeg = Math.asin(clampedZ) * RAD_TO_DEG;
  const lonDeg = Math.atan2(ny, nx) * RAD_TO_DEG;
  return {latDeg, lonDeg};
}

/**
 * Vincenty's inverse formula on the WGS84 oblate ellipsoid.
 * Returns exact geodesic surface distance in metres (sub-millimetre accuracy).
 * Falls back gracefully to spherical Haversine only for nearly antipodal pairs.
 */
export function geodesicDistanceMeters(
  a: Pick<GeodeticCoord, 'latDeg' | 'lonDeg'>,
  b: Pick<GeodeticCoord, 'latDeg' | 'lonDeg'>,
): number {
  const phi1 = a.latDeg * DEG_TO_RAD;
  const phi2 = b.latDeg * DEG_TO_RAD;
  const L = (b.lonDeg - a.lonDeg) * DEG_TO_RAD;

  if (Math.abs(phi1 - phi2) < 1e-12 && Math.abs(L) < 1e-12) return 0;

  const U1 = Math.atan((1 - WGS84_F) * Math.tan(phi1));
  const U2 = Math.atan((1 - WGS84_F) * Math.tan(phi2));
  const sinU1 = Math.sin(U1);
  const cosU1 = Math.cos(U1);
  const sinU2 = Math.sin(U2);
  const cosU2 = Math.cos(U2);

  let lambda = L;
  let sinSigma = 0;
  let cosSigma = 0;
  let sigma = 0;
  let cosSqAlpha = 0;
  let cos2SigmaM = 0;
  let converged = false;

  for (let iter = 0; iter < 60; iter++) {
    const sinLambda = Math.sin(lambda);
    const cosLambda = Math.cos(lambda);
    sinSigma = Math.hypot(
      cosU2 * sinLambda,
      cosU1 * sinU2 - sinU1 * cosU2 * cosLambda,
    );
    if (sinSigma === 0) return 0;
    cosSigma = sinU1 * sinU2 + cosU1 * cosU2 * cosLambda;
    sigma = Math.atan2(sinSigma, cosSigma);
    const sinAlpha = (cosU1 * cosU2 * sinLambda) / sinSigma;
    cosSqAlpha = 1 - sinAlpha * sinAlpha;
    cos2SigmaM =
      cosSqAlpha > 1e-12 ? cosSigma - (2 * sinU1 * sinU2) / cosSqAlpha : 0;
    const C =
      (WGS84_F / 16) *
      cosSqAlpha *
      (4 + WGS84_F * (4 - 3 * cosSqAlpha));
    const prevLambda = lambda;
    lambda =
      L +
      (1 - C) *
        WGS84_F *
        sinAlpha *
        (sigma +
          C *
            sinSigma *
            (cos2SigmaM + C * cosSigma * (-1 + 2 * cos2SigmaM * cos2SigmaM)));
    if (Math.abs(lambda - prevLambda) < 1e-12) {
      converged = true;
      break;
    }
  }

  if (!converged) {
    const dLat = phi2 - phi1;
    const dLon = L;
    const h =
      Math.sin(dLat * 0.5) ** 2 +
      Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLon * 0.5) ** 2;
    return 2 * EARTH_MEAN_RADIUS * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  const uSq =
    (cosSqAlpha * (WGS84_A * WGS84_A - WGS84_B * WGS84_B)) /
    (WGS84_B * WGS84_B);
  const A =
    1 +
    (uSq / 16384) * (4096 + uSq * (-768 + uSq * (320 - 175 * uSq)));
  const B = (uSq / 1024) * (256 + uSq * (-128 + uSq * (74 - 47 * uSq)));
  const deltaSigma =
    B *
    sinSigma *
    (cos2SigmaM +
      (B / 4) *
        (cosSigma * (-1 + 2 * cos2SigmaM * cos2SigmaM) -
          (B / 6) *
            cos2SigmaM *
            (-3 + 4 * sinSigma * sinSigma) *
            (-3 + 4 * cos2SigmaM * cos2SigmaM)));

  return WGS84_B * A * (sigma - deltaSigma);
}

/**
 * Generates surface arc points along the WGS84 ellipsoid between two coordinates
 * for visualizing geodesic measurements.
 */
export function greatCircleArcEcef(
  a: GeodeticCoord,
  b: GeodeticCoord,
  segments: number,
  arcLiftRatio = 0.02,
): EcefVec3[] {
  const nA = getGeodeticNormal(a.latDeg, a.lonDeg);
  const nB = getGeodeticNormal(b.latDeg, b.lonDeg);
  const dot = Math.max(-1, Math.min(1, nA.x * nB.x + nA.y * nB.y + nA.z * nB.z));
  const omega = Math.acos(dot);
  const sinOmega = Math.sin(omega);
  const distMeters = geodesicDistanceMeters(a, b);
  const maxLift = Math.min(250_000, Math.max(2.5, distMeters * arcLiftRatio));

  const points: EcefVec3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    let dx: number;
    let dy: number;
    let dz: number;
    if (sinOmega < 1e-6) {
      dx = nA.x + (nB.x - nA.x) * t;
      dy = nA.y + (nB.y - nA.y) * t;
      dz = nA.z + (nB.z - nA.z) * t;
    } else {
      const s0 = Math.sin((1 - t) * omega) / sinOmega;
      const s1 = Math.sin(t * omega) / sinOmega;
      dx = s0 * nA.x + s1 * nB.x;
      dy = s0 * nA.y + s1 * nB.y;
      dz = s0 * nA.z + s1 * nB.z;
    }
    const inv = 1.0 / Math.hypot(dx, dy, dz);
    const {latDeg, lonDeg} = unitDirToLatLon(dx * inv, dy * inv, dz * inv);
    const baseAlt = a.altMeters + (b.altMeters - a.altMeters) * t;
    const lift = Math.sin(t * Math.PI) * maxLift;
    points.push(geodeticToEcef(latDeg, lonDeg, baseAlt + lift));
  }
  return points;
}
