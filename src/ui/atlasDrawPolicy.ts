/**
 * File: src/ui/atlasDrawPolicy.ts — marker invalidation policy.
 * Purpose: avoid atlas repaint when player marker has not changed.
 * Responsibility: compare exact displayed coordinates and heading; altitude is not drawn.
 * Non-responsibilities: pan/zoom/layers, source hydration, map projection or animation.
 * Layer: UI; stateless. Depends on types.ts; consumer fullMapView.ts.
 * Public: atlasMarkerChanged. Units: geodetic and heading degrees.
 * Deterministic; no quantization, DOM, cache or network. Independent invalidations remain.
 * Tests: tests/terrain-atlas-query-parity.ts. Knowledge: recording-audit-register.md.
 * Status: implemented candidate; measured frame-time acceptance pending.
 */
import type {GeodeticCoord} from '../types.ts';

/** A stationary marker does not invalidate the map; altitude-only changes are not displayed. */
export function atlasMarkerChanged(previous:GeodeticCoord,previousHeading:number,next:GeodeticCoord,nextHeading:number):boolean {
  return previous.latDeg!==next.latDeg||previous.lonDeg!==next.lonDeg||previousHeading!==nextHeading;
}
