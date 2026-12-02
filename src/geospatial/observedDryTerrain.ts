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
 * Correct dry classification independently of whether elevation changed;
 * correction status explicitly distinguishes modified samples from raw DEM.
 * Tests recorded-dry-ground-policy.ts (isolated) and recorded-dry-ground.ts.
 * Outside this bounded evidence envelope no change; actual unmapped
 * pools inside it cannot be distinguished yet. Invalid elevations throw.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.113; candidate.
 */
/** Explicit bounded observation, independent of elevation. */
export function observedDryGround(lat:number,lon:number):boolean {
  if(![lat,lon].every(Number.isFinite))throw new RangeError('Invalid dry-ground coordinate');
  // Deliberately restricted north of Haulover Creek to the recorded route.
  // The provisional floor is the existing urban dry-ground threshold,
  // not a measurement; never raise already higher terrain.
  const inside=lat>=17.50835&&lat<=17.51205&&lon>=-88.20585&&lon<=-88.20405;
  // The later recording demonstrates the previous envelope ended too far
  // north. Extend only over its observed southern bank/road corridor;
  // mapped channel carving still takes precedence. Bounds are provisional.
  const southern=lat>=17.50635&&lat<=17.50855&&lon>=-88.20655&&lon<=-88.2038;
  return inside||southern;
}
/** Retain the public height-only contract for existing regression callers. */
export function observedDryTerrain(lat:number,lon:number,elev:number):number {
  if(!Number.isFinite(elev))throw new RangeError('Invalid dry-ground sample');
  return observedDryGround(lat,lon)?Math.max(.4,elev):elev;
}
/** A previously adequate height must not retain a contradictory negative
 * land mask. Mapped hydrology is evaluated by terrainSampleCore afterwards. */
export function applyObservedDryGround(lat:number,lon:number,elev:number,mask:number){
  if(![elev,mask].every(Number.isFinite))throw new RangeError('Invalid dry-ground state');
  const dry=observedDryGround(lat,lon);
  const elevation=dry?Math.max(.4,elev):elev;
  const landMask=dry?Math.max(.06,mask):mask;
  return {elevation,landMask,changed:elevation!==elev||landMask!==mask};
}
