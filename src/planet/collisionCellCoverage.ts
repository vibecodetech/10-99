/**
 * File: src/planet/collisionCellCoverage.ts — collision spatial cell keys.
 * Purpose: preserve destination lookup and include cells crossed by a bounded
 * horizontal step, so a finite barrier cannot disappear at an index seam.
 * Responsibilities: shared angular cell constants, key packing, conservative
 * rectangular coverage of a short movement. Non-responsibilities: indexing
 * geometry, filtering altitude, candidate resolution, geodetic wrapping.
 * Layer L3 pure read-only helpers; state owned by worldCollisionSystem.ts.
 * Depends on no modules. Consumers worldCollisionSystem.ts, worldCollisionIndex.ts,
 * horizontalCollisionResolution.ts. Public constants,
 * packCellKey, horizontalBarrierCellKeys. Units WGS84 degrees.
 * Invariants: enumerate each intersected cell once; return null for an
 * excessive rectangle so caller explicitly uses the full chunk barrier set.
 * Deterministic; no IO. Limits: existing nonpolar/non-wrapping chart; bounded
 * fixed-step query policy is caller-owned; no global polar cell redesign.
 * Tests tests/finite-barrier-sweep.ts, finite-barrier-radius-coverage.ts,
 * chunk-traversal.ts; CHANGELOG.md,
 * knowledge geodesy-physics.md and consolidated-repair-working.md.
 * Status: R43 uncommitted candidate; destination-only callers also use the
 * same bounded radius coverage, full pinned validation pending.
 */
export const CELL_LAT=.00036,CELL_LON=.00038;
const MAX_SWEEP_CELLS=256;
export function packCellKey(row:number,col:number):number {
  return (row+500_000)*1_000_000+(col+500_000);
}

/** The registry already pads barrier bounds in physical metres. Include all
 * center-path cells, plus any caller radius beyond the existing padding. */
export function horizontalBarrierCellKeys(fromLat:number,fromLon:number,toLat:number,toLon:number,
  extraLat=0,extraLon=0):number[]|null {
  const r0=Math.floor((Math.min(fromLat,toLat)-extraLat)/CELL_LAT);
  const r1=Math.floor((Math.max(fromLat,toLat)+extraLat)/CELL_LAT);
  const c0=Math.floor((Math.min(fromLon,toLon)-extraLon)/CELL_LON);
  const c1=Math.floor((Math.max(fromLon,toLon)+extraLon)/CELL_LON);
  // A large angular span near a pole must not allocate an unbounded grid.
  if(![r0,r1,c0,c1].every(Number.isFinite)||(r1-r0+1)*(c1-c0+1)>MAX_SWEEP_CELLS)return null;
  const keys:number[]=[];
  for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++)keys.push(packCellKey(r,c));
  return keys;
}
