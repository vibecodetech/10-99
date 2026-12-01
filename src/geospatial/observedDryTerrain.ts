/**
 * File: src/geospatial/observedDryTerrain.ts — recorded dry-ground evidence.
 * L2 local terrain correction, not hydrology survey or DEM acquisition.
 * Depends on no modules; consumer terrainSampleCore.ts; regression
 * tests/recorded-dry-ground.ts. WGS84 degrees and game ASL metres.
 * Owner recording 2026-12-01 12:58:44, 14–60s, HUD rounded locations
 * along Helen Ledlon, University Heights, Sundial and Coney Drive.
 * Additional 2026-12-01 14:05:27 recording 103–138s shows residual flooding
 * south/west of that envelope near Philip Goldson Highway and the canal.
 * Owner rejects flooded residential terrain. Each envelope is an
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
  // The later recording demonstrates the previous envelope ended too far
  // north. Extend only over its observed southern bank/road corridor;
  // mapped channel carving still takes precedence. Bounds are provisional.
  const southern=lat>=17.50635&&lat<=17.50855&&lon>=-88.20655&&lon<=-88.2038;
  return inside||southern?Math.max(.4,elev):elev;
}
