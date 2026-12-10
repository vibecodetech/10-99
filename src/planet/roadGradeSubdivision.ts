/**
 * File: src/planet/roadGradeSubdivision.ts — bounded centreline grade sampling.
 * L3 topology policy; no terrain mutation, road relocation, routing or mesh ownership.
 * Depends on no modules; consumer chunkCorridorTopology.ts; tests/road-grade-continuity.ts.
 * Public roadGradeSubdivisionCount, MAX_ROAD_GRADE_SPAN_M, MAX_ROAD_GRADE_STEPS.
 * Input local horizontal metres, output count and explicit budget-limited flag.
 * Preserve the legacy short-segment threshold; target <=9 m on longer spans
 * (previous eight-step cap could skip entire hill crests). Maximum 128 steps
 * per original segment; longer spans remain explicitly underresolved.
 * Deterministic, no IO or side effects; reject invalid distances.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.45-alpha.
 * Status candidate; Cloudflare and owner validation pending.
 */
export const MAX_ROAD_GRADE_SPAN_M=9;
export const MAX_ROAD_GRADE_STEPS=128;
export function roadGradeSubdivisionCount(lengthM:number):{count:number;budgetLimited:boolean}{
 if(!Number.isFinite(lengthM)||lengthM<0)throw RangeError('Invalid road grade span');
 // Keep <=10 m original spans intact to preserve short surveyed connectors.
 const requested=lengthM>10?Math.ceil(lengthM/MAX_ROAD_GRADE_SPAN_M):1;
 return {count:Math.min(requested,MAX_ROAD_GRADE_STEPS),budgetLimited:requested>MAX_ROAD_GRADE_STEPS};
}
