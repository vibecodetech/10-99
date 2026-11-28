/**
 * File: buildingStoreyPlan.mjs — evidence-constrained vertical architecture planning.
 * Layer: derived architecture; pure, metre/ASL inputs, no IO or world mutation.
 * Owns validation of explicit floor/ceiling elevations against an exterior envelope.
 * Does not infer surveyed layouts, emit geometry/collision, or establish accessibility.
 * Dependencies: none. Consumer: tests/building-storey-plan.mjs; runtime integration pending.
 * Invariants: ordered non-overlapping occupiable volumes, positive headroom, provenance.
 * Failure: RangeError for inconsistent geometry; TypeError for missing evidence.
 */
export function validateBuildingStoreyPlan({baseM, roofM, storeys}) {
  if (!Number.isFinite(baseM) || !Number.isFinite(roofM) || roofM <= baseM || !Array.isArray(storeys) || !storeys.length) throw new RangeError('invalid building envelope or empty storey plan');
  let previousCeiling = baseM;
  return storeys.map((s, index) => {
    if (!s || typeof s.source !== 'string' || !s.source.trim() || !['measured', 'inferred'].includes(s.confidence)) throw new TypeError('storey provenance required');
    const {floorM, ceilingM} = s;
    if (!Number.isFinite(floorM) || !Number.isFinite(ceilingM) || floorM < previousCeiling || ceilingM <= floorM || ceilingM > roofM) throw new RangeError(`invalid storey ${index}`);
    previousCeiling = ceilingM;
    return {index, floorM, ceilingM, clearHeightM: ceilingM-floorM, source:s.source.trim(), confidence:s.confidence};
  });
}
