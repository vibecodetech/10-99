/**
 * File: src/planet/buildingEnvelope.ts; pure L3 dimensional policy, metres, no IO/source mutation.
 * Consumer: chunkBuildingBuilder.ts; depends on no runtime modules.
 * Tests: building-envelope.ts, building-two-storeys.ts, reality-first.ts.
 * Knowledge: world-reconstruction.md, consolidated-repair-working.md; CHANGELOG.md.
 * Status: v0.1.122-alpha corrective candidate, native validation pending.
 * Purpose: allocate a building's total source height between plinth, wall and roof.
 * Responsibility: dimensional envelope only; architecture and mesh generation stay separate.
 * Non-responsibilities: source acquisition, footprint, survey, roof form, mesh, collision.
 * Invariant: measured and ambiguous positive total envelopes remain unchanged.
 * Only count estimates consistent with the persisted levels*3.4 estimator and
 * independent count can enter the provisional expanded budget; a numerical match
 * is evidence consistency, not proof of source accuracy. Never rescale footprints.
 * Contract: metre-valued plinth/wall/roof partitions; pure deterministic results.
 * Failure/limits: contradictory height/count must not be enlarged to hide a
 * clearance failure. The caller owns interior eligibility and evidence diagnostics.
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

/** Distinguish a count-derived placeholder from a legacy or other total envelope.
 * Match the construction-time estimator in scripts/narco/buildingHeight.mjs,
 * including its accepted numeric grammar and one-decimal rounding. The caller
 * must separately establish the source kind and exclude measured/reviewed totals.
 * A conflicting raw count, fractional level or different total is ambiguous:
 * keep the original total instead of silently assuming a different estimator.
 */
export function isCanonicalLevelHeightEstimate(totalM:number,levels:number|null,rawLevels:string):boolean {
  if(levels===null||!Number.isInteger(levels)||levels<1||levels>300||
     !Number.isFinite(totalM)||!/^\d+(?:\.\d+)?$/.test(rawLevels)||Number(rawLevels)!==levels) {
    return false;
  }
  // Allow representation error only; do not accept a different archived height.
  const estimate=Number((levels*3.4).toFixed(1));
  return Math.abs(totalM-estimate)<=1e-9;
}

/** Only expand a consistent, unmeasured integer count-derived estimate.
 * The stored levels*3.4m estimate is not a measured total envelope. The wall
 * allocation must not consume the same floor height twice via roof/plinth.
 * Nonmatching totals keep the conservative total-envelope allocation, even
 * if a caller bypasses the source-kind gate. */
export function fitLevelEstimatedBuildingEnvelope(totalM:number,levels:number,floorHeightM:number,plinthM:number,roofM:number){
  if(!isCanonicalLevelHeightEstimate(totalM,levels,String(levels))||
     ![floorHeightM,plinthM,roofM].every(Number.isFinite)||floorHeightM<2.65||floorHeightM>10||plinthM<0||roofM<0){
    // Preserve legacy totals and the existing minimum-wall rule where feasible.
    return fitBuildingEnvelope(totalM,totalM,plinthM,roofM,Number.isInteger(levels)&&levels>0&&levels<=300?levels*2.65:2.65);
  }
  const requiredWallM=levels*floorHeightM;
  // These are provisional architectural dimensions, not an observed roof or height.
  // An inferred roof/plinth already has its own bounded architectural policy;
  // measured-total allocation caps do not apply to this independent budget.
  return {wallM:Math.max(requiredWallM,totalM-plinthM-roofM),plinthM,roofM};
}
