/**
 * File: src/planet/collisionQueryInput.ts — public collision query admission.
 * L3 simulation boundary; pure stateless guards, no geometry, spatial index,
 * caller recovery, source data, coordinate conversion or render ownership.
 * Depends on standard Number/Math only. Consumer: worldCollisionSystem.ts.
 * Public requireCollisionPosition, requireCollisionHeight, requireCollisionRadius.
 * WGS84 degrees (canonical latitude +/-90, longitude +/-180), legacy ASL metres,
 * radius/margin SI metres. Exact poles and seam endpoints are valid coordinates;
 * detailed nonpolar chart limitations remain in the index/metric consumers.
 * Invariants: finite positions/heights, finite nonnegative radius; no clamping,
 * normalization, invented bounds on finite elevations, or silent clear result.
 * Deterministic, synchronous, no IO or state changes; invalid input throws
 * RangeError before any candidate lookup, even in an empty registry.
 * Tests: tests/collision-query-admission.ts via scripts/validateGeometry.mjs.
 * Knowledge: artifacts/r169-collision-query-audit.md, r169-dependency-delta.md;
 * CHANGELOG.md (pending R170 release). Status: R169 candidate, scoped validation.
 */

/** Match the canonical geographic domain already required by hydrology. */
export function requireCollisionPosition(latDeg:number,lonDeg:number):void{
 if(!Number.isFinite(latDeg)||Math.abs(latDeg)>90||!Number.isFinite(lonDeg)||Math.abs(lonDeg)>180)
  throw new RangeError('Invalid collision geographic coordinate');
}

/** Physical height is signed; below-datum terrain and submerged actors are valid. */
export function requireCollisionHeight(value:number,operand:string):void{
 if(!Number.isFinite(value))throw new RangeError(`Invalid collision ${operand}`);
}

/** Zero remains a point query; negative or nonfinite extents have no physical meaning. */
export function requireCollisionRadius(value:number,operand:string):void{
 if(!Number.isFinite(value)||value<0)throw new RangeError(`Invalid collision ${operand}`);
}
