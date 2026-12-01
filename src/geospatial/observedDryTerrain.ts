/**
 * File: src/geospatial/observedDryTerrain.ts — recorded dry-ground evidence.
 * L2 local terrain correction, not hydrology survey or DEM acquisition.
 * Depends on no modules; consumer terrainSampleCore.ts; regression
 * tests/recorded-dry-ground.ts. WGS84 degrees and game ASL metres.
 * Owner recording 2026-12-01 12:58:44, 14–60s, HUD rounded locations
 * along Helen Ledlon, University Heights, Sundial and Coney Drive.
 * Owner explicitly rejects flooded residential terrain. Envelope is an
 * estimated affected area, not surveyed shore or parcel boundaries.
 * Pure deterministic function, no IO, source edits or global datum shifts.
 * Preserve higher terrain and let mapped channels carve afterwards.
 * Outside this bounded evidence envelope no change; actual unmapped
 * pools inside it cannot be distinguished yet. Invalid elevations throw.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.113; candidate.
 */
export function observedDryTerrain(lat:number,lon:number,elev:number):number {
  if(![lat,lon,elev].every(Number.isFinite))throw new RangeError('Invalid dry-ground sample');
  // Deliberately restricted north of Haulover Creek to the recorded route.
  // The provisional floor is the existing urban dry-ground threshold,
  // not a measurement; never raise already higher terrain.
  const inside=lat>=17.50835&&lat<=17.51205&&lon>=-88.20585&&lon<=-88.20405;
  return inside?Math.max(.4,elev):elev;
}
