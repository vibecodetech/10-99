/**
 * File: src/planet/buildingEnvelope.ts; pure L3 dimensional policy, metres, no IO/source mutation.
 * Consumer: chunkBuildingBuilder.ts; depends on no modules. Tests: building-envelope.ts, reality-first.ts.
 * Knowledge: world-reconstruction.md; CHANGELOG.md. Status: validation pending.
 * Purpose: allocate a building's total source height between plinth, wall and roof.
 * Responsibility: dimensional envelope only; architecture and mesh generation stay separate.
 * Invariant: an explicit positive total height is never enlarged or capped.
 * v0.1.30 caller reserves 2.65 m minimum wall for inferred occupied buildings
 * when total height permits; no new height or survey claim. tests/reality-first.ts.
 */
export function fitBuildingEnvelope(totalM: number | null, wallM: number, plinthM: number, roofM: number, minimumWallM=0) {
  if (totalM === null || !Number.isFinite(totalM) || totalM <= 0) {
    return {wallM, plinthM, roofM};
  }
  let plinth = Math.min(Math.max(0, plinthM), totalM * 0.15);
  let roof = Math.min(Math.max(0, roofM), totalM * 0.30);
  // Reserve physically feasible reported storeys before distributing estimated roof/plinth.
  // Never inflate the total envelope to conceal contradictory evidence.
  if(Number.isFinite(minimumWallM)&&minimumWallM>0&&minimumWallM<=totalM&&plinth+roof>totalM-minimumWallM){
    const ratio=(totalM-minimumWallM)/(plinth+roof);plinth*=ratio;roof*=ratio;
  }
  return {plinthM: plinth, roofM: roof, wallM: totalM - plinth - roof};
}
