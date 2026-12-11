/**
 * File: src/planet/collisionQueryInput.ts — public collision query admission.
 * L3 simulation boundary; pure stateless guards, no geometry, spatial index,
 * caller recovery, source data, coordinate conversion or render ownership.
 * Depends on standard Number/Math only. Consumers: worldCollisionSystem.ts,
 * pedestrianDeckSupport.ts, surfaceTopElevation.ts, buildingRoofSupport.ts,
 * buildingSlabCollision.ts.
 * Public requireCollisionPosition, requireCollisionHeight, requireCollisionRadius,
 * requireCollisionMetricScale.
 * WGS84 degrees (canonical latitude +/-90, longitude +/-180), legacy ASL metres,
 * radius/margin SI metres; analytic metric scales metres per degree, finite positive.
 * Exact poles and seam endpoints are valid coordinates;
 * detailed nonpolar chart limitations remain in the index/metric consumers.
 * Invariants: finite positions/heights, finite nonnegative radius; no clamping,
 * normalization, invented bounds on finite elevations, or silent clear result.
 * Deterministic, synchronous, no IO or state changes; invalid input throws
 * RangeError before any candidate lookup, even in an empty registry.
 * Tests: tests/collision-query-admission.ts via scripts/validateGeometry.mjs.
 * Knowledge: artifacts/r169-collision-query-audit.md, r169-dependency-delta.md;
 * R171 direct-query use: tests/direct-physical-query-admission.ts;
 * artifacts/r171-direct-query-audit.md, r171-dependency-delta.md.
 * R172: shared used metric admission for analytic surfaces; tests/analytic-surface-admission.ts;
 * artifacts/r172-analytic-surface-audit.md, r172-dependency-delta.md.
 * CHANGELOG.md (R170 released; R175 pending). Status: scoped candidate.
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

/** An analytic local chart must have two finite positive metres-per-degree axes. */
export function requireCollisionMetricScale(metersPerLat:number,metersPerLon:number):void{
 if(!Number.isFinite(metersPerLat)||metersPerLat<=0||!Number.isFinite(metersPerLon)||metersPerLon<=0)
  throw new RangeError('Invalid collision metric scale');
}
