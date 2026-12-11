/**
 * File: src/geospatial/globalLandMask.ts — shared L2 land/water facade.
 * Owns one admitted immutable-by-encapsulation index, not height/mesh/IO.
 * Dependencies: globalLandMaskData.ts, globalLandMaskQuery.ts; consumers
 * terrainSampleCore.ts, minimapView.ts, tests/global-land-mask.ts.
 * Input WGS84 degrees; output source land parity and capped angular distance.
 * Deterministic; invalid inputs throw. No external requests. Natural Earth
 * 5.1.1 1:10m generalization, not surveyed coastline or canal geometry.
 * Source manifest: 10-99/sources/natural_earth/v5.1.1/manifest.json.
 * KB r178-orbit-audit.md; CHANGELOG v0.1.141-alpha. Implemented, GPU pending.
 */
import {decodeGlobalLandMask} from './globalLandMaskData.ts';
import {queryGlobalLandMask} from './globalLandMaskQuery.ts';
const index=decodeGlobalLandMask();
/** Keep the same classification at every simulation and presentation altitude. */
export function evaluateLandMask(latDeg:number,lonDeg:number){
  return queryGlobalLandMask(index,latDeg,lonDeg);
}
