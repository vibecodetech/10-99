/**
 * File: src/planet/buildingStoreyPlan.d.mts — typed contract for the validated JS planner.
 * Layer: pure architecture planning. No IO or geometry ownership.
 * Depends on buildingStoreyPlan.mjs implementation; consumers buildingStairPlan.ts
 * and tests/building-storey-plan.mjs. Elevations in a consistent metre datum.
 * Contract: throws on invalid envelope, overlap or missing provenance.
 * Tests building-storey-plan.mjs, building-two-storeys.ts; Issue #1.
 * Status: implementation declaration, not surveyed building evidence.
 */
export type StoreyEvidence={floorM:number;ceilingM:number;source:string;confidence:'measured'|'inferred'};
export type ValidatedStorey=StoreyEvidence&{index:number;clearHeightM:number};
export function validateBuildingStoreyPlan(input:{baseM:number;roofM:number;storeys:readonly StoreyEvidence[]}):ValidatedStorey[];
