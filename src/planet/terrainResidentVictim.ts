/**
 * File: src/planet/terrainResidentVictim.ts — reclaim inactive planetary LOD residency.
 * Purpose: select a safe transient terrain victim under resident-slot pressure.
 * Owns eligibility and coarse reuse preference, not cache mutation, mesh disposal,
 * frame protection calculation, geometry, physics, byte leases or L2 persistence.
 * Layer L3; pure, caller-owned map and frame protection set. Depends on
 * ../world/streaming/residentVictim.ts. Consumer terrainQuadtree.ts.
 * Exports selectTerrainResidentVictim; units: integer LOD levels and frame ages.
 * Contract: roots and protected tiles never eligible; prefer inactive detail
 * above level 3; otherwise reclaim inactive non-root coarse representations.
 * Deterministic LRU within each tier, stable ID tie-break; null if no safe victim.
 * No IO, mutations or additional resident allocation; at most two linear scans.
 * Tests: tests/terrain-resident-victim.ts and tests/terrain-cache-coarse-reclamation.ts;
 * KB r185-cache-admission-audit.md; CHANGELOG v0.1.143-alpha baseline.
 * Status: candidate; actual mesh integration and performance acceptance pending.
 */
import {selectResidentVictim} from '../world/streaming/residentVictim.ts';

type TerrainResidencyRecord={readonly id:string;readonly key:{readonly level:number};readonly lastUsedFrame:number};

/** Retain cheap-to-reuse coarse tiles preferentially, not as permanent pins. */
export function selectTerrainResidentVictim<T extends TerrainResidencyRecord>(
  residents:ReadonlyMap<string,T>,protectedIds:ReadonlySet<string>,
):T|null {
  // Existing detail-first LRU behavior is unchanged whenever it has a safe victim.
  const detail=selectResidentVictim(residents.values(),
    tile=>tile.key.level>3&&!protectedIds.has(tile.id),tile=>tile.lastUsedFrame,tile=>tile.id);
  if(detail!==null)return detail;
  // Each values() call obtains a fresh iterator. Root coverage and current-frame
  // leases remain mandatory; only dormant non-root representations are reclaimed.
  return selectResidentVictim(residents.values(),
    tile=>tile.key.level>0&&tile.key.level<=3&&!protectedIds.has(tile.id),tile=>tile.lastUsedFrame,tile=>tile.id);
}
