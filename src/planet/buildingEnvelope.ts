/**
 * Purpose: allocate a building's total source height between plinth, wall and roof.
 * Responsibility: dimensional envelope only; architecture and mesh generation stay separate.
 * Invariant: an explicit positive total height is never enlarged or capped.
 */
export function fitBuildingEnvelope(totalM: number | null, wallM: number, plinthM: number, roofM: number) {
  if (totalM === null || !Number.isFinite(totalM) || totalM <= 0) {
    return {wallM, plinthM, roofM};
  }
  const plinth = Math.min(Math.max(0, plinthM), totalM * 0.15);
  const roof = Math.min(Math.max(0, roofM), totalM * 0.30);
  return {plinthM: plinth, roofM: roof, wallM: totalM - plinth - roof};
}
