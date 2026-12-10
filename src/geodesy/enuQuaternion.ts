/**
 * File: src/geodesy/enuQuaternion.ts — renderer ENU orientation adapter.
 * L3 rendering utility; owns one scratch matrix, not geospatial data or
 * physics state. Depends on three and ./wgs84.ts; consumers characterController,
 * freeFlightController, settlementBuilder, dumpTruckController, localEnvironment,
 * narcoChunk3dManager, oceanSystem, earthSceneScript, geodetic-bridge-traversal.
 * Public setEnuQuaternion: WGS84 degrees, local east/up/south right-handed basis.
 * Synchronous deterministic matrix conversion; caller owns output quaternion.
 * No IO or new coordinate policy; nonfinite input behavior unchanged.
 * Tests geodetic-bridge-traversal.ts; knowledge geodesy-physics.md.
 * Uncommitted extraction; renderer verification requires Three.js.
 */
import * as THREE from 'three';
import {getEnuBasis} from './wgs84.ts';
const _tempMat4 = new THREE.Matrix4();

/**
 * Builds a Three.js Quaternion aligning local +X -> East, +Y -> Up, +Z -> South
 * (right-handed basis where -Z faces North and +Y points along outward geodetic normal).
 */
export function setEnuQuaternion(
  latDeg: number,
  lonDeg: number,
  outQuat: THREE.Quaternion,
): THREE.Quaternion {
  const basis = getEnuBasis(latDeg, lonDeg);
  const m = _tempMat4.set(
    basis.east.x,
    basis.up.x,
    -basis.north.x,
    0,
    basis.east.y,
    basis.up.y,
    -basis.north.y,
    0,
    basis.east.z,
    basis.up.z,
    -basis.north.z,
    0,
    0,
    0,
    0,
    1,
  );
  outQuat.setFromRotationMatrix(m);
  return outQuat;
}
