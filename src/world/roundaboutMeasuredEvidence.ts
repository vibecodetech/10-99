/**
 * File: src/world/roundaboutMeasuredEvidence.ts — owner imagery dimensions.
 * L2 read-only evidence, not survey, relocation or raw source edit.
 * Depends on worldRegistryTypes.ts; consumer roundaboutCurvePlan.ts.
 * Metres, square metres, WGS84 degrees; deterministic, no IO.
 * Exact full archived/native ring guard via reconciledCivilWayEvidence.ts; changed geometry needs review.
 * Flag outline includes access branches, not annulus area; Coney 12.59m
 * approach is not a constant circulating width. Sampled band provisional.
 * Tests roundabout-curves.ts; world-reconstruction.md; CHANGELOG v0.1.55.
 */
import type {NarcoRoad} from './worldRegistryTypes.ts';
import {matchesReconciledCivilWay} from './reconciledCivilWayEvidence.ts';
export const ROUNDABOUT_MEASUREMENTS={
 w_25976873:{first:[17.504472,-88.196554],count:23,diameter:50.19,band:9.74,outlineArea:4503.94,outlinePath:336.01},
 w_376125508:{first:[17.507706,-88.197275],count:20,diameter:16.72,band:6.23,approachSample:12.59},
} as const;
export function measuredRoundabout(r:NarcoRoad):{inner:number;outer:number}|null{
 const v=ROUNDABOUT_MEASUREMENTS[r.id as keyof typeof ROUNDABOUT_MEASUREMENTS];
 // A newly explicit width or conflicting directional/class evidence requires review.
 if(!v||!matchesReconciledCivilWay(r)||r.widthEvidence?.source==='osm_width'||
  (r.lanes!==undefined&&r.lanes!==2)||['no','false','0','-1'].includes(r.oneway??'')||
  (r.junction!==undefined&&r.junction!=='roundabout'))return null;
 return {inner:v.diameter/2,outer:v.diameter/2+v.band};
}
