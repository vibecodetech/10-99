/**
 * File: src/planet/buildingEnvelope.ts; pure L3 dimensional policy, metres, no IO/source mutation.
 * Consumer: chunkBuildingBuilder.ts; depends on no modules. Tests: building-envelope.ts, reality-first.ts.
 * Knowledge: world-reconstruction.md; CHANGELOG.md. Status: R31 candidate, native validation pending.
 * Purpose: allocate a building's total source height between plinth, wall and roof.
 * Responsibility: dimensional envelope only; architecture and mesh generation stay separate.
 * Invariant: an explicit positive total height is never enlarged or capped.
 * R31: distinguish an inferred storey-derived height from a measured total.
 * A reported integer storey count with no measured height reserves the nominal
 * floor-to-floor height before estimating roof and plinth. Never rescale footprints.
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

/** Only call for an unmeasured, explicitly reported integer storey estimate.
 * The stored levels*3.4m estimate is not a measured total envelope. The wall
 * allocation must not consume the same floor height twice via roof/plinth.
 * Invalid or ambiguous evidence keeps the old finite envelope policy. */
export function fitLevelEstimatedBuildingEnvelope(totalM:number,levels:number,floorHeightM:number,plinthM:number,roofM:number){
  if(![totalM,floorHeightM,plinthM,roofM].every(Number.isFinite)||totalM<=0||floorHeightM<2.65||floorHeightM>10||plinthM<0||roofM<0||!Number.isInteger(levels)||levels<1||levels>300){
    return fitBuildingEnvelope(totalM,totalM,plinthM,roofM,Number.isInteger(levels)&&levels>0&&levels<=300?levels*2.65:2.65);
  }
  const requiredWallM=levels*floorHeightM;
  // These are provisional architectural dimensions, not an observed roof or height.
  // An inferred roof/plinth already has its own bounded architectural policy;
  // measured-total allocation caps do not apply to this independent budget.
  return {wallM:Math.max(requiredWallM,totalM-plinthM-roofM),plinthM,roofM};
}
