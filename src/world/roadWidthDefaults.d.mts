/**
 * File: src/world/roadWidthDefaults.d.mts — strict TypeScript contract.
 * Declares pure SI policy in roadWidthDefaults.mjs, consumers roadDimensionPolicy.ts,
 * road-width-defaults.ts; no runtime state, side effects or new logic.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.50-alpha. Candidate.
 */
export function fallbackRoadWidthM(highway:string,service?:string,oneway?:string):number;
export function fallbackLaneWidthM(highway:string):number;
