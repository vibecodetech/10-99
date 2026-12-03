/**
 * File: src/world/inlandRiverDatum.ts — provisional inland channel datum (legacy filename).
 * Purpose: prevent excavating inland rivers, canals and drains toward sea level.
 * Responsibilities: derive a bounded source-relative offset at original DEM vertices;
 * hydrology and render consumers interpolate the same endpoint values.
 * Non-responsibilities: surveyed water stages, tidal classification, bathymetry,
 * hydraulic flow, geoid conversion, source acquisition or coordinate edits.
 * Layer/state: L2 derived policy; owns no state. Depends on narcoElevationGrid.ts,
 * ../geospatial/urbanTerrainPolicy.ts; consumers narcoHydrology.ts and
 * ../planet/chunkCorridorTopology.ts; tests/inland-terrain-continuity.ts.
 * Public surface: channelDatumOffsetFromElevation, inlandRiverOffset.
 * Units: existing game height datum metres, WGS84 degrees.
 * Contract: finite source height, zero offset for DEM <= 1.04 m; above that
 * reserve the same source-relative provisional stage as the former highland rule.
 * Existing coastal city exception and missing-source fallback remain unchanged.
 * Determinism: source revision dependent, synchronous, no network or writes.
 * Failure/limits: nonfinite source throws; missing DEM returns legacy zero;
 * coarse DSM and endpoint interpolation are not measured channel stages.
 * Tidal/source classification and native mesh/collision parity remain open.
 * Knowledge: recording-audit-register.md; CHANGELOG v0.1.39; R32 repair register.
 * Status: R32 candidate; scoped validation only.
 */
import {narcoElevationGrid} from './narcoElevationGrid.ts';
import {inBelizeCityTerrainRegion} from '../geospatial/urbanTerrainPolicy.ts';

/**
 * Retain the existing estimated 1 m freeboard and 0.04 m legacy water datum.
 * The former 8–16 m smoothstep multiplied the entire vertical offset, which
 * introduced several metres of additional excavation in moderately low terrain.
 * This continuous, piecewise-linear estimate bounds excavation at a source
 * vertex without an arbitrary altitude transition or country-specific branch.
 */
export function channelDatumOffsetFromElevation(raw:number|null):number{
  // No source is not evidence of a measured sea-level datum; retain the
  // pre-existing fallback until a source-coverage policy can classify it.
  if(raw===null)return 0;
  if(!Number.isFinite(raw))throw new RangeError('Nonfinite channel source elevation');
  if(raw<=1.04)return 0;
  return raw-1-.04;
}

/** Sample original persisted DEM; avoid recursion through carved terrain. */
export function inlandRiverOffset(lat:number,lon:number):number{
  // Preserve the inherited coastal-city compatibility envelope. This is not
  // a general tidal classification and is not extended to new locations.
  if(inBelizeCityTerrainRegion(lat,lon))return 0;
  return channelDatumOffsetFromElevation(narcoElevationGrid.sampleElevation(lat,lon));
}
