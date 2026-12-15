/**
 * File: src/planet/architectureDemandOverlap.ts — L3 overlap guard.
 * Owns angular distance admission only, not detail masks, projections,
 * construction, worker lifecycle, collision, persistence or source positions.
 * Depends on architectureDemand.ts (DetailCell type); consumer architectureStream.ts.
 * Public exceedsArchitectureOverlap; WGS84 degrees, valid bounded coordinates
 * supplied by demandCell in the caller. Pure, deterministic, no IO or state.
 * The existing angular overlap is preserved; it is not a metre/geodesic bound.
 * Tests: tests/architecture-stream.ts; knowledge r212-stream-overlap-audit.md.
 * Status: R212 candidate, release and hosted validation pending.
 */
import type {DetailCell} from './architectureDemand.ts';

// Longitude is periodic. A seam crossing must not exhaust overlap merely
// because the signed longitude representation changes by nearly 360 degrees.
export function exceedsArchitectureOverlap(cell:DetailCell,lat:number,lon:number):boolean{
 const delta=Math.abs(cell.lon-lon);
 const wrapped=Math.min(delta,360-delta);
 return Math.abs(cell.lat-lat)>.0024||wrapped>.0024;
}
