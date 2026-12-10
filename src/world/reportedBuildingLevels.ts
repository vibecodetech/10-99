/**
 * File: src/world/reportedBuildingLevels.ts — independent storey evidence.
 * L2 read-only policy; depends on worldRegistryTypes.ts; consumers
 * chunkBuildingDetails.ts, chunkBuildingBuilder.ts and dimensional-inspection.ts.
 * Public reportedBuildingLevels; count or null, deterministic, no IO.
 * Explicit integer source count preferred; legacy fractional conflict retained.
 * No inference or geometry; invalid evidence unresolved.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.43; validation pending.
 */
import type {NarcoBuilding} from './worldRegistryTypes.ts';
export function reportedBuildingLevels(b:NarcoBuilding):number|null{
 if(b.reportedLevels!==undefined)return Number.isInteger(b.reportedLevels)&&b.reportedLevels>=1&&b.reportedLevels<=300?b.reportedLevels:null;
 const n=b.heightEvidence?.source==='osm_levels_estimate'?Number(b.heightEvidence.value):NaN;
 return Number.isFinite(n)&&n>=1&&n<=300?n:null;
}
