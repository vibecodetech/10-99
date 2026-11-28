import * as THREE from 'three';

import {EcefVec3} from '../types.ts';

/**
 * Manages a camera-relative 64-bit floating origin so Three.js / WebGL 32-bit
 * vertex coordinates remain within a tight high-precision window around (0,0,0),
 * eliminating street-level float jitter across the 12,756 km planet.
 */
export class FloatingOrigin {
  readonly originEcef: EcefVec3 = {x: 0, y: 0, z: 0};
  private shiftCount = 0;
  private readonly recenterThresholdSq: number;

  constructor(recenterThresholdMeters = 256.0) {
    this.recenterThresholdSq = recenterThresholdMeters * recenterThresholdMeters;
  }

  /**
   * Immediately sets the floating origin to a 64-bit ECEF position.
   */
  setOrigin(ecef: EcefVec3): void {
    this.originEcef.x = ecef.x;
    this.originEcef.y = ecef.y;
    this.originEcef.z = ecef.z;
    this.shiftCount += 1;
  }

  /**
   * Re-centers the origin if the target ECEF point exceeds the precision threshold.
   * Returns true if a shift occurred so scene transforms can be synchronized.
   */
  updateFromFocus(focusEcef: EcefVec3): boolean {
    const dx = focusEcef.x - this.originEcef.x;
    const dy = focusEcef.y - this.originEcef.y;
    const dz = focusEcef.z - this.originEcef.z;
    if (dx * dx + dy * dy + dz * dz >= this.recenterThresholdSq) {
      this.originEcef.x = focusEcef.x;
      this.originEcef.y = focusEcef.y;
      this.originEcef.z = focusEcef.z;
      this.shiftCount += 1;
      return true;
    }
    return false;
  }

  /**
   * Converts a 64-bit ECEF coordinate to a 32-bit camera-relative THREE.Vector3.
   */
  ecefToLocal(ecef: EcefVec3, out: THREE.Vector3 = new THREE.Vector3()): THREE.Vector3 {
    out.set(
      ecef.x - this.originEcef.x,
      ecef.y - this.originEcef.y,
      ecef.z - this.originEcef.z,
    );
    return out;
  }

  /**
   * Converts raw 64-bit ECEF components to local coordinates without allocating.
   */
  ecefComponentsToLocal(
    x: number,
    y: number,
    z: number,
    out: THREE.Vector3,
  ): THREE.Vector3 {
    return out.set(
      x - this.originEcef.x,
      y - this.originEcef.y,
      z - this.originEcef.z,
    );
  }

  /**
   * Converts a local Three.js vector back to 64-bit ECEF metres.
   */
  localToEcef(local: THREE.Vector3, out: EcefVec3 = {x: 0, y: 0, z: 0}): EcefVec3 {
    out.x = this.originEcef.x + local.x;
    out.y = this.originEcef.y + local.y;
    out.z = this.originEcef.z + local.z;
    return out;
  }

  getShiftCount(): number {
    return this.shiftCount;
  }
}
