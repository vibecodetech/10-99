/**
 * File: src/planet/collisionFootprintMath.ts — finite footprint point predicate.
 * Purpose: share existing degree-chart polygon containment across registry
 * queries and horizontal resolution. Pure, no mutable state or IO. L3 physics.
 * Depends on no modules. Consumers worldCollisionSystem.ts and
 * horizontalCollisionResolution.ts. Public isPointInPolygonDeg; WGS84 degrees.
 * Invariants: same parity rule for both consumers; no polygon mutation.
 * Limits: local non-wrapping rings; edge tolerance and geographic survey not
 * redesigned here. Tests tests/chunk-traversal.ts, building-openings.ts;
 * knowledge geodesy-physics.md, CHANGELOG.md. R42 extraction, not new predicate.
 */
export function isPointInPolygonDeg(
  lat: number,
  lon: number,
  ring: ReadonlyArray<readonly [number, number]>
): boolean {
  let inside = false;
  const n = ring.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const yi = ring[i][0];
    const xi = ring[i][1];
    const yj = ring[j][0];
    const xj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-15) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}
