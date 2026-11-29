/**
 * File: src/world/roundaboutMeasuredEvidence.ts — owner imagery dimensions.
 * L2 read-only evidence, not survey, relocation or raw source edit.
 * Depends on worldRegistryTypes.ts; consumer roundaboutCurvePlan.ts.
 * Metres, square metres, WGS84 degrees; deterministic, no IO.
 * Exact archived ID, closure and vertex-count guard; changed source needs review.
 * Flag outline includes access branches, not annulus area; Coney 12.59m
 * approach is not a constant circulating width. Sampled band provisional.
 * Tests roundabout-curves.ts; world-reconstruction.md; CHANGELOG v0.1.55.
 */
import type {NarcoRoad} from './worldRegistryTypes.ts';
export const ROUNDABOUT_MEASUREMENTS={
 w_25976873:{first:[17.504472,-88.196554],count:23,diameter:50.19,band:9.74,outlineArea:4503.94,outlinePath:336.01},
 w_376125508:{first:[17.507706,-88.197275],count:20,diameter:16.72,band:6.23,approachSample:12.59},
} as const;
export function measuredRoundabout(r:NarcoRoad):{inner:number;outer:number}|null{
 const v=ROUNDABOUT_MEASUREMENTS[r.id as keyof typeof ROUNDABOUT_MEASUREMENTS];
 if(!v||r.bridge||r.coords.length!==v.count)return null;
 const a=r.coords[0],b=r.coords.at(-1);
 // Reject a changed source closure rather than silently applying old evidence.
 if(a[0]!==v.first[0]||a[1]!==v.first[1]||b?.[0]!==a[0]||b[1]!==a[1])return null;
 return {inner:v.diameter/2,outer:v.diameter/2+v.band};
}
